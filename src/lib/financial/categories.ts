/**
 * 토스 카테고리 분류
 *
 * 토스 "카테고리별 소비"에는 실제 소비가 아닌 돈의 이동(이체·카드대금 등)도 섞여 있다.
 * 부부끼리 보낸 이체는 한 사람 지출 + 다른 사람 수입으로 두 번 잡히고,
 * 카드대금은 카드로 쓴 소비와 중복되므로 소비 합계에서 분리해 보여준다.
 */

/** 실제 소비 카테고리 (화면 이름 그대로) */
export const SPENDING_CATEGORIES = [
  '식비',
  '카페·간식',
  '편의점·마트·잡화',
  '술·유흥',
  '쇼핑',
  '취미·여가',
  '의료·건강·피트니스',
  '주거·통신',
  '보험·세금·기타금융',
  '미용',
  '교통·자동차',
  '여행·숙박',
  '교육',
  '생활',
  '기부·후원',
  '선물/축의/조의',
  '카테고리 없음',
] as const;

/** 소비가 아닌 돈의 이동 */
export const TRANSFER_CATEGORIES = [
  '이체',
  '급여',
  '카드대금',
  '저축·투자',
  '후불결제대금',
  'ATM출금',
] as const;

export const TOSS_CATEGORIES = [...SPENDING_CATEGORIES, ...TRANSFER_CATEGORIES] as const;

export function isTransferCategory(name: string): boolean {
  return (TRANSFER_CATEGORIES as readonly string[]).includes(name);
}

/** 화면 표기 차이를 토스 표준 카테고리명으로 */
const CATEGORY_ALIASES: Record<string, string> = {
  '주거/통신': '주거·통신',
  '주거-통신': '주거·통신',
  '의료·건강': '의료·건강·피트니스',
  '교통': '교통·자동차',
  '자동차': '교통·자동차',
  '문화·여가': '취미·여가',
};

export function normalizeCategoryName(name: string): string {
  const trimmed = name.trim().replace(/\s*[·∙・•]\s*/g, '·');
  if ((TOSS_CATEGORIES as readonly string[]).includes(trimmed)) return trimmed;
  return CATEGORY_ALIASES[trimmed] ?? trimmed;
}
