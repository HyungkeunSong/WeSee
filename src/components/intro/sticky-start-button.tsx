'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

/**
 * 하단 고정 "같이봄 시작하기".
 * 맨 위 시작 버튼(#hero-cta)이 보이거나 시연 폰(#app-demo)이 대부분 보이는 동안엔 내려가 숨는다.
 */
export function StickyStartButton() {
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const targets = ['hero-cta', 'app-demo']
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => !!el);
    if (!targets.length) return;
    // 맨 위 시작 버튼이 보이면 중복이라 숨기고, 시연 폰이 대부분 보이면 폰 하단 탭을 가리지 않게 숨김
    const visible = new Map<Element, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          visible.set(e.target, e.target.id === 'hero-cta' ? e.isIntersecting : e.intersectionRatio >= 0.55);
        }
        setHidden([...visible.values()].some(Boolean));
      },
      { threshold: [0, 0.55, 1] },
    );
    targets.forEach((t) => io.observe(t));
    return () => io.disconnect();
  }, []);

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 bg-gradient-to-t from-white via-white/95 to-white/0 px-5 pt-6 transition-transform duration-300 ease-out ${
        hidden ? 'translate-y-full' : 'translate-y-0'
      }`}
      style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
    >
      <Link
        href="/signup"
        className="mx-auto block w-full max-w-lg rounded-2xl bg-[#3182F6] py-4 text-center text-lg font-semibold text-white shadow-[0_8px_20px_rgba(49,130,246,0.3)] active:bg-[#1C6DD0]"
      >
        같이봄 시작하기
      </Link>
    </div>
  );
}
