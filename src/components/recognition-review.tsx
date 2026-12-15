'use client';

import { apiFetch } from '@/lib/api';
import { IS_TOSS } from '@/lib/platform';
/**
 * 업로드 후 인식 결과 확인·수정
 *
 * 토스 상단 월 합계와 읽은 일별 지출 합계가 다르거나 비교할 수 없을 때 보여준다.
 * 데이터는 이미 저장된 상태이고, 고친 값은 PUT /api/financial-records로 다시 저장.
 */

import { useMemo, useState } from 'react';
import { Check, AlertTriangle, Plus, X, Loader2 } from 'lucide-react';
import type { FinancialData } from '@/types/financial';

interface Props {
  year: number;
  month: number;
  data: FinancialData;
  onDone: () => void;
}

type DayRow = { day: number; income: number; expense: number };
type CategoryRow = { key: number; name: string; amount: number };

const won = (n: number) => new Intl.NumberFormat('ko-KR').format(n) + '원';
const digits = (v: string) => Number(v.replace(/[^0-9]/g, '')) || 0;

function AmountInput({
  value,
  onChange,
  tone,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  tone: 'income' | 'expense' | 'plain';
  label: string;
}) {
  const color = tone === 'income' ? 'text-[#3182F6]' : tone === 'expense' ? 'text-gray-900' : 'text-gray-900';
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      value={value ? new Intl.NumberFormat('ko-KR').format(value) : ''}
      placeholder="0"
      onChange={(e) => onChange(digits(e.target.value))}
      className={`w-full min-w-0 rounded-lg bg-gray-50 px-2 py-2 text-right text-sm font-medium ${color} outline-none focus:bg-white focus:ring-2 focus:ring-[#3182F6]/30`}
    />
  );
}

export default function RecognitionReview({ year, month, data, onDone }: Props) {
  const maxDay = new Date(year, month, 0).getDate();
  const check = data.check;

  const [days, setDays] = useState<DayRow[]>(() =>
    Object.entries(data.dailyTransactions)
      .map(([day, v]) => ({ day: Number(day), income: v.income, expense: v.expense }))
      .sort((a, b) => a.day - b.day)
  );
  const [categories, setCategories] = useState<CategoryRow[]>(() =>
    Object.entries(data.categoryAnalysis)
      .sort(([, a], [, b]) => b.amount - a.amount)
      .map(([name, v], i) => ({ key: i, name, amount: v.amount }))
  );
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [newDay, setNewDay] = useState('');

  const expenseSum = useMemo(() => days.reduce((s, d) => s + d.expense, 0), [days]);
  const incomeSum = useMemo(() => days.reduce((s, d) => s + d.income, 0), [days]);
  const tossTotal = check?.tossTotalShown ?? null;
  const matched = tossTotal != null && tossTotal === expenseSum;
  const freeDays = Array.from({ length: maxDay }, (_, i) => i + 1).filter((d) => !days.some((r) => r.day === d));

  const updateDay = (day: number, patch: Partial<DayRow>) => {
    setDays((rows) => rows.map((r) => (r.day === day ? { ...r, ...patch } : r)));
    setDirty(true);
  };
  const updateCategory = (key: number, patch: Partial<CategoryRow>) => {
    setCategories((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
    setDirty(true);
  };

  const save = async () => {
    if (!dirty) return onDone();
    setSaving(true);
    setError('');
    try {
      const res = await apiFetch('/api/financial-records', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          year,
          month,
          dailyTransactions: Object.fromEntries(days.map((d) => [d.day, { income: d.income, expense: d.expense }])),
          categories: Object.fromEntries(categories.filter((c) => c.name.trim()).map((c) => [c.name.trim(), c.amount])),
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.details || body.error || '저장에 실패했어요.');
      }
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : '저장에 실패했어요.');
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {IS_TOSS && (
        <p className="text-xs text-gray-500 px-1">AI가 캡처를 읽은 결과예요. 틀린 값은 고쳐서 저장해 주세요.</p>
      )}
      {/* 합계 대조 */}
      <div className={`rounded-2xl p-4 border ${matched ? 'bg-green-50 border-green-100' : 'bg-amber-50 border-amber-100'}`}>
        <div className="flex items-start gap-3">
          {matched ? (
            <Check className="mt-0.5 h-5 w-5 flex-none text-green-600" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 flex-none text-amber-500" />
          )}
          <div className="text-sm">
            {matched ? (
              <p className="font-medium text-green-700">토스 합계 {won(tossTotal!)}과 일치해요</p>
            ) : tossTotal != null ? (
              <>
                <p className="font-medium text-gray-900">토스 합계와 {won(Math.abs(tossTotal - expenseSum))} 차이 나요</p>
                <p className="mt-1 text-gray-600">
                  토스 {won(tossTotal)} · 읽은 지출 {won(expenseSum)}. 캡처와 비교해 틀린 칸을 고쳐주세요.
                </p>
              </>
            ) : (
              <>
                <p className="font-medium text-gray-900">토스 월 합계를 못 읽어 자동 확인을 못 했어요</p>
                <p className="mt-1 text-gray-600">읽은 지출 {won(expenseSum)} · 수입 {won(incomeSum)}. 한번 확인해 주세요.</p>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 날짜별 */}
      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-gray-900">날짜별 수입·지출</h3>
          <span className="text-xs text-gray-400">수입 / 지출</span>
        </div>
        <div className="divide-y divide-gray-50">
          {days.map((d) => (
            <div key={d.day} className="grid grid-cols-[2.5rem_1fr_1fr_1.75rem] items-center gap-2 px-4 py-2">
              <span className="text-sm text-gray-600">{d.day}일</span>
              <AmountInput label={`${d.day}일 수입`} tone="income" value={d.income} onChange={(v) => updateDay(d.day, { income: v })} />
              <AmountInput label={`${d.day}일 지출`} tone="expense" value={d.expense} onChange={(v) => updateDay(d.day, { expense: v })} />
              <button
                aria-label={`${d.day}일 삭제`}
                onClick={() => {
                  setDays((rows) => rows.filter((r) => r.day !== d.day));
                  setDirty(true);
                }}
                className="flex h-7 w-7 items-center justify-center text-gray-300 active:text-gray-500"
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
        {freeDays.length > 0 && (
          <div className="flex items-center gap-2 border-t border-gray-100 px-4 py-3">
            <select
              aria-label="추가할 날짜"
              value={newDay}
              onChange={(e) => setNewDay(e.target.value)}
              className="rounded-lg bg-gray-50 px-2 py-2 text-sm text-gray-700"
            >
              <option value="">날짜 선택</option>
              {freeDays.map((d) => (
                <option key={d} value={d}>
                  {d}일
                </option>
              ))}
            </select>
            <button
              disabled={!newDay}
              onClick={() => {
                setDays((rows) => [...rows, { day: Number(newDay), income: 0, expense: 0 }].sort((a, b) => a.day - b.day));
                setNewDay('');
                setDirty(true);
              }}
              className="flex items-center gap-1 text-sm font-medium text-[#3182F6] disabled:text-gray-300"
            >
              <Plus size={16} /> 날짜 추가
            </button>
          </div>
        )}
      </div>

      {/* 카테고리 */}
      <div className="rounded-2xl border border-gray-100 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-4 py-3">
          <h3 className="text-sm font-semibold text-gray-900">카테고리별 소비</h3>
        </div>
        <div className="divide-y divide-gray-50">
          {categories.map((c) => (
            <div key={c.key} className="grid grid-cols-[1fr_8rem_1.75rem] items-center gap-2 px-4 py-2">
              <input
                aria-label="카테고리 이름"
                value={c.name}
                onChange={(e) => updateCategory(c.key, { name: e.target.value })}
                className="min-w-0 rounded-lg bg-gray-50 px-2 py-2 text-sm text-gray-900 outline-none focus:bg-white focus:ring-2 focus:ring-[#3182F6]/30"
              />
              <AmountInput label={`${c.name} 금액`} tone="plain" value={c.amount} onChange={(v) => updateCategory(c.key, { amount: v })} />
              <button
                aria-label={`${c.name} 삭제`}
                onClick={() => {
                  setCategories((rows) => rows.filter((r) => r.key !== c.key));
                  setDirty(true);
                }}
                className="flex h-7 w-7 items-center justify-center text-gray-300 active:text-gray-500"
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
        <div className="border-t border-gray-100 px-4 py-3">
          <button
            onClick={() => {
              setCategories((rows) => [...rows, { key: Date.now(), name: '', amount: 0 }]);
              setDirty(true);
            }}
            className="flex items-center gap-1 text-sm font-medium text-[#3182F6]"
          >
            <Plus size={16} /> 카테고리 추가
          </button>
        </div>
      </div>

      {error && <p className="text-center text-sm text-red-600">{error}</p>}

      <button
        onClick={save}
        disabled={saving}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3182F6] py-4 text-lg font-semibold text-white disabled:bg-[#93C5FD]"
      >
        {saving && <Loader2 className="h-5 w-5 animate-spin" />}
        {dirty ? '고친 내용 저장' : '이대로 저장'}
      </button>
    </div>
  );
}
