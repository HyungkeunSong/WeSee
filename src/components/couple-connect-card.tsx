'use client'

import { useState } from 'react'
import { Users } from 'lucide-react'
import { useCoupleStatus } from '@/hooks/useCoupleStatus'
import { CoupleInviteSheet, type SheetStep } from '@/components/couple-invite-sheet'

/**
 * 연결 전이면 늘 보이는 안내 카드. 연결해야 캡처를 올릴 수 있어서, 시트를 한 번 닫아도
 * 다시 찾을 수 있게 홈·업로드 화면에 둔다. 연결되면 사라진다.
 * - 초대 코드를 이미 만들었으면: 그 코드를 보여 주고 "다시 보내기"·"받은 코드 입력"
 * - 아니면: "연결하기"
 */
export function CoupleConnectCard({
  onConnected,
  reason = 'home',
  className = '',
}: {
  onConnected?: () => void
  /** upload: 연결해야 올릴 수 있다는 문구 */
  reason?: 'home' | 'upload'
  className?: string
}) {
  const { data: status, isLoading } = useCoupleStatus()
  const [sheet, setSheet] = useState<SheetStep | null>(null)

  const showCard = !isLoading && !!status && !status.connected
  const pendingCode = status?.status === 'pending' ? status.inviteCode : null

  return (
    <>
      {showCard && (
      <div className={`rounded-2xl bg-blue-50 p-4 ${className}`}>
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-full bg-[#3182F6] flex items-center justify-center flex-shrink-0">
            <Users size={18} className="text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-gray-900">
              {pendingCode
                ? '배우자가 코드를 입력하길 기다리고 있어요'
                : reason === 'upload'
                  ? '배우자와 연결해야 캡처를 올릴 수 있어요'
                  : '배우자와 연결하고 시작해요'}
            </p>
            <p className="mt-1 text-xs text-gray-600 leading-relaxed">
              {pendingCode ? (
                <>
                  내 초대 코드 <b className="font-mono tracking-wider text-gray-900">{pendingCode}</b> · 배우자가 입력하면 바로 연결돼요.
                </>
              ) : (
                '연결하면 두 사람의 소비가 한 캘린더에 합쳐져요.'
              )}
            </p>
          </div>
        </div>
        {pendingCode ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => setSheet('generate')}
              className="rounded-xl bg-[#3182F6] py-2.5 text-sm font-semibold text-white active:bg-[#1C6DD0]"
            >
              코드 다시 보내기
            </button>
            <button
              onClick={() => setSheet('join')}
              className="rounded-xl bg-white py-2.5 text-sm font-semibold text-gray-800 active:bg-gray-100"
            >
              받은 코드 입력
            </button>
          </div>
        ) : (
          <button
            onClick={() => setSheet('select')}
            className="mt-3 w-full rounded-xl bg-[#3182F6] py-2.5 text-sm font-semibold text-white active:bg-[#1C6DD0]"
          >
            연결하기
          </button>
        )}
      </div>
      )}
      {sheet && (
        <CoupleInviteSheet isOpen initialStep={sheet} onClose={() => setSheet(null)} onSuccess={onConnected} />
      )}
    </>
  )
}
