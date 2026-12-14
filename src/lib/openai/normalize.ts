/**
 * GPT Vision 응답 → 앱 데이터 구조 변환·검증
 *
 * 모델은 "보이는 값"만 읽고, 여러 장 병합·합계·비율·월 범위 검증은 여기서 계산한다.
 */

import { normalizeCategoryName } from '@/lib/financial/categories';
import type {
  CalendarImageResult,
  AnalysisImageResult,
  DailyTransactionsMap,
  CategoryAnalysisMap,
  RecognitionCheck,
} from '@/types/financial';

export type TossScreenType = 'calendar' | 'category' | 'other';

/** 캡처 한 장에 대한 모델 응답 (vision.ts JSON 스키마와 동일) */
export interface RawTossScreen {
  screenType: TossScreenType;
  year: number | null;
  month: number | null;
  monthTotalShown: number | null;
  days: Array<{ row: number; day: number; income: number; expense: number }>;
  categories: Array<{ name: string; amount: number }>;
}

const toAmount = (v: unknown) => Math.max(0, Math.round(Math.abs(Number(v) || 0)));

/** 해당 월의 마지막 날 */
function lastDayOf(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

/**
 * 캘린더 칸이 해당 월인지 그리드 줄 번호로 판별.
 * 토스 캘린더는 첫 줄에 지난달 말일, 마지막 줄들에 다음달 초가 흐리게 금액과 함께 보인다.
 * - 첫 줄(row 0)의 이번 달 날짜는 1~7일뿐 → 8 이상이면 지난달
 * - 넷째 줄(row 3)부터 이번 달 날짜는 15일 이상 → 14 이하면 다음달
 */
export function isDayInMonth(row: number, day: number, maxDay: number): boolean {
  if (!(day >= 1 && day <= maxDay)) return false;
  if (row === 0 && day > 7) return false;
  if (row >= 3 && day < 15) return false;
  return true;
}

/**
 * 캘린더 캡처 여러 장 병합. 같은 날짜가 겹쳐 찍혔으면 한 번만 반영(큰 값).
 */
export function mergeCalendarScreens(
  screens: RawTossScreen[],
  year: number,
  month: number
): { calendar: CalendarImageResult; check: Omit<RecognitionCheck, 'categorySum'> } {
  const maxDay = lastDayOf(year, month);
  const dailyTransactions: DailyTransactionsMap = {};

  for (const screen of screens) {
    for (const d of screen.days ?? []) {
      const day = Math.trunc(Number(d.day));
      if (!isDayInMonth(Math.trunc(Number(d.row)), day, maxDay)) continue; // 지난달·다음달 칸
      const income = toAmount(d.income);
      const expense = toAmount(d.expense);
      if (!income && !expense) continue;
      const prev = dailyTransactions[day] ?? { income: 0, expense: 0 };
      dailyTransactions[day] = {
        income: Math.max(prev.income, income),
        expense: Math.max(prev.expense, expense),
      };
    }
  }

  const values = Object.values(dailyTransactions);
  const totalIncome = values.reduce((s, d) => s + d.income, 0);
  const totalExpense = values.reduce((s, d) => s + d.expense, 0);

  // 토스 상단 월 합계 = 지출 합계 (2026-12 화면 기준)
  const shown = screens.find((s) => s.monthTotalShown != null)?.monthTotalShown;
  const tossTotalShown = shown != null ? Math.abs(shown) : null;

  return {
    calendar: {
      year,
      month,
      dailyTransactions,
      summary: { totalIncome, totalExpense, netIncome: totalIncome - totalExpense },
    },
    check: {
      tossTotalShown,
      expenseSum: totalExpense,
      totalMatched: tossTotalShown == null ? null : tossTotalShown === totalExpense,
    },
  };
}

/** 카테고리 금액 맵 → 비율 포함 분석 데이터 */
export function buildCategoryAnalysis(amounts: Record<string, number>): CategoryAnalysisMap {
  const entries = Object.entries(amounts).filter(([, v]) => v > 0);
  const total = entries.reduce((s, [, v]) => s + v, 0);
  const result: CategoryAnalysisMap = {};
  for (const [name, amount] of entries) {
    result[name] = { amount, percentage: total ? Math.round((amount / total) * 1000) / 10 : 0 };
  }
  return result;
}

/**
 * 카테고리 캡처 여러 장 병합. 스크롤하며 찍어 같은 줄이 겹치면 한 번만 반영(큰 값).
 */
export function mergeCategoryScreens(
  screens: RawTossScreen[],
  year: number,
  month: number
): AnalysisImageResult {
  const amounts: Record<string, number> = {};
  for (const screen of screens) {
    for (const c of screen.categories ?? []) {
      const name = normalizeCategoryName(String(c.name ?? ''));
      const amount = toAmount(c.amount);
      if (!name || !amount) continue;
      amounts[name] = Math.max(amounts[name] ?? 0, amount);
    }
  }
  const categoryAnalysis = buildCategoryAnalysis(amounts);
  const totalExpense = Object.values(categoryAnalysis).reduce((s, c) => s + c.amount, 0);
  return { year, month, totalExpense, categoryAnalysis };
}
