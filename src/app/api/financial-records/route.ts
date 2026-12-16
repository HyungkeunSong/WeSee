/**
 * GET /api/financial-records?year=2025&month=12
 * 
 * 부부의 재무 데이터를 조회하고 합산하여 반환
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClientFromRequest, createServiceRoleClient } from '@/lib/supabase/server';
import { mergeCoupleData } from '@/lib/financial/merge';
import { buildCategoryAnalysis } from '@/lib/openai/normalize';
import type { FinancialRecordsResponse, IndividualDataMap, FinancialData, DailyTransactionsMap } from '@/types/financial';

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClientFromRequest(request);

    // 인증 확인
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '다시 로그인해 주세요.' },
        { status: 401 }
      );
    }

    // 쿼리 파라미터
    const searchParams = request.nextUrl.searchParams;
    const year = parseInt(searchParams.get('year') || '');
    const month = parseInt(searchParams.get('month') || '');

    if (!year || !month || month < 1 || month > 12) {
      return NextResponse.json(
        { error: '연도와 달을 다시 확인해 주세요.' },
        { status: 400 }
      );
    }

    // couple_id 조회
    const { data: coupleData, error: coupleError } = await supabase
      .from('couples')
      .select('id, user1_id, user2_id')
      .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
      .eq('status', 'connected')
      .single();

    if (coupleError || !coupleData) {
      return NextResponse.json(
        { error: '배우자와 먼저 연결해 주세요.' },
        { status: 403 }
      );
    }

    // 부부의 재무 기록 조회
    console.log('[GET] 재무 기록 조회 시작:', {
      couple_id: coupleData.id,
      year,
      month,
      user_id: user.id,
    });

    const { data: records, error: recordsError } = await supabase
      .from('financial_records')
      .select('*')
      .eq('couple_id', coupleData.id)
      .eq('year', year)
      .eq('month', month);

    console.log('[GET] 재무 기록 조회 결과:', {
      recordsCount: records?.length || 0,
      records: records?.map(r => ({
        id: r.id,
        user_id: r.user_id,
        year: r.year,
        month: r.month,
        updated_at: r.updated_at,
        dailyTransactionsCount: Object.keys(r.data?.dailyTransactions || {}).length,
      })),
    });

    if (recordsError) {
      console.error('[GET] 재무 기록 조회 오류:', recordsError);
      return NextResponse.json(
        { error: '불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.' },
        { status: 500 }
      );
    }

    // 부부 두 명의 프로필 조회 (Service Role로 RLS 우회)
    const userIds = [coupleData.user1_id, coupleData.user2_id];
    const supabaseAdmin = createServiceRoleClient();
    const { data: profiles, error: profilesError } = await supabaseAdmin
      .from('profiles')
      .select('id, name, avatar_url')
      .in('id', userIds);

    if (profilesError) {
      console.error('프로필 조회 오류:', profilesError);
    }

    // 프로필 맵 생성
    const profileMap: Record<string, { name: string; avatarUrl?: string }> = {};
    if (profiles) {
      profiles.forEach(profile => {
        profileMap[profile.id] = {
          name: profile.name || '사용자',
          avatarUrl: profile.avatar_url || undefined,
        };
      });
    }

    // 개인별 데이터 맵 생성
    const individuals: IndividualDataMap = {};
    const dataArray = [];

    for (const record of records || []) {
      const profile = profileMap[record.user_id];
      individuals[record.user_id] = {
        userName: profile?.name || '사용자',
        avatarUrl: profile?.avatarUrl,
        data: record.data,
      };
      dataArray.push(record.data);
    }

    // 부부 데이터 합산
    const combinedData = mergeCoupleData(
      dataArray[0] || null,
      dataArray[1] || null
    );

    const response: FinancialRecordsResponse = {
      combinedData,
      individuals,
      year,
      month,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error('재무 기록 조회 오류:', error);
    return NextResponse.json(
      { error: '잠시 뒤 다시 시도해 주세요.' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/financial-records
 *
 * 업로드 후 확인 화면에서 사용자가 고친 값을 저장한다. 합계·비율은 서버에서 다시 계산.
 * body: { year, month, dailyTransactions: {day: {income, expense}}, categories: {name: amount} }
 */
export async function PUT(request: NextRequest) {
  try {
    const supabase = await createClientFromRequest(request);
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '다시 로그인해 주세요.' }, { status: 401 });
    }

    const body = await request.json();
    const { year, month } = body as { year: number; month: number };
    if (!year || !month || month < 1 || month > 12) {
      return NextResponse.json({ error: '연도와 달을 다시 확인해 주세요.' }, { status: 400 });
    }

    const { data: record, error: findError } = await supabase
      .from('financial_records')
      .select('id, data')
      .eq('user_id', user.id)
      .eq('year', year)
      .eq('month', month)
      .single();
    if (findError || !record) {
      return NextResponse.json({ error: '고친 내용이 없어요.' }, { status: 404 });
    }

    const toAmount = (v: unknown) => Math.max(0, Math.round(Number(v) || 0));
    const maxDay = new Date(year, month, 0).getDate();

    const dailyTransactions: DailyTransactionsMap = {};
    for (const [day, v] of Object.entries((body.dailyTransactions ?? {}) as Record<string, { income?: number; expense?: number }>)) {
      const d = Number(day);
      if (!Number.isInteger(d) || d < 1 || d > maxDay) continue;
      const income = toAmount(v?.income);
      const expense = toAmount(v?.expense);
      if (income || expense) dailyTransactions[d] = { income, expense };
    }

    const amounts: Record<string, number> = {};
    for (const [name, amount] of Object.entries((body.categories ?? {}) as Record<string, number>)) {
      const n = name.trim();
      if (n) amounts[n] = toAmount(amount);
    }
    const categoryAnalysis = buildCategoryAnalysis(amounts);

    const values = Object.values(dailyTransactions);
    const totalIncome = values.reduce((s, d) => s + d.income, 0);
    const totalExpense = values.reduce((s, d) => s + d.expense, 0);
    const prev = record.data as FinancialData;
    const prevCheck = prev.check;

    const data: FinancialData = {
      ...prev,
      summary: { totalIncome, totalExpense, netIncome: totalIncome - totalExpense },
      dailyTransactions,
      categoryAnalysis,
      check: {
        tossTotalShown: prevCheck?.tossTotalShown ?? null,
        expenseSum: totalExpense,
        totalMatched: prevCheck?.tossTotalShown == null ? null : prevCheck.tossTotalShown === totalExpense,
        categorySum: Object.values(categoryAnalysis).reduce((s, c) => s + c.amount, 0),
        editedAt: new Date().toISOString(),
      },
    };

    const { error: updateError } = await supabase
      .from('financial_records')
      .update({ data, updated_at: new Date().toISOString() })
      .eq('id', record.id);
    if (updateError) {
      return NextResponse.json({ error: '저장하지 못했어요. 다시 시도해 주세요.', details: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('재무 데이터 수정 오류:', error);
    return NextResponse.json({ error: '잠시 뒤 다시 시도해 주세요.' }, { status: 500 });
  }
}
