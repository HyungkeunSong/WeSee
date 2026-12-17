'use client'

import { apiFetch } from '@/lib/api';
import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useQueryClient } from '@tanstack/react-query'
import { X, UserPlus, Key, Copy, Check, Loader2, Send, PartyPopper } from 'lucide-react'
import { COUPLE_STATUS_KEY, markCoupleJoined, useCoupleStatus } from '@/hooks/useCoupleStatus'
import { copyInvite, sendInvite } from '@/lib/couple/share'

export type SheetStep = 'select' | 'generate' | 'join' | 'done'

interface CoupleInviteSheetProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
  /** 처음 보여 줄 단계. 홈 카드에서 "코드 다시 보기"·"받은 코드 입력"으로 바로 열 때 */
  initialStep?: SheetStep
}

/** 초대 코드를 보여 주는 동안 상대가 입력했는지 확인하는 주기 */
const POLL_MS = 4000

export function CoupleInviteSheet({ isOpen, onClose, onSuccess, initialStep = 'select' }: CoupleInviteSheetProps) {
  const queryClient = useQueryClient()
  const [step, setStep] = useState<SheetStep>(initialStep)
  const [inviteCode, setInviteCode] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const { data: status } = useCoupleStatus(isOpen && step === 'generate' ? POLL_MS : undefined)
  const partnerName = status?.partner?.name?.trim()

  // 열릴 때 시작 단계 맞추기. 코드 보기로 열면 기존 코드를 불러온다
  useEffect(() => {
    if (!isOpen) return
    setStep(initialStep)
    if (initialStep === 'generate') void handleGenerateCode()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialStep])

  // 시트가 닫힐 때 상태 초기화
  useEffect(() => {
    if (!isOpen) {
      const t = setTimeout(() => {
        setInviteCode('')
        setJoinCode('')
        setError('')
        setNotice('')
      }, 300)
      return () => clearTimeout(t)
    }
  }, [isOpen])

  // 코드를 보여 주는 동안 배우자가 입력하면 자동으로 완료 화면
  useEffect(() => {
    if (isOpen && step === 'generate' && status?.connected) setStep('done')
  }, [isOpen, step, status?.connected])

  const flash = (msg: string) => {
    setNotice(msg)
    setTimeout(() => setNotice(''), 2000)
  }

  const handleGenerateCode = async () => {
    setIsLoading(true)
    setError('')
    try {
      const response = await apiFetch('/api/couple/create-invite', { method: 'POST' })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(data.error || '초대 코드를 만들지 못했어요.')
        return
      }
      if (data.status === 'connected') {
        await queryClient.invalidateQueries({ queryKey: COUPLE_STATUS_KEY })
        setStep('done')
        return
      }
      setInviteCode(data.inviteCode)
      setStep('generate')
      void queryClient.invalidateQueries({ queryKey: COUPLE_STATUS_KEY })
    } catch {
      setError('초대 코드를 만들지 못했어요.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleJoinCouple = async () => {
    if (joinCode.length !== 6) return
    setIsLoading(true)
    setError('')
    try {
      const response = await apiFetch('/api/couple/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: joinCode }),
      })
      if (response.ok) {
        markCoupleJoined()
        await queryClient.invalidateQueries({ queryKey: COUPLE_STATUS_KEY })
        setStep('done')
      } else {
        const errorData = await response.json().catch(() => ({}))
        setError(errorData.error || '연결하지 못했어요. 코드를 확인해 주세요.')
      }
    } catch {
      setError('연결하지 못했어요. 잠시 후 다시 시도해 주세요.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSend = async () => {
    const r = await sendInvite(inviteCode)
    if (r === 'copied') flash('초대 문구를 복사했어요. 메신저에 붙여 넣어 보내 주세요.')
    if (r === 'failed') flash('복사하지 못했어요. 코드를 직접 알려 주세요.')
  }

  const handleCopy = async () => {
    const r = await copyInvite(inviteCode)
    flash(r === 'copied' ? '복사했어요' : '복사하지 못했어요. 코드를 직접 알려 주세요.')
  }

  const finish = () => {
    onSuccess?.()
    onClose()
  }

  if (!isOpen || typeof document === 'undefined') return null

  const title = { select: '배우자와 연결하기', generate: '배우자에게 코드 보내기', join: '받은 코드 입력', done: '연결됐어요' }[step]

  // body로 portal: 홈 상세 영역처럼 transform이 걸린 조상 안에 있으면 fixed가 그 안에 갇혀 잘린다
  return createPortal(
    <>
      {/* 오버레이 */}
      <div className="fixed inset-0 bg-black/40 z-[100] transition-opacity" onClick={step === 'done' ? finish : onClose} />

      {/* 바텀 시트 */}
      <div
        className="fixed bottom-0 left-0 right-0 z-[101] bg-white rounded-t-3xl"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), var(--nav-safe-bottom, 0px))' }}
      >
        <div className="flex justify-center pt-3 pb-2">
          <div className="w-10 h-1 bg-gray-300 rounded-full" />
        </div>

        <div className="flex items-center justify-between px-5 pb-3">
          <h2 className="text-lg font-bold text-gray-900">{title}</h2>
          <button onClick={step === 'done' ? finish : onClose} aria-label="닫기" className="p-2 -mr-2 text-gray-400">
            <X size={20} />
          </button>
        </div>

        <div className="px-5 pb-6">
          {step === 'select' && (
            <div className="space-y-3">
              <p className="text-sm text-gray-600 leading-relaxed mb-1">
                <b className="text-gray-900">둘 중 한 명만</b> 코드를 만들어 보내고, 다른 한 명이 그 코드를 입력하면 돼요.
              </p>

              <button
                onClick={handleGenerateCode}
                disabled={isLoading}
                className="w-full p-4 bg-gray-50 active:bg-gray-100 rounded-xl flex items-center gap-4 text-left"
              >
                <div className="w-12 h-12 bg-[#3182F6] rounded-full flex items-center justify-center flex-shrink-0">
                  <UserPlus size={22} className="text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-gray-900">내가 초대할게요</div>
                  <div className="text-sm text-gray-500">코드를 만들어 배우자에게 보내요</div>
                </div>
                {isLoading && <Loader2 size={20} className="text-gray-400 animate-spin" />}
              </button>

              <button
                onClick={() => setStep('join')}
                className="w-full p-4 bg-gray-50 active:bg-gray-100 rounded-xl flex items-center gap-4 text-left"
              >
                <div className="w-12 h-12 bg-gray-700 rounded-full flex items-center justify-center flex-shrink-0">
                  <Key size={22} className="text-white" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-gray-900">받은 코드가 있어요</div>
                  <div className="text-sm text-gray-500">배우자가 보낸 6자리 코드를 입력해요</div>
                </div>
              </button>

              {error && <p className="text-sm text-red-500">{error}</p>}
            </div>
          )}

          {step === 'generate' && (
            <div className="space-y-3">
              <div className="bg-gray-50 rounded-xl p-5 text-center">
                <p className="text-3xl font-bold text-gray-900 tracking-[0.3em] font-mono">
                  {inviteCode || <Loader2 className="inline w-7 h-7 animate-spin text-gray-300" />}
                </p>
                <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-gray-500">
                  <Loader2 size={12} className="animate-spin" />
                  배우자가 이 코드를 입력하면 바로 연결돼요
                </p>
              </div>

              <button
                onClick={handleSend}
                disabled={!inviteCode}
                className="w-full py-3.5 rounded-xl font-semibold bg-[#3182F6] active:bg-[#1C6DD0] text-white flex items-center justify-center gap-2 disabled:bg-gray-200"
              >
                <Send size={18} />
                배우자에게 보내기
              </button>
              <button
                onClick={handleCopy}
                disabled={!inviteCode}
                className="w-full py-3 rounded-xl font-semibold bg-gray-100 text-gray-800 flex items-center justify-center gap-2"
              >
                <Copy size={18} />
                코드 복사
              </button>

              {notice && (
                <p className="flex items-center justify-center gap-1 text-sm text-green-600">
                  <Check size={16} /> {notice}
                </p>
              )}
              {error && <p className="text-sm text-red-500">{error}</p>}

              <button
                onClick={() => {
                  setStep('join')
                  setError('')
                }}
                className="w-full pt-1 text-sm text-gray-500"
              >
                배우자가 먼저 코드를 보냈나요? <span className="font-semibold text-[#3182F6]">코드 입력하기</span>
              </button>
            </div>
          )}

          {step === 'join' && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500">배우자에게 받은 6자리 코드를 입력해 주세요.</p>
              <input
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                autoComplete="off"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                placeholder="ABC123"
                className="w-full px-4 py-4 text-center text-2xl font-bold tracking-[0.3em] border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#3182F6] focus:border-transparent bg-gray-50 placeholder:text-gray-300 font-mono"
              />
              <button
                onClick={handleJoinCouple}
                disabled={joinCode.length !== 6 || isLoading}
                className="w-full py-3.5 bg-[#3182F6] active:bg-[#1C6DD0] disabled:bg-gray-200 disabled:text-gray-400 text-white rounded-xl font-semibold"
              >
                {isLoading ? (
                  <span className="flex items-center justify-center gap-2">
                    <Loader2 size={18} className="animate-spin" />
                    연결 중…
                  </span>
                ) : '연결하기'}
              </button>
              {error && <p className="text-sm text-red-500">{error}</p>}
              <button
                onClick={() => {
                  setStep('select')
                  setJoinCode('')
                  setError('')
                }}
                className="w-full py-1 text-gray-500 text-sm"
              >
                코드가 없어요
              </button>
            </div>
          )}

          {step === 'done' && (
            <div className="space-y-4 text-center">
              <div className="mx-auto w-14 h-14 rounded-full bg-blue-50 flex items-center justify-center">
                <PartyPopper className="text-[#3182F6]" size={28} />
              </div>
              <div>
                <p className="text-lg font-bold text-gray-900">
                  {partnerName ? `${partnerName}님과 연결됐어요!` : '배우자와 연결됐어요!'}
                </p>
                <p className="mt-1 text-sm text-gray-500">이제 토스 캡처를 올리면 두 사람 소비가 한 캘린더에 합쳐져요.</p>
              </div>
              <button onClick={finish} className="w-full py-3.5 rounded-xl font-semibold bg-[#3182F6] text-white">
                시작하기
              </button>
            </div>
          )}
        </div>
      </div>
    </>,
    document.body
  )
}
