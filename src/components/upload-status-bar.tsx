'use client';

/**
 * 업로드 진행 상태 띠 (GNB 바로 위)
 *
 * 업로드 화면을 떠나 다른 탭을 보고 있어도 진행·완료·확인 필요 상태를 알려준다.
 * 업로드 화면에서는 화면 안에 같은 정보가 있으므로 숨긴다.
 */

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, Check, AlertTriangle, X } from 'lucide-react';
import { uploadActions, useUploadStore } from '@/lib/upload/upload-store';

export default function UploadStatusBar() {
  const { phase } = useUploadStore();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const onUploadPage = pathname === '/upload';

  // 다른 화면에 있을 때 완료되면 데이터를 새로 받고, 잠시 뒤 알림을 닫음
  useEffect(() => {
    if (phase.kind !== 'done' || onUploadPage) return;
    queryClient.invalidateQueries({ queryKey: ['financial-records'] });
    const t = setTimeout(uploadActions.finish, 4000);
    return () => clearTimeout(t);
  }, [phase.kind, onUploadPage, queryClient]);

  if (onUploadPage || phase.kind === 'idle') return null;

  const goUpload = () => router.push('/upload');

  const content =
    phase.kind === 'processing' ? (
      <div className="flex items-center gap-2 text-gray-700">
        <Loader2 className="h-4 w-4 animate-spin text-[#3182F6]" />
        <span>캡처 읽는 중… 다른 화면을 봐도 계속돼요</span>
      </div>
    ) : phase.kind === 'done' ? (
      <div className="flex items-center gap-2 text-green-700">
        <Check className="h-4 w-4" />
        <span className="flex-1">{phase.message}</span>
        <button aria-label="닫기" onClick={uploadActions.finish} className="text-gray-400">
          <X size={16} />
        </button>
      </div>
    ) : (
      <button onClick={goUpload} className="flex w-full items-center gap-2 text-left">
        <AlertTriangle className={`h-4 w-4 ${phase.kind === 'error' ? 'text-red-500' : 'text-amber-500'}`} />
        <span className="flex-1 text-gray-800">
          {phase.kind === 'review'
            ? `${phase.month}월 숫자 중 확인이 필요한 게 있어요`
            : phase.kind === 'pickMonth'
            ? '몇 월 캡처인지 골라 주세요'
            : phase.kind === 'confirmOverwrite'
            ? `${phase.month}월엔 이미 올린 내역이 있어요`
            : '캡처를 올리지 못했어요'}
        </span>
        <span className="font-semibold text-[#3182F6]">확인하기</span>
      </button>
    );

  return (
    <div className="flex-none border-t border-gray-100 bg-white px-4 py-2.5 text-sm">
      <div className="mx-auto max-w-lg">{content}</div>
    </div>
  );
}
