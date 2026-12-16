/**
 * 캡처에서 읽은 달(연도는 캡처에 없음)을 실제 연·월로 정한다.
 * 올린 날 기준으로 지나갔거나 진행 중인 가장 가까운 달: 1월에 올린 12월 캡처는 작년 12월.
 */
export function resolveCaptureMonth(readMonth: number, ref: { year: number; month: number }) {
  return { year: readMonth > ref.month ? ref.year - 1 : ref.year, month: readMonth };
}
