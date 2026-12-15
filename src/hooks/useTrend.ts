import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { goToLogin } from '@/lib/platform';
import { addMonths, monthKey, type TrendMonth, type TrendResponse } from '@/lib/financial/trend';

export const currentMonthKey = () => {
  const d = new Date();
  return monthKey(d.getFullYear(), d.getMonth() + 1);
};

async function fetchTrend(to: string, months: number): Promise<TrendResponse> {
  const res = await apiFetch(`/api/financial-records/trend?to=${to}&months=${months}`);
  if (res.status === 401) {
    goToLogin();
    throw new Error('로그인이 필요해요.');
  }
  if (res.status === 403) return { firstMonth: null, months: [] }; // 커플 연결 전
  if (!res.ok) throw new Error('월별 데이터를 불러오지 못했어요.');
  return res.json();
}

/** 소비분석의 '월별로 보기' 카드 미니 막대용: 최근 6개월 */
export function useRecentTrend(enabled: boolean) {
  const to = currentMonthKey();
  return useQuery({
    queryKey: ['trend', to, 6],
    queryFn: () => fetchTrend(to, 6),
    enabled,
    staleTime: 60_000,
  });
}

const PAGE = 12;

/**
 * 월별로 보기 화면용: 최근 12개월부터 받고, loadOlder()로 12개월씩 이어 받는다.
 * months는 오래된 달 → 이번 달 순서. 처음 올린 달보다 이전은 없다.
 */
export function useTrendPages() {
  const to = currentMonthKey();
  const [months, setMonths] = useState<TrendMonth[]>([]);
  const [firstMonth, setFirstMonth] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadingOlder, setLoadingOlder] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchTrend(to, PAGE)
      .then((r) => {
        if (!alive) return;
        setMonths(r.months);
        setFirstMonth(r.firstMonth);
        setStatus('ready');
      })
      .catch(() => alive && setStatus('error'));
    return () => {
      alive = false;
    };
  }, [to]);

  const oldest = months[0]?.key ?? null;
  const hasOlder = !!(oldest && firstMonth && oldest > firstMonth);

  const loadOlder = useCallback(async () => {
    if (!hasOlder || loadingOlder || !oldest) return;
    setLoadingOlder(true);
    try {
      const r = await fetchTrend(addMonths(oldest, -1), PAGE);
      setMonths((prev) => {
        const have = new Set(prev.map((m) => m.key));
        return [...r.months.filter((m) => !have.has(m.key)), ...prev];
      });
    } catch {
      // 다음에 다시 밀면 또 시도
    } finally {
      setLoadingOlder(false);
    }
  }, [hasOlder, loadingOlder, oldest]);

  return useMemo(
    () => ({ months, firstMonth, status, hasOlder, loadingOlder, loadOlder, currentKey: to }),
    [months, firstMonth, status, hasOlder, loadingOlder, loadOlder, to],
  );
}
