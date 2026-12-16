/** '월별로 보기' 카드 왼쪽의 장식용 작은 막대 (최근 6개월 지출). 소비분석과 소개 시연이 같이 쓴다 */
export function MiniBars({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(...values, 1);
  const six = [...Array(Math.max(0, 6 - values.length)).fill(null), ...values].slice(-6);
  return (
    <span className="flex items-end gap-[3px] h-5" aria-hidden="true">
      {six.map((v, i) => (
        <span
          key={i}
          className="w-[5px] rounded-sm"
          style={{ height: v === null ? 3 : Math.max(3, (v / max) * 20), background: i === 5 ? color : v === null ? '#F3F4F6' : '#D1D5DB' }}
        />
      ))}
    </span>
  );
}
