'use client';

import { subMonths } from 'date-fns';
import { uploadActions } from '@/lib/upload/upload-store';

/** 캡처에서 달을 못 읽었을 때: 최근 6개월 중에서 고름 */
export function PickMonth({ message }: { message: string }) {
  const today = new Date();
  const months = Array.from({ length: 6 }, (_, i) => subMonths(today, i));
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <p className="text-[15px] font-semibold text-gray-900">{message}</p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {months.map((m) => (
          <button
            key={m.toISOString()}
            type="button"
            onClick={() => uploadActions.start({ year: m.getFullYear(), month: m.getMonth() + 1 })}
            className="h-12 rounded-xl bg-gray-100 text-[15px] font-semibold text-gray-800 active:bg-gray-200"
          >
            {m.getFullYear() !== today.getFullYear() ? `${String(m.getFullYear()).slice(2)}년 ` : ''}
            {m.getMonth() + 1}월
          </button>
        ))}
      </div>
      <button type="button" onClick={uploadActions.finish} className="mt-3 w-full py-2 text-sm text-gray-500">
        처음부터 다시 올리기
      </button>
    </div>
  );
}

/** 이미 올린 달이면 바꿀지 물음 */
export function ConfirmOverwrite({ month }: { month: number }) {
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
      <p className="text-[17px] font-bold text-gray-900">{month}월엔 이미 올린 내역이 있어요</p>
      <p className="mt-1 text-sm text-gray-500">새로 올린 캡처로 바꿀까요? 바꾸면 전에 올린 {month}월 내역은 사라져요.</p>
      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={uploadActions.finish}
          className="flex-1 py-3.5 rounded-xl bg-gray-100 text-gray-700 font-semibold"
        >
          그대로 두기
        </button>
        <button
          type="button"
          onClick={uploadActions.confirmOverwrite}
          className="flex-1 py-3.5 rounded-xl bg-[#3182F6] text-white font-semibold active:bg-[#1C6DD0]"
        >
          새로 바꾸기
        </button>
      </div>
    </div>
  );
}
