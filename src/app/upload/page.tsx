'use client';

import { useState, useEffect, useRef } from 'react';
import { format, subMonths } from 'date-fns';
import { ko } from 'date-fns/locale';
import { X, ChevronDown, Check, Loader2, ImagePlus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import RecognitionReview from '@/components/recognition-review';
import { ExampleScreen } from '@/components/examples/toss-screen-examples';
import { CaptureGuideVideoCard } from '@/components/capture-guide-video';
import { MAX_IMAGES, uploadActions, useUploadStore, type PickedImage } from '@/lib/upload/upload-store';
import { IS_TOSS, hardNavigate, platformHooks } from '@/lib/platform';
import { CoupleConnectCard } from '@/components/couple-connect-card';
import { useCoupleStatus } from '@/hooks/useCoupleStatus';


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
      {IS_TOSS && (
        <p className="text-xs text-gray-500 mt-2 rounded-lg bg-gray-50 px-3 py-2 leading-relaxed">
          올린 캡처는 AI(OpenAI)가 읽어 금액을 정리해요. 캡처 원본은 분석에만 쓰고 보관하지 않아요.
        </p>
      )}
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
        {images.length < MAX_IMAGES && !disabled && IS_TOSS && platformHooks.pickImages && (
          // 앱인토스: 앨범 API로 사진 선택
          <button
            type="button"
            onClick={async () => {
              const files = await platformHooks.pickImages!(MAX_IMAGES - images.length).catch(() => []);
              if (files.length) onAdd(files);
            }}
            className="aspect-[9/16] rounded-xl border-2 border-dashed border-gray-200 flex flex-col items-center justify-center active:bg-gray-50"
          >
            <ImagePlus className="w-7 h-7 text-gray-400" />
            <span className="text-xs text-gray-500 mt-1">캡처 추가</span>
          </button>
        )}
        {images.length < MAX_IMAGES && !disabled && !(IS_TOSS && platformHooks.pickImages) && (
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


/** 어떤 화면을 캡처하는지 예시 (숫자는 가짜) */
function CaptureGuide({ defaultOpen }: { defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3">
        <span className="text-sm font-medium text-gray-900">어떤 화면을 캡처하나요?</span>
        <ChevronDown size={18} className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-4 pb-4">
          <CaptureGuideVideoCard />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <ExampleScreen shot="tossCalendar" label="① 소비 캘린더" />
            <ExampleScreen shot="tossCategory" label="② 카테고리별 소비" />
          </div>
          <ol className="mt-4 space-y-1.5 text-xs text-gray-600 leading-relaxed list-decimal pl-4">
            <li>토스에서 이번 달 소비 캘린더 화면을 열고, 월 합계와 날짜 칸이 다 보이게 캡처</li>
            <li>같은 화면의 <b>분석</b>에서 카테고리별 금액 목록을 캡처 (길면 나눠서 여러 장)</li>
            <li>위의 월 선택이 캡처한 달과 같은지 확인하고 올리기</li>
          </ol>
          <p className="mt-2 text-[11px] text-gray-400">예시 화면의 숫자는 모두 가짜예요.</p>
        </div>
      )}
    </div>
  );
}

export default function UploadPage() {
  const today = new Date();
  const queryClient = useQueryClient();
  const { images, selectedMonth: storedMonth, phase } = useUploadStore();

  // 기본 월: 저장된 월(localStorage) → 오늘. 초기값은 today로 (SSR/CSR 일치)
  const [defaultMonth, setDefaultMonth] = useState<Date>(today);
  const selectedMonth = storedMonth ?? defaultMonth;
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const monthPickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedMonth = localStorage.getItem('currentMonth');
    if (savedMonth) {
      const [year, month] = savedMonth.split('-').map(Number);
      setDefaultMonth(new Date(year, month - 1, 1));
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

  const goHome = async () => {
    uploadActions.finish();
    await queryClient.invalidateQueries({ queryKey: ['financial-records'] });
    hardNavigate('/?refresh=' + Date.now());
  };

  // 이 화면에서 완료되면 잠깐 결과를 보여주고 홈으로
  useEffect(() => {
    if (phase.kind !== 'done') return;
    const t = setTimeout(goHome, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.kind]);

  // 지난 24개월
  const availableMonths = Array.from({ length: 24 }, (_, i) => subMonths(today, i));

  // 서버는 연결된 커플만 저장한다. 연결 전이면 캡처를 고르기 전에 알려 준다
  const { data: couple } = useCoupleStatus();
  const needsCouple = couple?.connected === false;

  const busy = phase.kind === 'processing';
  const canProcess = !needsCouple && images.length >= 2 && images.every((img) => img.compressed) && phase.kind === 'idle';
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
            <RecognitionReview year={phase.year} month={phase.month} data={phase.data} onDone={goHome} />
          ) : (
            <>
              {/* 연결되면 스스로 숨는다. 조건부로 감싸면 연결 완료 시트가 바로 사라짐 */}
              <CoupleConnectCard reason="upload" />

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
                            uploadActions.setSelectedMonth(m);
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

              <ImagePicker
                images={images}
                onAdd={uploadActions.addImages}
                onRemove={uploadActions.removeImage}
                disabled={phase.kind !== 'idle' && phase.kind !== 'error'}
              />

              {(phase.kind === 'idle' || phase.kind === 'error') && (
                <button
                  onClick={() => uploadActions.start(selectedMonth)}
                  disabled={!canProcess && phase.kind !== 'error'}
                  className={`w-full py-4 rounded-xl font-semibold text-lg transition-colors ${
                    canProcess || phase.kind === 'error'
                      ? 'bg-[#3182F6] hover:bg-[#1C6DD0] text-white'
                      : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  {phase.kind === 'error' ? '다시 시도' : '데이터 인식 시작'}
                </button>
              )}

              {(phase.kind === 'idle' || phase.kind === 'error') && (
                <CaptureGuide defaultOpen={images.length === 0} />
              )}

              {phase.kind === 'processing' && (
                <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
                  <div className="space-y-4">
                    <ProcessStep step={1} currentStep={processStep} label="이미지 업로드" />
                    <ProcessStep step={2} currentStep={processStep} label="AI 분석·저장" />
                    <ProcessStep step={3} currentStep={processStep} label="저장 결과 확인" />
                  </div>
                  <p className="text-xs text-gray-500 mt-4 text-center">
                    다른 탭이나 다른 앱을 봐도 분석은 계속돼요.
                  </p>
                </div>
              )}

              {phase.kind === 'monthMismatch' && (
                <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
                  <p className="text-sm font-medium text-gray-900">{phase.message}</p>
                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => uploadActions.start(latestDateForMonth(phase.readMonth))}
                      className="flex-1 py-3 rounded-xl bg-[#3182F6] text-white text-sm font-semibold"
                    >
                      {format(latestDateForMonth(phase.readMonth), 'yyyy년 M월', { locale: ko })}로 저장
                    </button>
                    <button
                      onClick={uploadActions.backToIdle}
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

              {phase.kind === 'error' && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4">
                  <p className="text-sm text-red-600 font-medium">{phase.message}</p>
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
