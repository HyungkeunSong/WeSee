'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Loader2, PieChart, X } from 'lucide-react';
import { ProfileFilter, type FilterPerson } from '@/components/analysis/profile-filter';
import { TrendChart, SLOTS, type ChartSlot } from '@/components/analysis/trend-chart';
import { CategoryTrendList } from '@/components/analysis/category-trend-list';
import { useCoupleStatus } from '@/hooks/useCoupleStatus';
import { useProfile } from '@/hooks/useProfile';
import { useTrendPages } from '@/hooks/useTrend';
import { useCountUp } from '@/hooks/useCountUp';
import {
  averageOfComplete,
  compareCategories,
  compareLabel,
  formatDiffShort,
  monthCategories,
  monthState,
  monthTotals,
  parseMonthKey,
  prevCompleteIndex,
} from '@/lib/financial/trend';

/**
 * 소비분석 > 월별로 보기
 * 주소: /analysis/trend?who=both|사용자id&month=2026-11&cat=식비 (뒤로 가기로 돌아와도 상태 유지)
 */

function Won({ value, className = '' }: { value: number; className?: string }) {
  const v = useCountUp(value);
  return <span className={className}>{new Intl.NumberFormat('ko-KR').format(v)}원</span>;
}

function readParams() {
  if (typeof window === 'undefined') return { who: null, month: null, cat: null };
  const q = new URLSearchParams(window.location.search);
  return { who: q.get('who'), month: parseMonthKey(q.get('month') ?? '') ? q.get('month') : null, cat: q.get('cat') };
}

export default function MonthlyTrendPage() {
  const router = useRouter();
  const { data: couple, isLoading: coupleLoading } = useCoupleStatus();
  const { data: profile } = useProfile();
  const trend = useTrendPages();
  const { months, currentKey } = trend;

  const [initial] = useState(readParams);
  const [who, setWho] = useState<string>(() => initial.who ?? 'both');
  const [cat, setCat] = useState<string | null>(() => initial.cat);
  // 사용자가 고르기 전엔 null → 아래에서 주소의 달(없으면 이번 달)로 계산
  const [pickedSel, setSelKey] = useState<string | null>(null);
  const [pickedEnd, setEndKey] = useState<string | null>(null); // 그래프 오른쪽 끝 달

  const people: FilterPerson[] = useMemo(
    () =>
      couple?.connected && couple.partner && profile
        ? [
            { id: profile.id, name: profile.name || '나', avatarUrl: profile.avatar_url },
            { id: couple.partner.id, name: couple.partner.name || '배우자', avatarUrl: couple.partner.avatarUrl },
          ]
        : [],
    [couple, profile],
  );
  const ids = useMemo(() => people.map((p) => p.id), [people]);
  const effectiveWho = who === 'both' || ids.includes(who) ? who : 'both';
  const person = people.find((p) => p.id === effectiveWho) ?? null;
  const color = person ? '#A855F7' : '#3182F6';
  const nameOf = (id: string) => people.find((p) => p.id === id)?.name ?? '';

  // 처음엔 주소의 달(없으면 이번 달)을 고르고, 그 달이 보이게 그래프 끝을 맞춘다
  const lastKey = months[months.length - 1]?.key ?? null;
  const defaultSel = initial.month && months.some((m) => m.key === initial.month) ? initial.month : lastKey;
  const selKey = pickedSel ?? defaultSel;
  const defaultEnd = (() => {
    if (!defaultSel) return lastKey;
    const wi = months.findIndex((m) => m.key === defaultSel);
    // 고른 달이 오른쪽 끝에서 6칸 안이면 끝을 이번 달로, 아니면 고른 달을 오른쪽 끝으로
    return months.length - 1 - wi < SLOTS ? lastKey : defaultSel;
  })();
  const endKey = pickedEnd ?? defaultEnd;

  // 상태를 주소에 남겨 '자세히 보기' 뒤 돌아왔을 때 그대로 열리게
  useEffect(() => {
    if (!selKey) return;
    const q = new URLSearchParams({ who: effectiveWho, month: selKey });
    if (cat) q.set('cat', cat);
    window.history.replaceState(window.history.state, '', `/analysis/trend?${q.toString()}`);
  }, [effectiveWho, selKey, cat]);

  const states = useMemo(() => months.map((m) => monthState(m, effectiveWho, ids, currentKey)), [months, effectiveWho, ids, currentKey]);

  const endIdx = endKey ? months.findIndex((m) => m.key === endKey) : months.length - 1;
  const startIdx = Math.max(0, endIdx - SLOTS + 1);
  const selIdx = selKey ? months.findIndex((m) => m.key === selKey) : -1;

  // 왼쪽 끝 근처까지 밀면 이전 12개월을 이어 받는다
  useEffect(() => {
    if (startIdx <= 1 && trend.hasOlder) void trend.loadOlder();
  }, [startIdx, trend]);

  const shift = (delta: -1 | 1) => {
    const minEnd = Math.min(months.length - 1, SLOTS - 1);
    const next = Math.max(minEnd, Math.min(months.length - 1, endIdx + delta));
    if (next === endIdx) return;
    const ns = Math.max(0, next - SLOTS + 1);
    setEndKey(months[next].key);
    // 고른 달이 화면 밖으로 나가면 화면 안 가장 가까운 달로
    if (selIdx > next) setSelKey(months[next].key);
    else if (selIdx < ns) setSelKey(months[ns].key);
  };

  const missingLabel = (i: number) => {
    const m = months[i];
    const absent = ids.filter((id) => !m.byUser[id]);
    return absent.length === 1 ? `${nameOf(absent[0])} 없음` : undefined;
  };

  const valueOf = (i: number) =>
    cat ? monthCategories(months[i], effectiveWho, ids)[cat] ?? 0 : monthTotals(months[i], effectiveWho, ids).expense;

  const slots: ChartSlot[] = months.slice(startIdx, endIdx + 1).map((m, k) => {
    const i = startIdx + k;
    return {
      key: m.key,
      year: m.year,
      month: m.month,
      state: states[i],
      income: cat ? 0 : monthTotals(m, effectiveWho, ids).income,
      value: valueOf(i),
      missingLabel: states[i] === 'part' ? missingLabel(i) : undefined,
    };
  });
  const average = averageOfComplete(
    slots.map((s) => (s.state === 'ok' ? s.value : null)),
    slots.map((s) => s.state),
  );

  // ── 로딩·예외 화면 ──────────────────────────────
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push('/analysis');
  };
  const Header = (
    <div className="flex-none border-b border-gray-100 bg-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="mx-auto flex h-14 max-w-[490px] items-center gap-1 px-2">
        <button type="button" onClick={goBack} aria-label="뒤로" className="flex h-10 w-10 items-center justify-center rounded-full border-0 bg-transparent text-gray-900 outline-none active:bg-gray-100">
          <ChevronLeft size={26} />
        </button>
        <h1 className="text-lg font-bold text-gray-900">월별로 보기</h1>
      </div>
    </div>
  );
  // 컴포넌트가 아닌 함수로 둔다 (렌더마다 새 컴포넌트가 되면 스크롤·숫자 애니메이션이 초기화됨)
  const shell = (children: React.ReactNode) => (
    <div className="absolute inset-0 flex flex-col overflow-hidden bg-white">
      {Header}
      <div className="relative flex-1 overflow-y-auto overscroll-contain bg-gray-50">
        <div className="mx-auto w-full max-w-lg space-y-3 p-4">{children}</div>
      </div>
    </div>
  );
  const notice = (title: string, sub?: string) => (
    <div className="rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-sm">
      <p className="font-semibold text-gray-900">{title}</p>
      {sub && <p className="mt-1 text-sm text-gray-500">{sub}</p>}
    </div>
  );

  if (trend.status === 'loading' || coupleLoading || (couple?.connected && !profile) || (months.length > 0 && !selKey)) {
    return shell(
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-gray-300" />
      </div>,
    );
  }
  if (trend.status === 'error') {
    return shell(notice('월별 데이터를 불러오지 못했어요', '잠시 뒤 다시 열어 주세요.'));
  }
  if (!couple?.connected || people.length < 2) {
    return shell(notice('배우자와 연결하면 볼 수 있어요', '둘의 소비를 달마다 모아 보여 줘요.'));
  }
  if (months.length === 0 || selIdx < 0) {
    return shell(notice('아직 올린 캡처가 없어요', '토스 캡처를 올리면 달마다 수입·지출이 쌓여요.'));
  }

  // ── 고른 달 ──────────────────────────────────────
  const sel = months[selIdx];
  const st = states[selIdx];
  const totals = monthTotals(sel, effectiveWho, ids);
  const today = new Date().getDate();
  const nm = person ? `${person.name}님 ` : '';

  let line = '';
  if (st === 'none') line = '이 달은 캡처를 올리지 않았어요';
  else if (st === 'part') line = `${missingLabel(selIdx)?.replace(' 없음', '')}님이 캡처를 안 올려서 한 사람 몫만 보여요`;
  else if (cat) {
    const v = valueOf(selIdx);
    line = totals.expense > 0 ? `지출의 ${Math.round((v / totals.expense) * 100)}%` : '';
  } else {
    const spent = totals.income > 0 ? `수입의 ${Math.round((totals.expense / totals.income) * 100)}%를 썼어요` : '';
    if (st === 'live') line = [`${today}일까지`, spent || '기록이에요'].join(' · ');
    else {
      line = spent;
      const p = prevCompleteIndex(states, selIdx);
      if (p >= 0) {
        const d = totals.net - monthTotals(months[p], effectiveWho, ids).net;
        const cmp = Math.abs(d) < 10000 ? `${months[p].month}월과 비슷하게 남겼어요` : `${months[p].month}월보다 ${formatDiffShort(d)} ${d > 0 ? '더' : '덜'} 남겼어요`;
        line = line ? `${line} · ${cmp}` : cmp;
      }
    }
  }

  const comparison = compareCategories(months, states, selIdx, effectiveWho, ids);
  const sparkSel = selIdx - startIdx;
  const spark = (name: string) => {
    const vals: (number | null)[] = months
      .slice(startIdx, endIdx + 1)
      .map((m, k) => (states[startIdx + k] === 'none' ? null : monthCategories(m, effectiveWho, ids)[name] ?? 0));
    return [...vals, ...Array(Math.max(0, SLOTS - vals.length)).fill(null)];
  };
  let headerNote = compareLabel(months, comparison.baseIndices);
  if (!headerNote) {
    if (st === 'live') headerNote = '달이 끝나면 비교해 드려요';
    else if (st === 'ok') headerNote = '다음 달부터 비교해 드려요';
  }
  const atLatest = endIdx === months.length - 1;

  return shell(
    <>
      <ProfileFilter people={people} value={effectiveWho} onChange={setWho} />

      <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-base font-bold text-gray-900">
            {nm}
            {sel.year}년 {sel.month}월
          </span>
          {!atLatest && (
            <button
              type="button"
              onClick={() => {
                setEndKey(months[months.length - 1].key);
                setSelKey(months[months.length - 1].key);
              }}
              className="border-0 bg-transparent p-0 text-sm font-semibold text-[#3182F6] outline-none"
            >
              이번 달 ›
            </button>
          )}
        </div>

        {cat ? (
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-gray-500">{cat}</p>
              {st === 'none' ? <p className="text-2xl font-bold text-gray-300">—</p> : <Won value={valueOf(selIdx)} className="text-2xl font-bold text-gray-900" />}
            </div>
            <button
              type="button"
              onClick={() => setCat(null)}
              className="flex items-center gap-1 rounded-full border-0 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700 outline-none"
            >
              {cat}만 보는 중 <X size={13} />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <Stat label="수입" dot="#D1D5DB" value={st === 'none' ? null : totals.income} />
            <Stat label="지출" dot={color} value={st === 'none' ? null : totals.expense} />
            <Stat
              label="순수입"
              value={st === 'none' ? null : totals.net}
              valueClass={totals.net >= 0 ? 'text-[#3182F6]' : 'text-red-500'}
            />
          </div>
        )}
        <p className="mb-5 mt-1.5 min-h-[18px] text-xs text-gray-500">{line}</p>

        <TrendChart
          slots={slots}
          selectedKey={sel.key}
          color={color}
          mode={cat ? 'category' : 'total'}
          average={average}
          onSelect={setSelKey}
          onShift={shift}
        />
        {months.length > SLOTS && (
          <p className="mt-3 text-center text-[11px] text-gray-400">
            {trend.loadingOlder ? '이전 달을 불러오는 중…' : startIdx > 0 || trend.hasOlder ? '옆으로 밀면 이전 달을 볼 수 있어요' : '처음 올린 달이에요'}
          </p>
        )}
      </div>

      <CategoryTrendList
        rows={comparison.rows}
        transfers={comparison.transfers}
        spark={spark}
        sparkSelected={sparkSel}
        color={color}
        headerNote={headerNote}
        showDiff={comparison.baseIndices.length > 0 || st === 'live'}
        live={st === 'live'}
        empty={st === 'none'}
        selectedCategory={cat}
        onSelectCategory={setCat}
      />

      {st !== 'none' && (
        <button
          type="button"
          onClick={() => router.push(`/analysis?month=${sel.key}&who=${encodeURIComponent(effectiveWho)}`)}
          className="flex w-full items-center gap-4 rounded-2xl border border-gray-100 bg-white px-5 py-4 shadow-sm outline-none active:bg-gray-50 [-webkit-tap-highlight-color:transparent]"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EBF4FF] text-[#3182F6]">
            <PieChart size={20} />
          </span>
          <span className="flex-1 text-left">
            <span className="block font-semibold text-gray-900">{sel.month}월 소비 자세히 보기</span>
            {st === 'live' && <span className="block text-xs text-gray-500">{today}일까지 기록</span>}
          </span>
          <ChevronRight size={20} className="text-gray-400" />
        </button>
      )}
    </>,
  );
}

function Stat({ label, value, dot, valueClass = 'text-gray-900' }: { label: string; value: number | null; dot?: string; valueClass?: string }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-xs text-gray-500">
        {dot && <span className="inline-block h-2 w-2 rounded-sm" style={{ background: dot }} />}
        {label}
      </p>
      {value === null ? (
        <p className="text-[15px] font-bold text-gray-300">—</p>
      ) : (
        <Won value={value} className={`block truncate text-[15px] font-bold ${valueClass}`} />
      )}
    </div>
  );
}
