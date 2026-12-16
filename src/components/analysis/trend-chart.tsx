'use client';

import { useRef } from 'react';
import { formatDiffShort, type MonthState } from '@/lib/financial/trend';

/**
 * 월별로 보기 그래프. 한 화면에 6칸, 옆으로 밀어 이전 달을 본다.
 * - 전체 모드: 회색 수입 막대 안에 지출이 차오른다 (남은 회색 칸 = 순수입)
 * - 카테고리 모드: 그 카테고리 금액만
 */

export interface ChartSlot {
  key: string;
  year: number;
  month: number;
  state: MonthState;
  income: number; // 카테고리 모드면 0
  value: number; // 지출 또는 카테고리 금액
  missingLabel?: string; // 'part'일 때 "서연 없음"
}

export const SLOTS = 6;

export function TrendChart({
  slots,
  selectedKey,
  color,
  mode,
  average,
  onSelect,
  onShift,
}: {
  slots: ChartSlot[]; // 최대 6개, 오래된 달 → 최근 달
  selectedKey: string;
  color: string;
  mode: 'total' | 'category';
  average: number | null;
  onSelect: (key: string) => void;
  /** -1: 이전 달 쪽으로, +1: 최근 달 쪽으로 */
  onShift: (delta: -1 | 1) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; moved: boolean; locked: 'x' | 'y' | null } | null>(null);

  const scale =
    Math.max(
      1,
      average ?? 0,
      ...slots.map((s) => (s.state === 'none' ? 0 : mode === 'total' ? Math.max(s.income, s.value) : s.value)),
    ) * 1.08;
  const pct = (v: number) => `${Math.min(100, (v / scale) * 100)}%`;
  const padded: (ChartSlot | null)[] = [...slots, ...Array(Math.max(0, SLOTS - slots.length)).fill(null)];

  // 손가락으로 끌기: 한 칸 너비의 절반을 넘길 때마다 한 달씩 이동. 세로로 먼저 움직이면 화면 스크롤에 맡긴다
  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false, locked: null };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.locked && Math.hypot(dx, dy) > 8) {
      d.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (d.locked === 'x') (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    if (d.locked !== 'x') return;
    const step = (wrapRef.current?.clientWidth ?? 300) / SLOTS / 2;
    if (Math.abs(dx) >= step) {
      onShift(dx > 0 ? -1 : 1);
      d.x = e.clientX;
      d.moved = true;
    }
  };
  const onPointerUp = () => {
    // 끌기 직후의 click은 막대 선택으로 처리하지 않는다
    if (drag.current?.moved) setTimeout(() => (drag.current = null), 0);
    else drag.current = null;
  };

  return (
    <div
      ref={wrapRef}
      className="select-none"
      style={{ touchAction: 'pan-y' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="relative h-[140px]">
        {average !== null && (
          <div
            className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-gray-400 transition-[bottom] duration-300"
            style={{ bottom: pct(average) }}
          >
            <span className="absolute -top-[18px] right-0 rounded bg-white/90 px-1 text-[11px] text-gray-500">
              이 기간 평균 {formatDiffShort(average)}
            </span>
          </div>
        )}
        <div className="flex h-full items-end gap-1">
          {padded.map((s, i) => {
            if (!s) return <div key={`pad-${i}`} className="flex-1" />;
            const on = s.key === selectedKey;
            const newYear = s.month === 1 && i > 0;
            return (
              <button
                key={s.key}
                type="button"
                aria-label={`${s.year}년 ${s.month}월`}
                aria-pressed={on}
                onClick={() => !drag.current?.moved && onSelect(s.key)}
                className="relative flex h-full flex-1 items-end justify-center border-0 bg-transparent p-0 outline-none [-webkit-tap-highlight-color:transparent]"
              >
                {newYear && (
                  <span className="absolute -left-[3px] bottom-0 top-0 border-l border-gray-300">
                    <span className="absolute left-1 top-0 text-[11px] text-gray-400">{s.year}</span>
                  </span>
                )}
                <Bar slot={s} on={on} color={color} mode={mode} pct={pct} />
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-1.5 flex gap-1">
        {padded.map((s, i) => (
          <div key={s?.key ?? `lp-${i}`} className="flex-1 text-center text-[11px] leading-tight">
            {s && (
              <>
                <div className={s.key === selectedKey ? 'font-semibold text-gray-900' : 'text-gray-500'}>{s.month}월</div>
                <div className="text-gray-400">
                  {s.state === 'none' ? '캡처 없음' : s.state === 'part' ? s.missingLabel : s.state === 'live' ? '진행 중' : ' '}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function Bar({
  slot,
  on,
  color,
  mode,
  pct,
}: {
  slot: ChartSlot;
  on: boolean;
  color: string;
  mode: 'total' | 'category';
  pct: (v: number) => string;
}) {
  if (slot.state === 'none') {
    return <span className="block h-2.5 w-[64%] rounded border border-dashed border-gray-300" />;
  }
  const fill =
    slot.state === 'live'
      ? { background: `repeating-linear-gradient(135deg, ${color} 0 5px, transparent 5px 8px)`, boxShadow: `inset 0 0 0 1.5px ${color}` }
      : { background: color };
  // 한 사람만 올린 달: 바깥 막대에 점선 테두리
  const part = slot.state === 'part' ? { outline: `1.5px dashed ${color}`, outlineOffset: 1 } : {};
  return (
    <span
      className="relative block h-full w-[64%] transition-opacity duration-200"
      style={{ opacity: on ? 1 : 0.45 }}
    >
      {mode === 'total' && (
        <span
          className="absolute inset-x-0 bottom-0 rounded-t-[5px] rounded-b-[2px] bg-gray-300 transition-[height] duration-300"
          style={{ height: pct(slot.income), ...part }}
        />
      )}
      <span
        className="absolute inset-x-0 bottom-0 rounded-t-[4px] rounded-b-[2px] transition-[height] duration-300"
        style={{ height: pct(slot.value), ...fill, ...(mode === 'category' ? part : {}) }}
      />
    </span>
  );
}
