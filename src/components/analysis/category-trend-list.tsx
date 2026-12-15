'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { formatDiffShort, type CategoryChange } from '@/lib/financial/trend';

/**
 * 월별로 보기의 '카테고리별 추이'.
 * 고른 달의 카테고리를 금액순으로, 줄마다 보이는 기간의 작은 막대와 이전 달 평균 대비 증감.
 * 줄을 누르면 위 큰 그래프가 그 카테고리만 보여 준다.
 */

const TOP = 5;

export function CategoryTrendList({
  rows,
  transfers,
  spark,
  sparkSelected,
  color,
  headerNote,
  showDiff,
  live,
  empty,
  selectedCategory,
  onSelectCategory,
}: {
  rows: CategoryChange[];
  transfers: CategoryChange[];
  /** 카테고리 → 그래프에 보이는 칸별 금액 (미업로드·빈 칸은 null) */
  spark: (name: string) => (number | null)[];
  sparkSelected: number; // 고른 달의 칸 위치
  color: string;
  headerNote: string | null;
  showDiff: boolean;
  live: boolean;
  empty: boolean;
  selectedCategory: string | null;
  onSelectCategory: (name: string | null) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showTransfers, setShowTransfers] = useState(false);
  const visible = expanded ? rows : rows.slice(0, TOP);
  const transferTotal = transfers.reduce((s, r) => s + r.amount, 0);

  const row = (r: CategoryChange, small = false) => {
    const on = selectedCategory === r.name;
    const values = spark(r.name);
    const max = Math.max(1, ...values.map((v) => v ?? 0));
    return (
      <button
        key={r.name}
        type="button"
        onClick={() => onSelectCategory(on ? null : r.name)}
        aria-pressed={on}
        className={`flex w-full items-center gap-2.5 border-0 px-4 text-left outline-none transition-colors [-webkit-tap-highlight-color:transparent] active:bg-gray-100 ${
          small ? 'py-3' : 'py-3.5'
        } ${on ? 'bg-purple-50' : 'bg-transparent'}`}
      >
        <span className={`w-[76px] shrink-0 truncate ${small ? 'text-sm text-gray-600' : 'text-[15px] font-medium text-gray-900'}`}>{r.name}</span>
        <span className="flex h-[18px] shrink-0 items-end gap-[2px]" aria-hidden="true">
          {values.map((v, i) => (
            <span
              key={i}
              className="w-[5px] rounded-[1px]"
              style={{
                height: v === null || v === 0 ? 2 : Math.max(2, (v / max) * 18),
                background: i === sparkSelected ? color : '#D1D5DB',
              }}
            />
          ))}
        </span>
        <span className={`min-w-0 flex-1 whitespace-nowrap text-right font-semibold ${small ? 'text-sm text-gray-700' : 'text-[15px] text-gray-900'}`}>
          {new Intl.NumberFormat('ko-KR').format(r.amount)}원
        </span>
        {showDiff && <Diff diff={r.diff} live={live} />}
      </button>
    );
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="flex items-baseline justify-between border-b border-gray-100 px-5 py-4">
        <h2 className="text-lg font-bold text-gray-900">카테고리별 추이</h2>
        {headerNote && <span className="text-xs text-gray-400">{headerNote}</span>}
      </div>

      {empty ? (
        <p className="px-5 py-8 text-center text-sm text-gray-400">이 달은 데이터가 없어요</p>
      ) : (
        <>
          <div className="divide-y divide-gray-100">{visible.map((r) => row(r))}</div>
          {rows.length > TOP && (
            <button
              type="button"
              onClick={() => setExpanded(!expanded)}
              className="w-full border-0 border-t border-gray-100 bg-transparent py-3 text-sm font-medium text-gray-500 outline-none active:bg-gray-50"
            >
              {expanded ? '접기' : `카테고리 전체 보기 (${rows.length})`}
            </button>
          )}
          {transfers.length > 0 && (
            <div className="border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowTransfers(!showTransfers)}
                className="flex w-full items-center justify-between border-0 bg-transparent px-5 py-4 outline-none"
              >
                <span className="text-sm font-medium text-gray-500">금융 이동 (소비에서 제외)</span>
                <span className="flex items-center gap-1 text-sm font-semibold text-gray-500">
                  {new Intl.NumberFormat('ko-KR').format(transferTotal)}원
                  <ChevronDown size={16} className={`transition-transform ${showTransfers ? 'rotate-180' : ''}`} />
                </span>
              </button>
              {showTransfers && <div className="divide-y divide-gray-100 bg-gray-50/60">{transfers.map((r) => row(r, true))}</div>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Diff({ diff, live }: { diff: number | null; live: boolean }) {
  let content: React.ReactNode;
  if (diff === null) content = <span className="text-gray-300">{live ? '진행 중' : '—'}</span>;
  else if (Math.abs(diff) < 10000) content = <span className="text-gray-400">비슷해요</span>;
  else
    content = (
      <span className={diff > 0 ? 'text-red-500' : 'text-blue-500'}>
        {diff > 0 ? '+' : '−'}
        {formatDiffShort(diff)}
      </span>
    );
  return <span className="w-[52px] shrink-0 whitespace-nowrap text-right text-xs font-medium">{content}</span>;
}
