'use client';

import { useState, useEffect, useRef } from 'react';
import { format, subMonths } from 'date-fns';
import { ko } from 'date-fns/locale';
import { X, ChevronDown, Check, Loader2, ImagePlus } from 'lucide-react';
import { compressImage, type CompressedImage } from '@/lib/image-utils';
import { useQueryClient } from '@tanstack/react-query';
import { createClient } from '@/lib/supabase/client';
import RecognitionReview from '@/components/recognition-review';
import type { FinancialData } from '@/types/financial';

/** 화면이 다시 보일 때까지 대기 (백그라운드에서는 iOS가 네트워크를 끊음) */
function waitUntilVisible(): Promise<void> {
  if (document.visibilityState === 'visible') return Promise.resolve();
  return new Promise((resolve) => {
    const onChange = () => {
      if (document.visibilityState === 'visible') {
        document.removeEventListener('visibilitychange', onChange);
        resolve();
      }
    };
    document.addEventListener('visibilitychange', onChange);
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 실패하면 화면이 보일 때 다시 시도 (최대 3회) */
async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      await waitUntilVisible();
      return await fn();
    } catch (e) {
      lastError = e;
      await sleep(800 * (i + 1));
    }
  }
  throw lastError;
}

/** 서버가 분석 결과를 저장했는지 updated_at 변화로 확인 (화면이 보이는 동안 최대 90초) */
async function waitForSave(
  getUpdatedAt: () => Promise<string | null>,
  prevUpdatedAt: string | null
): Promise<boolean> {
  let waited = 0;
  while (waited < 90_000) {
    await waitUntilVisible();
    try {
      if ((await getUpdatedAt()) !== prevUpdatedAt) return true;
    } catch {
      // 복귀 직후 네트워크가 아직 안 붙었을 수 있음
    }
    await sleep(2000);
    waited += 2000;
  }
  return false;
}


const MAX_IMAGES = 6;

interface PickedImage {
  id: string;
  preview: string;
  compressed: CompressedImage | null;
}

/** 토스 캡처 여러 장 선택 (종류·순서는 서버에서 자동 판별) */
function ImagePicker({
  images,
  onAdd,
  onRemove,
  disabled,
}: {
  images: PickedImage[];
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
      <h3 className="font-medium text-gray-900 text-sm">토스 캡처</h3>
      <p className="text-xs text-gray-500 mt-1 leading-relaxed">
        소비 캘린더 화면과 카테고리별 소비 화면을 함께 올려주세요.
        <br />
        카테고리가 길면 여러 장 나눠 찍어도 돼요. 순서는 상관없어요.
      </p>
      <div className="grid grid-cols-3 gap-2 mt-3">
        {images.map((img) => (
          <div key={img.id} className="relative aspect-[9/16] rounded-xl overflow-hidden bg-gray-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.preview} alt="선택한 캡처" className="w-full h-full object-cover object-top" />
            {!img.compressed && (
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-white animate-spin" />
              </div>
            )}
            {!disabled && (
              <button
                aria-label="캡처 빼기"
                onClick={() => onRemove(img.id)}
                className="absolute top-1 right-1 w-7 h-7 bg-gray-900/80 text-white rounded-full flex items-center justify-center"
              >
                <X size={16} />
              </button>
            )}
          </div>
        ))}
        {images.length < MAX_IMAGES && !disabled && (
          <label className="aspect-[9/16] rounded-xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center cursor-pointer active:bg-gray-50">
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = '';
                if (files.length) onAdd(files);
              }}
            />
            <ImagePlus className="w-7 h-7 text-gray-400" />
            <span className="text-xs text-gray-500 mt-1">캡처 추가</span>
          </label>
        )}
      </div>
    </div>
  );
}

// 단계별 진행 상태 컴포넌트
interface ProcessStepProps {
  step: number;
  currentStep: number;
  label: string;
  isError?: boolean;
}

function ProcessStep({ step, currentStep, label, isError }: ProcessStepProps) {
  const isCompleted = currentStep > step;
  const isActive = currentStep === step;

  return (
    <div className="flex items-center gap-3">
      <div
        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium transition-all ${
          isError && isActive
            ? 'bg-red-100 text-red-600 border-2 border-red-300'
            : isCompleted
            ? 'bg-green-500 text-white'
            : isActive
            ? 'bg-[#3182F6] text-white animate-pulse'
            : 'bg-gray-200 text-gray-400'
        }`}
      >
        {isCompleted ? <Check size={14} /> : isActive && !isError ? <Loader2 size={14} className="animate-spin" /> : step}
      </div>
      <span
        className={`text-sm transition-colors ${
          isError && isActive
            ? 'text-red-600 font-medium'
            : isCompleted
            ? 'text-gray-900 font-medium'
            : isActive
            ? 'text-gray-900 font-medium'
            : 'text-gray-400'
        }`}
      >
        {label}
      </span>
    </div>
  );
}


/** 캡처에서 읽은 달 → 오늘 기준 가장 최근의 (연, 월) */
function latestDateForMonth(month: number): Date {
  const now = new Date();
  const year = month > now.getMonth() + 1 ? now.getFullYear() - 1 : now.getFullYear();
  return new Date(year, month - 1, 1);
}

type Phase =
  | { kind: 'idle' }
  | { kind: 'processing'; step: number }
  | { kind: 'monthMismatch'; readMonth: number; message: string }
  | { kind: 'review'; year: number; month: number; data: FinancialData }
  | { kind: 'done'; message: string };

export default function UploadPage() {
  const today = new Date();
  const queryClient = useQueryClient();

  // 초기값은 항상 today로 설정 (SSR/CSR 일치)
  const [selectedMonth, setSelectedMonth] = useState<Date>(today);
  const [images, setImages] = useState<PickedImage[]>([]);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [error, setError] = useState('');
  const monthPickerRef = useRef<HTMLDivElement>(null);
  // 업로드가 끝난 캡처 경로 — 월만 바꿔 재시도할 때 다시 올리지 않음
  const uploadedPathsRef = useRef<string[] | null>(null);

  // 클라이언트에서 마운트 후 localStorage에서 월 복원
  useEffect(() => {
    const savedMonth = localStorage.getItem('currentMonth');
    if (savedMonth) {
      const [year, month] = savedMonth.split('-').map(Number);
      setSelectedMonth(new Date(year, month - 1, 1));
    }
  }, []);

  // 월 선택 드롭다운 외부 클릭 감지
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (monthPickerRef.current && !monthPickerRef.current.contains(event.target as Node)) {
        setShowMonthPicker(false);
      }
    };
    if (showMonthPicker) document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMonthPicker]);

  // 지난 24개월
  const availableMonths = Array.from({ length: 24 }, (_, i) => subMonths(today, i));

  const busy = phase.kind === 'processing';
  const canProcess = images.length >= 2 && images.every((img) => img.compressed) && !busy;

  const addImages = (files: File[]) => {
    uploadedPathsRef.current = null;
    const room = MAX_IMAGES - images.length;
    const picked = files.slice(0, room).map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      preview: URL.createObjectURL(file),
    }));
    setImages((prev) => [...prev, ...picked.map(({ id, preview }) => ({ id, preview, compressed: null }))]);
    for (const { id, file } of picked) {
      compressImage(file)
        .catch(() => ({ file, originalSize: file.size, compressedSize: file.size, width: 0, height: 0 }))
        .then((compressed) =>
          setImages((prev) => prev.map((img) => (img.id === id ? { ...img, compressed } : img)))
        );
    }
  };

  const removeImage = (id: string) => {
    uploadedPathsRef.current = null;
    setImages((prev) => {
      const target = prev.find((img) => img.id === id);
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((img) => img.id !== id);
    });
  };

  const goHome = async (year: number, month: number) => {
    localStorage.setItem('currentMonth', `${year}-${month}`);
    await queryClient.invalidateQueries({ queryKey: ['financial-records'] });
    window.location.href = '/?refresh=' + Date.now();
  };

  const handleProcess = async (targetMonth: Date = selectedMonth) => {
    if (busy) return;
    setError('');
    setPhase({ kind: 'processing', step: 1 });

    const year = targetMonth.getFullYear();
    const month = targetMonth.getMonth() + 1;

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        alert('로그인이 필요합니다. 로그인 페이지로 이동합니다.');
        window.location.href = '/login';
        return;
      }

      // 분석 전 레코드의 updated_at — 연결이 끊겼을 때 서버 저장 여부를 이걸로 판별
      const getRecord = async () => {
        const { data } = await supabase
          .from('financial_records')
          .select('updated_at, data')
          .eq('user_id', user.id)
          .eq('year', year)
          .eq('month', month)
          .maybeSingle();
        return data as { updated_at: string; data: FinancialData } | null;
      };
      const getUpdatedAt = async () => (await getRecord())?.updated_at ?? null;
      const prevUpdatedAt = await getUpdatedAt();

      // 1단계: 이미지 업로드 — 비공개 Storage로 직접, 동시에.
      // 앱을 백그라운드로 보내 끊기면 화면 복귀 후 자동 재시도
      let paths = uploadedPathsRef.current;
      if (!paths) {
        const batch = Date.now();
        try {
          paths = await Promise.all(
            images.map(async (img, i) => {
              const path = `${user.id}/${year}/${month}/${batch}_${i}.jpg`;
              await withRetry(async () => {
                const { error: uploadError } = await supabase.storage
                  .from('financial-images')
                  .upload(path, img.compressed!.file, { contentType: 'image/jpeg', upsert: false });
                // 이전 시도가 실제로는 올라갔는데 응답만 못 받은 경우 → 성공으로 처리
                if (uploadError && !/exists|duplicate/i.test(uploadError.message)) {
                  throw new Error(uploadError.message);
                }
              });
              return path;
            })
          );
        } catch (uploadErr) {
          throw new Error(`이미지 업로드 실패: ${uploadErr instanceof Error ? uploadErr.message : '알 수 없는 오류'}`);
        }
        uploadedPathsRef.current = paths;
      }

      // 2단계: AI 분석·저장. 서버는 연결이 끊겨도 끝까지 진행한다.
      setPhase({ kind: 'processing', step: 2 });

      let processRes: Response | null = null;
      try {
        processRes = await fetch('/api/process-images', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paths, year, month }),
        });
      } catch {
        processRes = null; // 백그라운드 전환 등으로 응답을 못 받음
      }

      let saved: FinancialData | null = null;

      if (processRes?.ok) {
        saved = (await processRes.json()).data as FinancialData;
      } else if (processRes && processRes.status < 500) {
        const body = await processRes.json().catch(() => ({}));
        if (body.code === 'MONTH_MISMATCH') {
          setPhase({ kind: 'monthMismatch', readMonth: body.readMonth, message: body.error });
          return;
        }
        // 다시 골라 올려야 하는 실패 → 업로드한 캡처는 서버에서 지워짐
        uploadedPathsRef.current = null;
        throw new Error(body.details || body.error || 'AI 분석 실패');
      } else {
        // 응답이 없거나 서버 오류 → 서버가 실제로 저장했는지 확인
        let errorMessage = '분석 결과를 확인하지 못했어요. 다시 시도해 주세요.';
        if (processRes) {
          const body = await processRes.json().catch(() => ({}));
          errorMessage = body.details || body.error || errorMessage;
        }
        setPhase({ kind: 'processing', step: 3 });
        const ok = processRes
          ? (await getUpdatedAt()) !== prevUpdatedAt
          : await waitForSave(getUpdatedAt, prevUpdatedAt);
        if (!ok) throw new Error(errorMessage);
        saved = (await getRecord())?.data ?? null;
      }

      uploadedPathsRef.current = null;
      setSelectedMonth(targetMonth);

      // 토스 합계와 맞으면 바로 홈으로, 아니면 확인·수정 화면
      if (saved?.check?.totalMatched === true) {
        const total = new Intl.NumberFormat('ko-KR').format(saved.check.tossTotalShown ?? 0);
        setPhase({ kind: 'done', message: `토스 합계 ${total}원과 일치해요` });
        setTimeout(() => goHome(year, month), 900);
      } else if (saved) {
        setPhase({ kind: 'review', year, month, data: saved });
      } else {
        setPhase({ kind: 'done', message: '저장했어요' });
        setTimeout(() => goHome(year, month), 900);
      }
    } catch (err) {
      console.error('처리 오류:', err);
      setError(err instanceof Error ? err.message : '알 수 없는 오류가 발생했습니다.');
      setPhase({ kind: 'idle' });
    }
  };

  const processStep = phase.kind === 'processing' ? phase.step : 0;

  return (
    <div className="absolute inset-0 bg-white flex flex-col overflow-hidden">
      {/* Header - flex-none으로 고정 */}
      <div className="flex-none bg-white border-b border-gray-100 z-50" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
        <div className="h-[90px] max-w-[430px] mx-auto px-4 flex flex-col justify-end pb-4">
          <h1 className="text-3xl font-bold text-gray-900">
            {phase.kind === 'review' ? '인식 결과 확인' : '데이터 업로드'}
          </h1>
        </div>
      </div>

      {/* 컨텐츠 - 여기만 스크롤 */}
      <div className="flex-1 overflow-y-auto bg-gray-50 p-4 space-y-4 overscroll-contain">
        <div className="max-w-lg mx-auto w-full space-y-4">
          {phase.kind === 'review' ? (
            <RecognitionReview
              year={phase.year}
              month={phase.month}
              data={phase.data}
              onDone={() => goHome(phase.year, phase.month)}
            />
          ) : (
            <>
              {/* 월 선택 */}
              <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
                <div ref={monthPickerRef} className="relative">
                  <button
                    disabled={busy}
                    onClick={() => setShowMonthPicker(!showMonthPicker)}
                    className={`w-full flex items-center justify-between px-4 py-3 bg-white border-2 border-gray-200 hover:border-gray-300 transition-colors ${
                      showMonthPicker ? 'rounded-t-xl' : 'rounded-xl'
                    }`}
                  >
                    <span className="font-semibold text-gray-900">
                      {format(selectedMonth, 'yyyy년 M월', { locale: ko })}
                    </span>
                    <ChevronDown
                      className={`text-gray-500 transition-transform ${showMonthPicker ? 'rotate-180' : ''}`}
                      size={20}
                    />
                  </button>

                  {showMonthPicker && (
                    <div className="absolute left-0 right-0 top-[calc(100%-2px)] bg-white border-2 border-t border-gray-200 rounded-b-xl shadow-lg max-h-60 overflow-y-auto z-50">
                      {availableMonths.map((m) => (
                        <button
                          key={m.toISOString()}
                          onClick={() => {
                            setSelectedMonth(m);
                            setShowMonthPicker(false);
                          }}
                          className={`w-full px-4 py-3 text-left hover:bg-gray-50 transition-colors ${
                            format(m, 'yyyy-MM') === format(selectedMonth, 'yyyy-MM')
                              ? 'bg-[#EBF4FF] text-[#3182F6] font-medium'
                              : 'text-gray-700'
                          }`}
                        >
                          {format(m, 'yyyy년 M월', { locale: ko })}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <ImagePicker images={images} onAdd={addImages} onRemove={removeImage} disabled={busy || phase.kind === 'done'} />

              {/* 처리 버튼 또는 진행 상태 */}
              {phase.kind === 'idle' && (
                <button
                  onClick={() => handleProcess()}
                  disabled={!canProcess}
                  className={`w-full py-4 rounded-xl font-semibold text-lg transition-colors ${
                    canProcess ? 'bg-[#3182F6] hover:bg-[#1C6DD0] text-white' : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  데이터 인식 시작
                </button>
              )}

              {phase.kind === 'processing' && (
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                  <div className="space-y-4">
                    <ProcessStep step={1} currentStep={processStep} label="이미지 업로드" />
                    <ProcessStep step={2} currentStep={processStep} label="AI 분석·저장" />
                    <ProcessStep step={3} currentStep={processStep} label="저장 결과 확인" />
                  </div>
                  <p className="text-xs text-gray-500 mt-4 text-center">
                    다른 앱을 써도 분석은 계속돼요. 돌아오면 결과를 확인해요.
                  </p>
                </div>
              )}

              {phase.kind === 'monthMismatch' && (
                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
                  <p className="text-sm font-medium text-gray-900">{phase.message}</p>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => handleProcess(latestDateForMonth(phase.readMonth))}
                      className="flex-1 py-3 rounded-xl bg-[#3182F6] text-white text-sm font-semibold"
                    >
                      {format(latestDateForMonth(phase.readMonth), 'yyyy년 M월', { locale: ko })}로 저장
                    </button>
                    <button
                      onClick={() => setPhase({ kind: 'idle' })}
                      className="flex-1 py-3 rounded-xl bg-white border border-gray-200 text-gray-700 text-sm font-semibold"
                    >
                      다시 고르기
                    </button>
                  </div>
                </div>
              )}

              {phase.kind === 'done' && (
                <div className="bg-green-50 border border-green-100 rounded-2xl p-5 flex items-center justify-center gap-2">
                  <Check className="w-5 h-5 text-green-600" />
                  <p className="text-sm font-medium text-green-700">{phase.message}</p>
                </div>
              )}

              {/* 에러 메시지 */}
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <p className="text-sm text-red-600 font-medium">{error}</p>
                </div>
              )}

              {images.length > 0 && phase.kind === 'idle' && (
                <div className="text-center text-xs text-gray-500 pb-4">
                  선택한 월에 이미 데이터가 있다면 새로운 데이터로 업데이트됩니다.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
