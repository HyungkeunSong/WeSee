'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

/**
 * 하단 고정 "같이봄 시작하기".
 * 시연 폰(#app-demo)이 화면에 대부분 보이는 동안엔 내려가 숨는다 (폰의 하단 탭을 가리지 않도록).
 */
export function StickyStartButton() {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const demo = document.getElementById('app-demo');
    if (!demo) return;
    const io = new IntersectionObserver(([entry]) => setHidden(entry.intersectionRatio >= 0.55), {
      threshold: [0, 0.55, 1],
    });
    io.observe(demo);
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
