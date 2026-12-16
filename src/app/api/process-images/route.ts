/**
 * POST /api/process-images
 *
 * 업로드된 토스 캡처(여러 장)를 GPT Vision으로 분석해 financial_records에 저장한다.
 * - 캡처마다 화면 종류(캘린더/카테고리)를 자동 판별
 * - 저장할 달은 캡처에서 읽은 달로 정한다 (연도는 올린 날 기준 가장 가까운 지난 달)
 *   · 달을 못 읽으면 422 MONTH_UNKNOWN → 사용자가 고른 달(year·month)로 다시 요청
 *   · 그 달에 이미 기록이 있으면 저장하지 않고 409 ALREADY_EXISTS + 읽은 결과 → 사용자가 바꾸기로 하면 confirm으로 저장
 * - confirm 요청: 이미 읽은 결과를 다시 분석하지 않고 그대로 저장
 * - 저장 후 캡처 원본은 Storage에서 삭제 (비공개 버킷, 분석에만 사용)
 * - 클라이언트 연결이 끊겨도(앱 백그라운드 전환) 끝까지 분석·저장
 */

import { NextRequest, NextResponse, after } from 'next/server';
import { createClientFromRequest } from '@/lib/supabase/server';
import { analyzeTossScreen } from '@/lib/openai/vision';
import { mergeCalendarScreens, mergeCategoryScreens } from '@/lib/openai/normalize';
import type { FinancialData } from '@/types/financial';
import { resolveCaptureMonth } from '@/lib/upload/capture-month';

export const maxDuration = 60;

const BUCKET = 'financial-images';
const MAX_IMAGES = 6;

function fail(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, ...extra }, { status });
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClientFromRequest(request);

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return fail(401, '다시 로그인해 주세요.');

    const { data: coupleData, error: coupleError } = await supabase
      .from('couples')
      .select('id')
      .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
      .eq('status', 'connected')
      .single();
    if (coupleError || !coupleData) return fail(403, '배우자와 먼저 연결해 주세요.');

    const body = await request.json();
    const { paths, year: pickedYear, month: pickedMonth, ref, confirm } = body as {
      paths?: string[];
      year?: number; // 달을 못 읽어 사용자가 고른 경우만
      month?: number;
      ref?: { year: number; month: number }; // 올린 날(기기 시간) 연·월
      confirm?: { year: number; month: number; data: FinancialData }; // 덮어쓰기 확인 후 저장
    };

    const userId = user.id;
    const coupleId = coupleData.id;
    const validMonth = (y?: number, m?: number) => !!y && !!m && Number.isInteger(y) && Number.isInteger(m) && m >= 1 && m <= 12;

    const save = async (year: number, month: number, financialData: FinancialData) => {
      const { data: recordData, error: recordError } = await supabase
        .from('financial_records')
        .upsert(
          { user_id: userId, couple_id: coupleId, year, month, data: financialData, image_urls: [], updated_at: new Date().toISOString() },
          { onConflict: 'user_id,year,month' }
        )
        .select('id')
        .single();
      if (recordError) {
        console.error('[PROCESS] DB 저장 오류:', recordError);
        return fail(500, '저장하지 못했어요. 다시 시도해 주세요.', { details: recordError.message });
      }
      return NextResponse.json({ success: true, data: financialData, recordId: recordData.id, year, month });
    };

    // 덮어쓰기 확인 후 저장: 이미 읽은 결과를 그대로 저장 (확인 화면에서 고치는 것과 같은 권한)
    if (confirm) {
      const d = confirm.data;
      if (!validMonth(confirm.year, confirm.month) || !d || typeof d !== 'object' || !d.summary || !d.dailyTransactions || !d.categoryAnalysis) {
        return fail(400, '다시 올려 주세요.');
      }
      return await save(confirm.year, confirm.month, { ...d, uploadedAt: new Date().toISOString() });
    }

    if (!Array.isArray(paths) || paths.length === 0) return fail(400, '올린 캡처가 없어요.');
    if (paths.length > MAX_IMAGES) return fail(400, `캡처는 최대 ${MAX_IMAGES}장까지 올릴 수 있어요.`);
    if (pickedMonth !== undefined && !validMonth(pickedYear, pickedMonth)) return fail(400, '캡처한 달을 다시 골라 주세요.');
    if (paths.some((p) => typeof p !== 'string' || !p.startsWith(`${user.id}/`) || p.includes('..'))) {
      return fail(403, '캡처를 다시 올려 주세요.');
    }
    const now = new Date();
    const refMonth = validMonth(ref?.year, ref?.month) ? ref! : { year: now.getFullYear(), month: now.getMonth() + 1 };

    const work = (async () => {
      // 비공개 버킷 → OpenAI가 읽을 수 있게 10분짜리 서명 URL 발급
      const { data: signed, error: signError } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(paths, 600);
      if (signError || !signed || signed.some((s) => !s.signedUrl)) {
        return fail(500, '캡처를 불러오지 못했어요. 다시 올려 주세요.', { details: signError?.message });
      }

      // 다시 올려야 하는 실패면 캡처를 지움 (달을 못 읽은 경우는 같은 캡처로 다시 요청하므로 남겨둠)
      const discard = async (status: number, error: string, extra?: Record<string, unknown>) => {
        await supabase.storage.from(BUCKET).remove(paths);
        return fail(status, error, extra);
      };

      const screens = await Promise.all(signed.map((s) => analyzeTossScreen(s.signedUrl!)));

      // 화면 종류 확인
      const otherIndexes = screens.flatMap((s, i) => (s.screenType === 'other' ? [i + 1] : []));
      if (otherIndexes.length) {
        return discard(422, `${otherIndexes.join(', ')}번째 캡처는 토스 소비 캘린더나 카테고리별 소비 화면이 아니에요.`, {
          code: 'UNKNOWN_SCREEN',
        });
      }
      const calendarScreens = screens.filter((s) => s.screenType === 'calendar');
      const categoryScreens = screens.filter((s) => s.screenType === 'category');
      if (!calendarScreens.length || !categoryScreens.length) {
        return discard(422, `${!calendarScreens.length ? '소비 캘린더' : '카테고리별 소비'} 캡처가 없어요. 함께 올려 주세요.`, {
          code: 'MISSING_SCREEN',
        });
      }

      // 월 확인 — 다른 달 캡처로 덮어쓰지 않도록 저장 전에 막음
      const readMonths = [...new Set(screens.map((s) => s.month).filter((m): m is number => !!m))];
      if (readMonths.length > 1) {
        return discard(422, `서로 다른 달의 캡처가 섞여 있어요 (${readMonths.join('월, ')}월).`, {
          code: 'MIXED_MONTHS',
        });
      }
      let year: number;
      let month: number;
      if (readMonths.length === 1) {
        ({ year, month } = resolveCaptureMonth(readMonths[0], refMonth));
      } else if (pickedYear && pickedMonth) {
        year = pickedYear;
        month = pickedMonth;
      } else {
        return fail(422, '몇 월 캡처인지 읽지 못했어요. 달을 골라 주세요.', { code: 'MONTH_UNKNOWN' });
      }

      const { calendar, check } = mergeCalendarScreens(calendarScreens, year, month);
      const analysis = mergeCategoryScreens(categoryScreens, year, month);

      if (Object.keys(calendar.dailyTransactions).length === 0 && Object.keys(analysis.categoryAnalysis).length === 0) {
        return discard(422, '캡처에서 금액을 읽지 못했어요. 화면이 잘 보이게 다시 캡처해 주세요.');
      }

      const financialData: FinancialData = {
        summary: calendar.summary,
        dailyTransactions: calendar.dailyTransactions,
        categoryAnalysis: analysis.categoryAnalysis,
        uploadedAt: new Date().toISOString(),
        recognitionMethod: 'gpt-vision',
        check: { ...check, categorySum: analysis.totalExpense },
      };

      if (check.totalMatched === false) {
        console.warn('[PROCESS] 토스 합계 불일치:', check);
      }

      // 다 읽었으니 캡처는 보관하지 않음 (덮어쓰기 확인으로 멈춰도 결과는 응답에 담겨 있음)
      const removeCaptures = async () => {
        const { error: removeError } = await supabase.storage.from(BUCKET).remove(paths);
        if (removeError) console.warn('[PROCESS] 캡처 삭제 실패:', removeError.message);
      };

      // 그 달에 이미 기록이 있으면 묻고 나서 저장
      const { data: existing } = await supabase
        .from('financial_records')
        .select('id')
        .eq('user_id', userId)
        .eq('year', year)
        .eq('month', month)
        .maybeSingle();
      if (existing) {
        await removeCaptures();
        return fail(409, `${month}월엔 이미 올린 내역이 있어요.`, { code: 'ALREADY_EXISTS', year, month, data: financialData });
      }

      const res = await save(year, month, financialData);
      if (res.ok) await removeCaptures();
      return res;
    })();

    // 클라이언트 연결이 끊겨도 함수가 종료되지 않도록 작업 수명을 연장
    after(work.catch(() => undefined));
    return await work;
  } catch (error) {
    console.error('이미지 처리 오류:', error);
    return fail(500, '캡처를 읽지 못했어요. 다시 올려 주세요.', {
      details: error instanceof Error ? error.message : '알 수 없는 오류',
    });
  }
}
