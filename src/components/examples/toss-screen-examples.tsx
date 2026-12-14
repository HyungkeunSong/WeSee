/**
 * 예시 화면 이미지 (public/examples)
 *
 * 모두 가짜 데이터로 만든 iPhone 15(393×852) 크기 캡처. 실제 사용자 데이터·실존 인물 사진 없음.
 * - home / analysis: 같이봄 화면에 가짜 API 응답과 AI 생성 프로필 사진을 넣어 캡처
 * - toss-calendar / toss-category: 캡처할 화면 구조를 가짜 숫자로 다시 그린 예시
 */

const SHOTS = {
  home: { src: '/examples/home.webp', alt: '같이봄 홈: 둘의 소비가 합쳐진 캘린더와 날짜별 내역' },
  analysis: { src: '/examples/analysis.webp', alt: '같이봄 소비 분석: 총 지출·수입과 카테고리별 소비' },
  tossCalendar: { src: '/examples/toss-calendar.webp', alt: '캡처 예시: 소비 캘린더 화면' },
  tossCategory: { src: '/examples/toss-category.webp', alt: '캡처 예시: 카테고리별 소비 화면' },
} as const;

export type ExampleShot = keyof typeof SHOTS;

/** iPhone 15 모양 프레임 (베젤 + 다이내믹 아일랜드). 크기는 부모 너비에 맞춰 비율로 줄어듦 */
export function ExampleScreen({ shot, label, className = '' }: { shot: ExampleShot; label?: string; className?: string }) {
  const { src, alt } = SHOTS[shot];
  return (
    <figure className={`flex flex-col items-center gap-2 ${className}`}>
      <div className="w-full rounded-[16%/7.4%] bg-[#1d1d1f] p-[3.2%] shadow-[0_10px_30px_rgba(0,0,0,0.15)] ring-1 ring-[#3a3a3c]">
        <div className="relative overflow-hidden rounded-[13%/6%] bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} width={393} height={852} loading="lazy" className="block h-auto w-full" />
          {/* 다이내믹 아일랜드: 393pt 화면 기준 126×37pt, 위에서 11pt */}
          <div className="absolute left-1/2 top-[1.3%] h-[4.35%] w-[32%] -translate-x-1/2 rounded-full bg-black" />
        </div>
      </div>
      {label && <figcaption className="text-xs font-medium text-gray-600">{label}</figcaption>}
    </figure>
  );
}
