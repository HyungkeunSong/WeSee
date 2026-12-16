/**
 * POST /api/process-images
 *
 * 업로드된 토스 캡처(여러 장)를 GPT Vision으로 분석해 financial_records에 저장한다.
 * - 캡처마다 화면 종류(캘린더/카테고리)를 자동 판별
 * - 캡처 월이 선택한 월과 다르면 저장하지 않고 409
 * - 저장 후 캡처 원본은 Storage에서 삭제 (비공개 버킷, 분석에만 사용)
 * - 클라이언트 연결이 끊겨도(앱 백그라운드 전환) 끝까지 분석·저장
 */

import { NextRequest, NextResponse, after } from 'next/server';
import { createClientFromRequest } from '@/lib/supabase/server';
import { analyzeTossScreen } from '@/lib/openai/vision';
import { mergeCalendarScreens, mergeCategoryScreens } from '@/lib/openai/normalize';
import type { FinancialData } from '@/types/financial';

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
    const { paths, year, month } = body as { paths: string[]; year: number; month: number };

    if (!Array.isArray(paths) || paths.length === 0) return fail(400, '올린 캡처가 없어요.');
    if (paths.length > MAX_IMAGES) return fail(400, `캡처는 최대 ${MAX_IMAGES}장까지 올릴 수 있어요.`);
    if (!year || !month || month < 1 || month > 12) return fail(400, '캡처한 달을 골라 주세요.');
    if (paths.some((p) => typeof p !== 'string' || !p.startsWith(`${user.id}/`) || p.includes('..'))) {
      return fail(403, '캡처를 다시 올려 주세요.');
    }

    const userId = user.id;
    const coupleId = coupleData.id;

    const work = (async () => {
      // 비공개 버킷 → OpenAI가 읽을 수 있게 10분짜리 서명 URL 발급
      const { data: signed, error: signError } = await supabase.storage
        .from(BUCKET)
        .createSignedUrls(paths, 600);
      if (signError || !signed || signed.some((s) => !s.signedUrl)) {
        return fail(500, '캡처를 불러오지 못했어요. 다시 올려 주세요.', { details: signError?.message });
      }

      // 다시 올려야 하는 실패면 캡처를 지움 (월 불일치는 같은 캡처로 재시도하므로 남겨둠)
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
      if (readMonths.length === 1 && readMonths[0] !== month) {
        return fail(409, `캡처는 ${readMonths[0]}월 화면인데 ${month}월을 골랐어요.`, {
          code: 'MONTH_MISMATCH',
          readMonth: readMonths[0],
        });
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

      const { data: recordData, error: recordError } = await supabase
        .from('financial_records')
        .upsert(
          {
            user_id: userId,
            couple_id: coupleId,
            year,
            month,
            data: financialData,
            image_urls: [],
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,year,month' }
        )
        .select('id')
        .single();

      if (recordError) {
        console.error('[PROCESS] DB 저장 오류:', recordError);
        return fail(500, '저장하지 못했어요. 다시 시도해 주세요.', { details: recordError.message });
      }

      // 분석이 끝난 캡처는 보관하지 않음
      const { error: removeError } = await supabase.storage.from(BUCKET).remove(paths);
      if (removeError) console.warn('[PROCESS] 캡처 삭제 실패:', removeError.message);

      return NextResponse.json({
        success: true,
        data: financialData,
        recordId: recordData.id,
        year,
        month,
      });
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
