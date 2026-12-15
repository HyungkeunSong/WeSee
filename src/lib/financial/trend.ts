/**
 * 월별로 보기(소비분석 > 월별로 보기) 계산 로직.
 * 화면과 분리해 둔 순수 함수라 서버 응답만 있으면 결과가 정해진다.
 *
 * 용어
 * - who: 'both'(둘이서) 또는 사용자 id
 * - 완성된 달(ok): 고른 사람이 모두 올렸고, 이미 끝난 달. 평균·비교는 완성된 달로만 계산한다.
 */

import { isTransferCategory, normalizeCategoryName } from './categories';

export interface TrendUserMonth {
  summary: { totalIncome: number; totalExpense: number; netIncome: number };
  categories: Record<string, number>; // 정규화된 이름 → 금액
}

export interface TrendMonth {
  key: string; // 'YYYY-MM'
  year: number;
  month: number;
  byUser: Record<string, TrendUserMonth>;
}

export interface TrendResponse {
  firstMonth: string | null; // 커플이 처음 캡처를 올린 달
  months: TrendMonth[]; // 오래된 달 → 최근 달
}

export type MonthState = 'none' | 'part' | 'live' | 'ok';
export type Who = 'both' | string;

export const monthKey = (year: number, month: number) => `${year}-${String(month).padStart(2, '0')}`;

export function parseMonthKey(key: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{1,2})$/.exec(key);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

/** key에서 n달 더한(음수면 뺀) 달 */
export function addMonths(key: string, n: number): string {
  const p = parseMonthKey(key)!;
  const idx = p.year * 12 + (p.month - 1) + n;
  return monthKey(Math.floor(idx / 12), (idx % 12) + 1);
}

/** from ~ to (둘 다 포함) 달 목록. from > to면 빈 배열 */
export function monthRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let k = from; k <= to; k = addMonths(k, 1)) out.push(k);
  return out;
}

/** 저장된 categoryAnalysis를 이름 정규화 후 금액만 남긴다 (같은 이름은 합침) */
export function normalizeCategories(raw: Record<string, { amount?: number } | undefined> | null | undefined): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [name, v] of Object.entries(raw ?? {})) {
    const amount = Number(v?.amount) || 0;
    if (amount <= 0) continue;
    const n = normalizeCategoryName(name);
    out[n] = (out[n] ?? 0) + amount;
  }
  return out;
}

/** 이 화면에서 고려하는 사람들 */
export function peopleOf(who: Who, coupleIds: string[]): string[] {
  return who === 'both' ? coupleIds : [who];
}

/**
 * 달 상태
 * @param currentKey 오늘이 속한 달
 */
export function monthState(m: TrendMonth | undefined, who: Who, coupleIds: string[], currentKey: string): MonthState {
  const people = peopleOf(who, coupleIds);
  const have = m ? people.filter((id) => m.byUser[id]) : [];
  if (have.length === 0) return 'none';
  if (have.length < people.length) return 'part';
  return m!.key >= currentKey ? 'live' : 'ok';
}

export interface MonthTotals {
  income: number;
  expense: number;
  net: number;
}

/** 고른 사람들 중 올린 사람 몫만 더한 합계 (소비분석 요약 카드와 같은 값) */
export function monthTotals(m: TrendMonth | undefined, who: Who, coupleIds: string[]): MonthTotals {
  let income = 0;
  let expense = 0;
  if (m) {
    for (const id of peopleOf(who, coupleIds)) {
      const u = m.byUser[id];
      if (!u) continue;
      income += u.summary.totalIncome || 0;
      expense += u.summary.totalExpense || 0;
    }
  }
  return { income, expense, net: income - expense };
}

export function monthCategories(m: TrendMonth | undefined, who: Who, coupleIds: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (!m) return out;
  for (const id of peopleOf(who, coupleIds)) {
    const u = m.byUser[id];
    if (!u) continue;
    for (const [name, amount] of Object.entries(u.categories)) out[name] = (out[name] ?? 0) + amount;
  }
  return out;
}

/** 직전 완성된 달 인덱스 (없으면 -1) */
export function prevCompleteIndex(states: MonthState[], from: number): number {
  for (let i = from - 1; i >= 0; i--) if (states[i] === 'ok') return i;
  return -1;
}

/** 고른 달 이전의 완성된 달 인덱스를 최근 것부터 최대 limit개 */
export function prevCompleteIndices(states: MonthState[], from: number, limit: number): number[] {
  const out: number[] = [];
  for (let i = from - 1; i >= 0 && out.length < limit; i--) if (states[i] === 'ok') out.push(i);
  return out;
}

/** 완성된 달이 2개 이상일 때만 평균을 낸다 (1개면 그 달 값과 같아서 의미 없음) */
export function averageOfComplete(values: (number | null)[], states: MonthState[]): number | null {
  const v = values.filter((x, i) => x !== null && states[i] === 'ok') as number[];
  if (v.length < 2) return null;
  return v.reduce((a, b) => a + b, 0) / v.length;
}

export interface CategoryChange {
  name: string;
  amount: number;
  transfer: boolean;
  /** 비교 기준 평균 대비 차이. 비교 불가면 null */
  diff: number | null;
}

export interface CategoryComparison {
  rows: CategoryChange[]; // 실제 소비 → 금액순
  transfers: CategoryChange[]; // 금융 이동 → 금액순
  baseIndices: number[]; // 비교에 쓴 완성된 달 인덱스 (최근 것부터, 비어 있으면 비교 없음)
}

/**
 * 고른 달의 카테고리와, 그 이전 완성된 달(최대 3개월) 평균 대비 증감.
 * 고른 달이 완성된 달이 아니면(진행 중·한 사람만·미업로드) 증감을 내지 않는다.
 */
export function compareCategories(
  months: TrendMonth[],
  states: MonthState[],
  selected: number,
  who: Who,
  coupleIds: string[],
): CategoryComparison {
  const cur = monthCategories(months[selected], who, coupleIds);
  const base = states[selected] === 'ok' ? prevCompleteIndices(states, selected, 3) : [];
  const baseCats = base.map((i) => monthCategories(months[i], who, coupleIds));
  const all: CategoryChange[] = Object.entries(cur)
    .filter(([, a]) => a > 0)
    .map(([name, amount]) => ({
      name,
      amount,
      transfer: isTransferCategory(name),
      diff: base.length ? amount - baseCats.reduce((s, c) => s + (c[name] ?? 0), 0) / base.length : null,
    }))
    .sort((a, b) => b.amount - a.amount);
  return { rows: all.filter((r) => !r.transfer), transfers: all.filter((r) => r.transfer), baseIndices: base };
}

/** 금액 차이를 짧게: 1만 원 이상은 만 원 단위, 그 아래는 원 단위 */
export function formatDiffShort(n: number): string {
  const a = Math.abs(n);
  if (a >= 10000) return `${Math.round(a / 10000).toLocaleString('ko-KR')}만 원`;
  return `${Math.round(a).toLocaleString('ko-KR')}원`;
}

/** 카테고리 목록 머리의 비교 기준 표시. 1개월이면 그 달 이름으로 쓴다 (바로 전달이 아닐 수 있어서) */
export function compareLabel(months: TrendMonth[], baseIndices: number[]): string | null {
  if (baseIndices.length === 0) return null;
  if (baseIndices.length === 1) return `${months[baseIndices[0]].month}월 대비`;
  return `${baseIndices.length}개월 평균 대비`;
}
