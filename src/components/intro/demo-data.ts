/**
 * 소개 페이지 시연용 가짜 데이터 (2026년 11월)
 * 실제 사용자 데이터 아님. 인물·사진도 가상(AI 생성).
 */

export const DEMO_YEAR = 2026;
export const DEMO_MONTH = 11; // 1-based

export const DEMO_PEOPLE = {
  minjun: { name: '민준', avatar: '/examples/avatar-minjun.jpg' },
  seoyeon: { name: '서연', avatar: '/examples/avatar-seoyeon.jpg' },
} as const;

export type PersonKey = keyof typeof DEMO_PEOPLE;

// day → [수입, 지출]
const MINJUN: Record<number, [number, number]> = {
  1: [0, 23400], 2: [0, 8900], 3: [0, 46200], 5: [0, 12800], 6: [0, 31500], 7: [0, 64000],
  8: [0, 9800], 10: [0, 27300], 11: [0, 15600], 12: [0, 52900], 14: [0, 38700], 15: [0, 7400],
  17: [0, 21800], 18: [0, 13200], 20: [0, 86500], 21: [0, 11900], 22: [0, 24600], 24: [0, 17300],
  25: [2150000, 42100], 26: [0, 9600], 27: [0, 33800], 28: [0, 128000], 29: [0, 14500], 30: [0, 26900],
};
const SEOYEON: Record<number, [number, number]> = {
  1: [0, 15800], 2: [0, 32400], 4: [0, 11200], 5: [0, 48700], 6: [0, 6900], 8: [0, 73500],
  9: [0, 18600], 10: [0, 9300], 12: [0, 24100], 13: [0, 57800], 14: [0, 21400], 16: [0, 35900],
  17: [0, 8200], 19: [0, 16700], 20: [0, 42300], 21: [0, 62400], 23: [0, 13600], 24: [0, 27900],
  25: [1880000, 19800], 26: [0, 44200], 27: [0, 7800], 28: [0, 31600], 29: [0, 96400], 30: [0, 12300],
};

export const DEMO_DAYS: Record<PersonKey, Record<number, [number, number]>> = {
  minjun: MINJUN,
  seoyeon: SEOYEON,
};

export interface DayTotal {
  income: number;
  expense: number;
}

/** 두 사람 합산 (who로 한 사람만 볼 수도 있음) */
export function dayTotals(who: PersonKey[] = ['minjun', 'seoyeon']): Record<number, DayTotal> {
  const out: Record<number, DayTotal> = {};
  for (const p of who) {
    for (const [d, [inc, exp]] of Object.entries(DEMO_DAYS[p])) {
      const t = (out[Number(d)] ??= { income: 0, expense: 0 });
      t.income += inc;
      t.expense += exp;
    }
  }
  return out;
}

const ALL = dayTotals();
export const DEMO_TOTAL_EXPENSE = Object.values(ALL).reduce((s, d) => s + d.expense, 0);
export const DEMO_TOTAL_INCOME = Object.values(ALL).reduce((s, d) => s + d.income, 0);

// 사람별 카테고리 비율 → 금액 (각자 합계가 그 사람 총지출과 정확히 일치하도록 마지막 항목에서 보정)
const CATEGORY_SHARE: Record<PersonKey, Array<[string, number]>> = {
  minjun: [
    ['식비', 0.30], ['교통·자동차', 0.13], ['주거·통신', 0.13], ['쇼핑', 0.10], ['취미·여가', 0.11],
    ['카페·간식', 0.07], ['생활', 0.07], ['의료·건강', 0.04], ['여행·숙박', 0.04], ['미용', 0.01],
  ],
  seoyeon: [
    ['식비', 0.32], ['쇼핑', 0.18], ['카페·간식', 0.11], ['주거·통신', 0.11], ['생활', 0.09],
    ['미용', 0.05], ['취미·여가', 0.05], ['의료·건강', 0.04], ['여행·숙박', 0.04], ['교통·자동차', 0.01],
  ],
};

export type DemoCategory = { name: string; amount: number; percentage: number };

function personCategories(who: PersonKey): Map<string, number> {
  const total = Object.values(dayTotals([who])).reduce((s, d) => s + d.expense, 0);
  const shares = CATEGORY_SHARE[who];
  const out = new Map<string, number>();
  let acc = 0;
  shares.forEach(([name, share], i) => {
    const amount = i === shares.length - 1 ? total - acc : Math.round((total * share) / 100) * 100;
    acc += amount;
    out.set(name, amount);
  });
  return out;
}

/** 'both' 또는 한 사람의 카테고리별 소비 (많은 순) */
export function demoCategories(who: PersonKey | 'both'): DemoCategory[] {
  const sum = new Map<string, number>();
  for (const p of who === 'both' ? (['minjun', 'seoyeon'] as PersonKey[]) : [who]) {
    for (const [name, amount] of personCategories(p)) sum.set(name, (sum.get(name) ?? 0) + amount);
  }
  const total = [...sum.values()].reduce((s, v) => s + v, 0);
  return [...sum.entries()]
    .map(([name, amount]) => ({ name, amount, percentage: Math.round((amount / total) * 100) }))
    .sort((a, b) => b.amount - a.amount);
}

export const DEMO_CATEGORIES = demoCategories('both');

/** 'both' 또는 한 사람의 이번 달 합계 */
export function demoTotals(who: PersonKey | 'both') {
  const t = Object.values(dayTotals(who === 'both' ? undefined : [who]));
  return { expense: t.reduce((s, d) => s + d.expense, 0), income: t.reduce((s, d) => s + d.income, 0) };
}

/** 월별로 보기 카드의 작은 막대용: 최근 6개월 지출 (마지막이 이번 달) */
export function demoRecentExpenses(who: PersonKey | 'both'): number[] {
  const now = demoTotals(who).expense;
  return [0.92, 1.08, 0.97, 1.12, 0.95, 1].map((r) => Math.round(now * r));
}
