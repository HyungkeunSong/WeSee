'use client';

import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

/**
 * 소비분석 다른 달 보기 시트. 연도별 3열 그리드, 올린 달만 누를 수 있음.
 * `available`은 'yyyy-MM' 키 집합, `selected`는 지금 보고 있는 달 키.
 */
export function MonthPickerSheet({
  open,
  available,
  selected,
  onSelect,
  onClose,
}: {
  open: boolean;
  available: Set<string>;
  selected: string;
  onSelect: (key: string) => void;
  onClose: () => void;
}) {
  if (!open || typeof document === 'undefined') return null;

  const now = new Date();
  const thisKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const years = Array.from(new Set([...available].map((k) => Number(k.slice(0, 4)))))
    .concat(now.getFullYear())
    .filter((y, i, a) => a.indexOf(y) === i)
    .sort((a, b) => b - a);

  return createPortal(
    <>
      <div className="fixed inset-0 z-[100] bg-black/40 animate-[sheet-fade_.2s_ease-out]" onClick={onClose} />
      <div
        role="dialog"
        aria-label="다른 달 보기"
        className="fixed bottom-0 left-0 right-0 z-[101] mx-auto max-w-lg rounded-t-3xl bg-white animate-[sheet-up_.28s_cubic-bezier(.2,.8,.2,1)]"
        style={{ paddingBottom: 'max(env(safe-area-inset-bottom), var(--nav-safe-bottom, 0px))' }}
      >
        <div className="flex justify-center pt-3">
          <div className="h-1 w-10 rounded-full bg-gray-300" />
        </div>
        <div className="flex items-center justify-between px-5 pb-2 pt-3">
          <h2 className="text-lg font-bold text-gray-900">다른 달 보기</h2>
          <button type="button" onClick={onClose} aria-label="닫기" className="rounded-full border-0 bg-transparent p-1 text-gray-400 outline-none">
            <X size={22} />
          </button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto overscroll-contain px-5 pb-6">
          {years.map((y) => (
            <section key={y} className="mt-3">
              <p className="mb-2 text-sm font-semibold text-gray-500">{y}년</p>
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 12 }, (_, i) => {
                  const key = `${y}-${String(i + 1).padStart(2, '0')}`;
                  if (key > thisKey) return <span key={key} />;
                  const has = available.has(key);
                  const on = key === selected;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!has}
                      onClick={() => onSelect(key)}
                      className={`h-11 rounded-xl border-0 text-[15px] outline-none [-webkit-tap-highlight-color:transparent] ${
                        on
                          ? 'bg-[#3182F6] font-semibold text-white'
                          : has
                            ? 'bg-gray-50 font-medium text-gray-900 active:bg-gray-100'
                            : 'bg-transparent text-gray-300'
                      }`}
                    >
                      {i + 1}월
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
          <p className="mt-4 text-center text-xs text-gray-400">캡처를 올린 달만 고를 수 있어요</p>
        </div>
      </div>
    </>,
    document.body,
  );
}
