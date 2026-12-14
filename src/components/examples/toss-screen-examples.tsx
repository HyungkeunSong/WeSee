/**
 * 캡처 예시 화면 (가짜 숫자)
 *
 * 업로드 안내·소개 페이지에서 "이런 화면을 캡처하세요"를 보여주는 그림.
 * 실제 사용자 데이터를 쓰지 않도록 숫자는 모두 임의 값이고, 토스 화면 구조만 단순화해 흉내 낸다.
 */

const won = (n: number) => new Intl.NumberFormat('ko-KR').format(n);

/** 화면 틀 */
function PhoneFrame({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <figure className="flex flex-col items-center gap-2">
      <div className="w-full max-w-[220px] aspect-[9/17] rounded-[22px] border-[5px] border-gray-900 bg-white overflow-hidden shadow-md">
        <div className="h-full w-full overflow-hidden px-2.5 pt-3 pb-2 text-gray-900">{children}</div>
      </div>
      {label && <figcaption className="text-xs font-medium text-gray-600">{label}</figcaption>}
    </figure>
  );
}

function MonthHeader({ month }: { month: number }) {
  return (
    <div className="flex items-center justify-center gap-2 text-[11px] font-semibold">
      <span className="text-[7px] text-gray-400">◀</span>
      {month}월
      <span className="text-[7px] text-gray-300">▶</span>
    </div>
  );
}

const BAR = [
  { color: 'bg-emerald-500', w: '46%' },
  { color: 'bg-amber-400', w: '14%' },
  { color: 'bg-blue-500', w: '10%' },
  { color: 'bg-gray-200', w: '30%' },
];

function CategoryBar() {
  return (
    <div className="flex h-1.5 w-full gap-[2px] overflow-hidden rounded-full">
      {BAR.map((b, i) => (
        <div key={i} className={b.color} style={{ width: b.w }} />
      ))}
    </div>
  );
}

/* ---------- 소비 캘린더 ---------- */

// 2026년 10월: 1일이 목요일. 첫 줄 앞 칸은 지난달(흐림)
const CAL_DAYS: Array<{ day: number; faded?: boolean; income?: number; expense?: number }> = [
  { day: 27, faded: true, expense: 8000 },
  { day: 28, faded: true },
  { day: 29, faded: true, expense: 12000 },
  { day: 30, faded: true },
  { day: 1, expense: 23000 },
  { day: 2, expense: 9500 },
  { day: 3, income: 50000, expense: 41000 },
  { day: 4, expense: 15000 },
  { day: 5 },
  { day: 6, expense: 32000 },
  { day: 7, expense: 6800 },
  { day: 8, expense: 120000 },
  { day: 9 },
  { day: 10, expense: 27000 },
  { day: 11, expense: 54000 },
  { day: 12, expense: 7700 },
  { day: 13, expense: 18000 },
  { day: 14 },
  { day: 15, expense: 11000 },
  { day: 16, expense: 63000 },
  { day: 17, expense: 21000 },
];

export function TossCalendarExample({ label }: { label?: string }) {
  const total = CAL_DAYS.filter((d) => !d.faded).reduce((s, d) => s + (d.expense ?? 0), 0);
  return (
    <PhoneFrame label={label}>
      <MonthHeader month={10} />
      <div className="mt-2 flex justify-between border-b border-gray-100 pb-1 text-[7.5px] text-gray-400">
        <span className="font-bold text-gray-900">전체</span>
        <span>카드</span>
        <span>입·출금</span>
        <span>투자</span>
        <span>페이·기타</span>
      </div>
      <p className="mt-2 text-[13px] font-bold">-{won(total)}원</p>
      <p className="text-[7px] text-gray-400">지난달보다 덜 쓰는 중</p>
      <div className="mt-1.5">
        <CategoryBar />
      </div>
      <div className="mt-2 grid grid-cols-7 text-center text-[6.5px] text-gray-400">
        {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-y-1.5 text-center">
        {CAL_DAYS.map((d, i) => (
          <div key={i} className="flex flex-col items-center leading-tight">
            <span className={`text-[8.5px] font-medium ${d.faded ? 'text-gray-300' : ''}`}>{d.day}</span>
            {d.income ? <span className="text-[5.5px] text-blue-500">+{won(d.income)}</span> : null}
            {d.expense ? (
              <span className={`text-[5.5px] ${d.expense >= 100000 ? 'text-red-500' : 'text-gray-400'}`}>
                -{won(d.expense)}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </PhoneFrame>
  );
}

/* ---------- 카테고리별 소비 ---------- */

const CATEGORIES = [
  { name: '식비', amount: 412000, dot: 'bg-emerald-500' },
  { name: '쇼핑', amount: 128000, dot: 'bg-amber-400' },
  { name: '카페·간식', amount: 89000, dot: 'bg-blue-500' },
  { name: '교통·자동차', amount: 76000, dot: 'bg-gray-200' },
  { name: '주거·통신', amount: 64000, dot: 'bg-gray-200' },
  { name: '생활', amount: 41000, dot: 'bg-gray-200' },
  { name: '취미·여가', amount: 30000, dot: 'bg-gray-200' },
  { name: '미용', amount: 22000, dot: 'bg-gray-200' },
];

export function TossCategoryExample({ label }: { label?: string }) {
  return (
    <PhoneFrame label={label}>
      <MonthHeader month={10} />
      <div className="mt-3">
        <CategoryBar />
      </div>
      <ul className="mt-2.5 space-y-[9px]">
        {CATEGORIES.map((c) => (
          <li key={c.name} className="flex items-center gap-1.5 text-[8.5px]">
            <span className={`h-1.5 w-1.5 rounded-full ${c.dot}`} />
            <span className="flex-1">{c.name}</span>
            <span className="font-semibold">{won(c.amount)}원</span>
            <span className="text-[7px] text-gray-300">›</span>
          </li>
        ))}
      </ul>
    </PhoneFrame>
  );
}

/* ---------- 같이봄 합산 캘린더 (소개 페이지용) ---------- */

const COMBINED: Array<{ day: number; me?: number; partner?: number; income?: number }> = [
  { day: 1, me: 23000, partner: 15000 },
  { day: 2, me: 9500 },
  { day: 3, me: 41000, partner: 12000, income: 50000 },
  { day: 4, partner: 38000 },
  { day: 5, partner: 9000 },
  { day: 6, me: 32000 },
  { day: 7, me: 6800, partner: 21000 },
  { day: 8, me: 120000, partner: 4500 },
  { day: 9, partner: 17000 },
  { day: 10, me: 27000 },
  { day: 11, me: 54000, partner: 33000 },
  { day: 12, me: 7700 },
  { day: 13, me: 18000, partner: 8000 },
  { day: 14, partner: 26000 },
];

export function CombinedCalendarExample({ label }: { label?: string }) {
  const total = COMBINED.reduce((s, d) => s + (d.me ?? 0) + (d.partner ?? 0), 0);
  return (
    <PhoneFrame label={label}>
      <p className="text-[7px] text-gray-400">2026년</p>
      <p className="text-[14px] font-bold leading-none">10월</p>
      <div className="mt-2 rounded-lg bg-gray-50 px-2 py-1.5">
        <p className="text-[7px] text-gray-500">우리 둘이 쓴 돈</p>
        <p className="text-[12px] font-bold">{won(total)}원</p>
      </div>
      <div className="mt-2 grid grid-cols-7 text-center text-[6.5px] text-gray-400">
        {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-y-1.5 text-center">
        {[0, 1, 2, 3].map((i) => (
          <span key={`blank-${i}`} />
        ))}
        {COMBINED.map((d) => {
          const spent = (d.me ?? 0) + (d.partner ?? 0);
          return (
            <div key={d.day} className="flex flex-col items-center leading-tight">
              <span className="text-[8.5px] font-medium">{d.day}</span>
              {d.income ? <span className="text-[5.5px] text-blue-500">+{won(d.income)}</span> : null}
              {spent ? <span className="text-[5.5px] text-[#F04452]">-{won(spent)}</span> : null}
              <span className="mt-[1px] flex gap-[1px]">
                {d.me ? <span className="h-[3px] w-[3px] rounded-full bg-[#3182F6]" /> : null}
                {d.partner ? <span className="h-[3px] w-[3px] rounded-full bg-[#FF6B9D]" /> : null}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-center gap-2 text-[6.5px] text-gray-500">
        <span className="flex items-center gap-0.5">
          <span className="h-1 w-1 rounded-full bg-[#3182F6]" />나
        </span>
        <span className="flex items-center gap-0.5">
          <span className="h-1 w-1 rounded-full bg-[#FF6B9D]" />배우자
        </span>
      </div>
    </PhoneFrame>
  );
}
