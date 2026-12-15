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

// 카테고리 비율 → 금액 (합계가 총지출과 정확히 일치하도록 마지막 항목에서 보정)
const CATEGORY_SHARE: Array<[string, number]> = [
  ['식비', 0.31], ['쇼핑', 0.14], ['주거·통신', 0.12], ['카페·간식', 0.09], ['생활', 0.08],
  ['취미·여가', 0.08], ['교통·자동차', 0.07], ['의료·건강', 0.04], ['여행·숙박', 0.04], ['미용', 0.03],
];
export const DEMO_CATEGORIES: Array<{ name: string; amount: number; percentage: number }> = (() => {
  let acc = 0;
  return CATEGORY_SHARE.map(([name, share], i) => {
    const amount =
      i === CATEGORY_SHARE.length - 1
        ? DEMO_TOTAL_EXPENSE - acc
        : Math.round((DEMO_TOTAL_EXPENSE * share) / 100) * 100;
    acc += amount;
    return { name, amount, percentage: Math.round((amount / DEMO_TOTAL_EXPENSE) * 100) };
  }).sort((a, b) => b.amount - a.amount);
})();
