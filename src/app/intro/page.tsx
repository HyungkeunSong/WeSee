import type { Metadata } from 'next';
import Link from 'next/link';
import { ShieldCheck, Hand, Link2Off } from 'lucide-react';
import { AppLogo } from '@/components/icons/app-logo';
import { ShareButton } from '@/components/share-button';
import { ExampleScreen } from '@/components/examples/toss-screen-examples';
import { AppDemo } from '@/components/intro/app-demo';
import { StickyStartButton } from '@/components/intro/sticky-start-button';

export const metadata: Metadata = {
  metadataBase: new URL('https://wesee-nu.vercel.app'),
  title: '같이봄 — 둘이 쓰고 번 돈, 한눈에',
  description: '배우자와 연결하고 토스 소비 캘린더·카테고리별 소비 화면만 올리면, 부부 가계부를 한눈에 볼 수 있어요.',
  openGraph: {
    title: '같이봄 — 둘이 쓰고 번 돈, 한눈에',
    description: '배우자와 연결하고 캡처 두 장만 올리면 부부 가계부가 생겨요. 직접 입력도, 계좌 연결도 없어요.',
    type: 'website',
    url: '/intro',
    siteName: '같이봄',
    images: [{ url: '/og-intro-v3.jpg', width: 1200, height: 630, alt: '같이봄 — 둘이 쓰고 번 돈, 캡처 두 장으로 같이 봐요' }],
    locale: 'ko_KR',
  },
  twitter: { card: 'summary_large_image', images: ['/og-intro-v3.jpg'] },
};

const STEPS = [
  {
    title: '배우자와 연결해요',
    body: '한 명이 초대 코드 6자리를 보내면, 다른 한 명이 입력해요.',
  },
  {
    title: '각자 토스 캡처 두 장을 올려요',
    body: '한 달에 한 번, 소비 캘린더와 카테고리별 소비 화면이면 돼요. 숫자는 AI가 읽어요.',
  },
  {
    title: '둘의 한 달을 같이 봐요',
    body: '두 사람의 수입·지출이 한 캘린더에 합쳐져요. "이날 뭐 했지?" 같이 이야기해요.',
  },
];

const PROMISES = [
  { icon: Hand, title: '직접 입력하지 않아요', body: '한 달에 캡처 두 장이면 끝' },
  { icon: Link2Off, title: '계좌를 연결하지 않아요', body: '비밀번호·인증서를 받지 않아요' },
  { icon: ShieldCheck, title: '캡처를 보관하지 않아요', body: '숫자만 읽고 이미지는 바로 지워요' },
];

export default function IntroPage() {
  return (
    <div className="fixed inset-0 overflow-y-auto overscroll-contain bg-white">
      <div className="mx-auto max-w-lg" style={{ paddingTop: 'max(2rem, env(safe-area-inset-top))' }}>
        {/* 히어로 */}
        <section className="px-6 pt-4 text-center">
          <AppLogo size={56} className="mx-auto" />
          <p className="mt-3 text-[15px] font-bold text-gray-900">같이봄</p>
          <h1 className="mt-5 text-[30px] font-bold leading-[1.3] tracking-[-0.02em] text-gray-900">
            둘이 쓰고 번 돈,
            <br />
            캡처 두 장으로 같이 봐요
          </h1>
          <p className="mt-3 text-[16px] leading-relaxed text-gray-500">
            토스 화면만 올리면
            <br />
            부부 가계부가 생겨요
          </p>
          <div id="hero-cta" className="mt-7 space-y-1">
            <Link
              href="/signup"
              className="block w-full rounded-2xl bg-[#3182F6] py-4 text-center text-[17px] font-semibold text-white active:bg-[#1C6DD0]"
            >
              같이봄 시작하기
            </Link>
            <Link href="/login" className="block py-3 text-sm text-gray-500 active:text-gray-700">
              이미 계정이 있어요
            </Link>
          </div>
        </section>

        {/* 앱 시연: 캡처 올리기 → AI 분석 → 둘의 캘린더 합치기 → 직접 눌러보기 */}
        <section className="mx-4 mt-6 rounded-[28px] bg-gradient-to-b from-[#FFF0F5] to-[#EBF4FF] px-6 pb-5 pt-8">
          <AppDemo />
        </section>

        {/* 쓰는 법 */}
        <section className="px-6 pt-16">
          <p className="text-sm font-semibold text-[#3182F6]">쓰는 법</p>
          <h2 className="mt-1 text-[24px] font-bold leading-snug tracking-[-0.02em] text-gray-900">
            한 달에 한 번,
            <br />
            세 단계면 돼요
          </h2>
          <ol className="mt-8">
            {STEPS.map((step, i) => (
              <li key={step.title} className="relative flex gap-4 pb-8 last:pb-0">
                {i < STEPS.length - 1 && <span className="absolute left-[15px] top-9 bottom-1 w-px bg-gray-200" />}
                <span className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#EBF4FF] text-sm font-bold text-[#3182F6]">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1 pt-1">
                  <p className="text-[17px] font-semibold text-gray-900">{step.title}</p>
                  <p className="mt-1 text-[15px] leading-relaxed text-gray-500">{step.body}</p>
                  {i === 1 && (
                    <div className="mt-4 grid grid-cols-2 gap-3">
                      <ExampleScreen shot="tossCalendar" label="소비 캘린더" />
                      <ExampleScreen shot="tossCategory" label="카테고리별 소비" />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-xs text-gray-400">예시 화면의 숫자와 인물은 모두 가상이에요.</p>
        </section>

        {/* 약속 */}
        <section className="px-6 pt-16">
          <p className="text-sm font-semibold text-[#3182F6]">걱정 없이</p>
          <h2 className="mt-1 text-[24px] font-bold leading-snug tracking-[-0.02em] text-gray-900">
            번거로운 건
            <br />
            다 뺐어요
          </h2>
          <ul className="mt-6 divide-y divide-gray-100 rounded-2xl bg-gray-50">
            {PROMISES.map((p) => (
              <li key={p.title} className="flex items-center gap-4 px-5 py-4">
                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-white text-[#3182F6]">
                  <p.icon size={20} />
                </span>
                <div>
                  <p className="text-[15px] font-semibold text-gray-900">{p.title}</p>
                  <p className="mt-0.5 text-sm text-gray-500">{p.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* 마무리: 공유 + 안내 (시작 버튼은 하단 고정 바) */}
        <section className="px-6 pt-20 text-center" style={{ paddingBottom: 'calc(7rem + env(safe-area-inset-bottom))' }}>
          <AppLogo size={44} className="mx-auto" />
          <p className="mt-4 text-[22px] font-bold tracking-[-0.02em] text-gray-900">이번 달부터 같이 봐요</p>
          <ShareButton className="mt-6 w-full" />
          <p className="mt-10 text-[11px] leading-relaxed text-gray-400">
            같이봄은 개인이 만든 서비스로 토스(비바리퍼블리카)와 관련이 없어요.
            <br />
            캡처 속 숫자는 AI(OpenAI)가 읽고, 이미지는 읽은 뒤 바로 지워요.
          </p>
        </section>
      </div>

      {/* 하단 고정 시작 버튼 (맨 위 시작 버튼·시연 폰이 보이는 동안 숨김) */}
      <StickyStartButton />
    </div>
  );
}
