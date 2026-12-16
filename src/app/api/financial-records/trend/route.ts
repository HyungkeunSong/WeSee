/**
 * GET /api/financial-records/trend?to=2026-12&months=12
 *
 * 월별로 보기용: to까지 최근 months개월의 사람별 요약·카테고리.
 * 처음 캡처를 올린 달(firstMonth)보다 이전 달은 돌려주지 않는다.
 * 금액은 소비분석과 같은 저장값(summary)을 그대로 쓴다.
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClientFromRequest } from '@/lib/supabase/server';
import { addMonths, monthKey, monthRange, normalizeCategories, parseMonthKey, type TrendMonth, type TrendResponse } from '@/lib/financial/trend';

const MAX_MONTHS = 24;

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClientFromRequest(request);
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: '다시 로그인해 주세요.' }, { status: 401 });
    }

    const params = request.nextUrl.searchParams;
    const now = new Date();
    const to = parseMonthKey(params.get('to') ?? '') ? params.get('to')! : monthKey(now.getFullYear(), now.getMonth() + 1);
    const months = Math.min(MAX_MONTHS, Math.max(1, parseInt(params.get('months') ?? '12') || 12));
    const toKey = monthKey(parseMonthKey(to)!.year, parseMonthKey(to)!.month);

    const { data: couple, error: coupleError } = await supabase
      .from('couples')
      .select('id')
      .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
      .eq('status', 'connected')
      .single();
    if (coupleError || !couple) {
      return NextResponse.json({ error: '배우자와 먼저 연결해 주세요.' }, { status: 403 });
    }

    // 처음 올린 달
    const { data: first } = await supabase
      .from('financial_records')
      .select('year, month')
      .eq('couple_id', couple.id)
      .order('year', { ascending: true })
      .order('month', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!first) {
      const empty: TrendResponse = { firstMonth: null, months: [] };
      return NextResponse.json(empty);
    }

    const firstMonth = monthKey(first.year, first.month);
    const fromKey = [addMonths(toKey, -(months - 1)), firstMonth].sort().pop()!;
    const keys = monthRange(fromKey, toKey);
    if (keys.length === 0) {
      return NextResponse.json({ firstMonth, months: [] } satisfies TrendResponse);
    }

    const fromP = parseMonthKey(fromKey)!;
    const toP = parseMonthKey(toKey)!;
    const { data: records, error } = await supabase
      .from('financial_records')
      .select('user_id, year, month, summary:data->summary, categoryAnalysis:data->categoryAnalysis')
      .eq('couple_id', couple.id)
      .gte('year', fromP.year)
      .lte('year', toP.year);
    if (error) {
      console.error('월별 추이 조회 오류:', error);
      return NextResponse.json({ error: '월별 데이터를 불러오지 못했어요.' }, { status: 500 });
    }

    const byKey = new Map<string, TrendMonth>(
      keys.map((k) => {
        const p = parseMonthKey(k)!;
        return [k, { key: k, year: p.year, month: p.month, byUser: {} }];
      }),
    );
    for (const r of records ?? []) {
      const m = byKey.get(monthKey(r.year, r.month));
      if (!m) continue; // 같은 해라도 범위 밖 달
      const s = (r.summary ?? {}) as { totalIncome?: number; totalExpense?: number; netIncome?: number };
      const income = Number(s.totalIncome) || 0;
      const expense = Number(s.totalExpense) || 0;
      m.byUser[r.user_id] = {
        summary: { totalIncome: income, totalExpense: expense, netIncome: income - expense },
        categories: normalizeCategories(r.categoryAnalysis as Record<string, { amount?: number }> | null),
      };
    }

    const body: TrendResponse = { firstMonth, months: keys.map((k) => byKey.get(k)!) };
    return NextResponse.json(body);
  } catch (error) {
    console.error('월별 추이 조회 오류:', error);
    return NextResponse.json({ error: '잠시 뒤 다시 시도해 주세요.' }, { status: 500 });
  }
}
