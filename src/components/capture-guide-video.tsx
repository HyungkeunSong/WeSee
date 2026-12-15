'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, X } from 'lucide-react';

/**
 * 업로드 화면의 캡처 가이드 영상 (public/guide). 화면 속 숫자·이름·사진은 모두 가짜.
 * - 영상은 카드를 눌러 시트를 열 때만 받는다 (업로드 화면 진입만으로는 요청 없음).
 * - 앱인토스 빌드는 번들 크기를 줄이려고 영상을 Vercel(NEXT_PUBLIC_API_BASE)에서 받는다.
 *   포스터·썸네일은 작아서 toss/vite.config.ts SHARED_PUBLIC_ASSETS로 번들에 포함.
 */
const VIDEO_SRC = `${process.env.NEXT_PUBLIC_API_BASE ?? ''}/guide/capture-guide.mp4`;
const POSTER_SRC = '/guide/capture-guide-poster.webp';
const THUMB_SRC = '/guide/capture-guide-thumb.webp'; // 카드 전용 가로 썸네일(카드가 이 비율을 따름), guide-video/tools/make_thumb.py
const DURATION_LABEL = '22초';

function GuideVideoSheet({ onClose }: { onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-black"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="캡처 올리는 법 영상"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex justify-end px-3 pt-3">
        <button onClick={onClose} aria-label="닫기" className="h-10 w-10 rounded-full bg-white/15 text-white flex items-center justify-center">
          <X size={22} />
        </button>
      </div>

      <div className="flex-1 min-h-0 flex items-center justify-center px-4 py-3">
        {failed ? (
          <p className="text-sm text-white/80" onClick={(e) => e.stopPropagation()}>
            영상을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.
          </p>
        ) : (
          <video
            ref={videoRef}
            src={VIDEO_SRC}
            poster={POSTER_SRC}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            onClick={(e) => e.stopPropagation()}
            onTimeUpdate={(e) => {
              const v = e.currentTarget;
              if (v.duration) setProgress(v.currentTime / v.duration);
            }}
            onError={() => setFailed(true)}
            className="max-h-full max-w-full aspect-[9/16] rounded-2xl bg-black"
          />
        )}
      </div>

      <div className="px-6 pb-4">
        <div className="h-1 rounded-full bg-white/20 overflow-hidden">
          <div className="h-full bg-white" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** 가이드 맨 위 영상 카드. 누르면 전체 화면 시트에서 소리 없이 반복 재생 */
export function CaptureGuideVideoCard() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="w-full overflow-hidden rounded-xl border border-gray-100 bg-white text-left active:bg-gray-50"
      >
        <div className="relative aspect-[1032/432] overflow-hidden bg-gradient-to-r from-[#FFF0F5] to-[#EBF4FF]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={THUMB_SRC} alt="" width={1032} height={432} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          {/* 재생 버튼은 오른쪽 휴대폰 위 (왼쪽 제목 글씨를 가리지 않게) */}
          <div className="absolute left-[78%] top-1/2 -translate-x-1/2 -translate-y-1/2">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-gray-900/75 text-white shadow-lg backdrop-blur-sm">
              <Play size={20} className="ml-0.5" fill="currentColor" />
            </span>
          </div>
        </div>
        <div className="flex items-center justify-between px-3 py-2.5">
          <span className="text-sm font-semibold text-gray-900">영상으로 보기</span>
          <span className="text-xs text-gray-400">{DURATION_LABEL}</span>
        </div>
      </button>

      {open && typeof document !== 'undefined' && <GuideVideoSheet onClose={() => setOpen(false)} />}
    </>
  );
}
