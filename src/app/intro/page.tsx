import type { Metadata } from 'next';
import Link from 'next/link';
import { Heart, Upload, CalendarHeart, ShieldCheck, Hand, Link2Off } from 'lucide-react';
import { ShareButton } from '@/components/share-button';
import { ExampleScreen } from '@/components/examples/toss-screen-examples';

export const metadata: Metadata = {
  metadataBase: new URL('https://wesee-nu.vercel.app'),
  title: '같이봄 — 둘이 쓴 돈, 한눈에',
  description: '커플 연결하고 토스 소비 캘린더·카테고리별 소비 화면만 올리면, 부부 가계부를 한눈에 볼 수 있어요.',
  openGraph: {
    title: '같이봄 — 둘이 쓴 돈, 한눈에',
    description: '커플 연결하고 캡처 두 장만 올리면 부부 가계부 완성. 수동 입력도, 계좌 연결도 없어요.',
    type: 'website',
    url: '/intro',
    siteName: '같이봄',
    images: [{ url: '/og-intro.jpg', width: 1200, height: 630, alt: '같이봄 — 둘이 쓴 돈, 캡처 두 장으로 같이 봐요' }],
    locale: 'ko_KR',
  },
  twitter: { card: 'summary_large_image', images: ['/og-intro.jpg'] },
};

const STEPS = [
  {
    icon: Heart,
    color: 'bg-[#FFF0F5] text-[#FF6B9D]',
    title: '커플 연결',
    body: '초대 코드 하나로 배우자와 연결해요.',
  },
  {
    icon: Upload,
    color: 'bg-[#EBF4FF] text-[#3182F6]',
    title: '토스 화면 캡처 두 장 올리기',
    body: '한 달에 한 번, 각자 소비 캘린더와 카테고리별 소비 화면을 올려요. AI가 숫자를 읽어요.',
  },
  {
    icon: CalendarHeart,
    color: 'bg-purple-50 text-purple-500',
    title: '우리 집 가계부를 한눈에',
    body: '둘의 소비가 하나의 캘린더와 카테고리로 합쳐져요. "이날 뭐 했지?" 같이 이야기해요.',
  },
];

const POINTS = [
  { icon: Hand, title: '수동 입력 없음', body: '한 달에 캡처 두 장이면 끝' },
  { icon: Link2Off, title: '계좌 연결 없음', body: '비밀번호·인증서를 받지 않아요' },
  { icon: ShieldCheck, title: '캡처는 바로 삭제', body: '숫자만 읽고 이미지는 보관하지 않아요' },
];

export default function IntroPage() {
  return (
    <div className="fixed inset-0 overflow-y-auto overscroll-contain bg-white">
      <div className="mx-auto max-w-lg px-5" style={{ paddingTop: 'max(2.5rem, env(safe-area-inset-top))' }}>
        {/* 히어로 */}
        <section className="text-center">
          <p className="text-2xl font-extrabold bg-gradient-to-r from-pink-500 via-purple-500 to-blue-500 bg-clip-text text-transparent">
            같이봄
          </p>
          <h1 className="mt-4 text-[28px] font-bold leading-snug text-gray-900">
            둘이 쓴 돈,
            <br />
            캡처 두 장으로 같이 봐요
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-gray-600">
            커플 연결하고 토스 소비 캘린더·카테고리별 소비 화면을 올리면
            <br className="hidden sm:block" /> 부부 가계부를 한눈에 볼 수 있어요.
          </p>
          <div className="mt-6 flex flex-col gap-2">
            <Link href="/signup" className="w-full rounded-xl bg-[#3182F6] py-4 text-lg font-semibold text-white active:bg-[#1C6DD0]">
              같이봄 시작하기
            </Link>
            <Link href="/login" className="py-2 text-sm text-gray-500">
              이미 계정이 있어요
            </Link>
            <ShareButton className="mx-auto mt-1" />
          </div>
        </section>

        {/* 결과 미리보기 */}
        <section className="mt-8 rounded-3xl bg-gradient-to-b from-[#FFF0F5] to-[#EBF4FF] px-5 pt-8 pb-6">
          <div className="grid grid-cols-2 gap-3">
            <ExampleScreen shot="home" label="둘의 소비를 한 캘린더에" />
            <ExampleScreen shot="analysis" label="카테고리별로 한눈에" className="mt-8" />
          </div>
        </section>

        {/* 사용 방법 */}
        <section className="mt-12">
          <h2 className="text-xl font-bold text-gray-900">이렇게 써요</h2>
          <ol className="mt-5 space-y-6">
            {STEPS.map((step, i) => (
              <li key={step.title} className="flex gap-4">
                <div className={`flex h-11 w-11 flex-none items-center justify-center rounded-2xl ${step.color}`}>
                  <step.icon size={22} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-gray-400">STEP {i + 1}</p>
                  <p className="mt-0.5 font-semibold text-gray-900">{step.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-gray-600">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* 캡처 예시 */}
        <section className="mt-12">
          <h2 className="text-xl font-bold text-gray-900">올리는 화면은 이 두 장</h2>
          <p className="mt-1 text-sm text-gray-500">캡처 순서는 상관없어요. 예시 화면의 숫자와 인물은 모두 가상이에요.</p>
          <div className="mt-5 grid grid-cols-2 gap-4">
            <ExampleScreen shot="tossCalendar" label="소비 캘린더" />
            <ExampleScreen shot="tossCategory" label="카테고리별 소비" />
          </div>
        </section>

        {/* 특징 */}
        <section className="mt-12 grid gap-3">
          {POINTS.map((p) => (
            <div key={p.title} className="flex items-center gap-3 rounded-2xl bg-gray-50 px-4 py-4">
              <p.icon size={20} className="flex-none text-[#3182F6]" />
              <div>
                <p className="text-sm font-semibold text-gray-900">{p.title}</p>
                <p className="text-xs text-gray-500">{p.body}</p>
              </div>
            </div>
          ))}
        </section>

        {/* 하단 CTA */}
        <section className="mt-12 text-center" style={{ paddingBottom: 'max(2.5rem, env(safe-area-inset-bottom))' }}>
          <p className="text-lg font-bold text-gray-900">이번 달부터 같이 봐요</p>
          <Link
            href="/signup"
            className="mt-4 block w-full rounded-xl bg-[#3182F6] py-4 text-lg font-semibold text-white active:bg-[#1C6DD0]"
          >
            같이봄 시작하기
          </Link>
          <ShareButton className="mt-3 w-full" />
          <p className="mt-6 text-[11px] leading-relaxed text-gray-400">
            같이봄은 개인이 만든 서비스로 토스(비바리퍼블리카)와 관련이 없어요.
            <br />
            캡처 속 숫자는 AI(OpenAI)가 읽고, 이미지는 분석 후 바로 삭제돼요.
          </p>
        </section>
      </div>
    </div>
  );
}
