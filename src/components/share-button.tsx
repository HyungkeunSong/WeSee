'use client';

import { useState } from 'react';
import { Share, Check } from 'lucide-react';

const SHARE_URL = 'https://wesee-nu.vercel.app/intro';
const SHARE_TEXT = '둘이 쓰고 번 돈, 캡처 두 장으로 같이 봐요. 부부 가계부 같이봄';

/**
 * 소개 페이지 공유 버튼.
 * 휴대폰: 기본 공유 시트(카톡·메시지 등). 공유 시트가 없는 브라우저: 링크 복사.
 */
export function ShareButton({ className = '' }: { className?: string }) {
  const [copied, setCopied] = useState(false);

  const onShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: '같이봄', text: SHARE_TEXT, url: SHARE_URL });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return; // 사용자가 닫음
      }
    }
    try {
      await navigator.clipboard.writeText(SHARE_URL);
    } catch {
      window.prompt('링크를 복사해 주세요', SHARE_URL);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={onShare}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-gray-700 active:bg-gray-50 ${className}`}
    >
      {copied ? <Check size={16} className="text-emerald-500" /> : <Share size={16} />}
      {copied ? '링크를 복사했어요' : '친구에게 공유하기'}
    </button>
  );
}
