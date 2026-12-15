import { apiFetch } from '@/lib/api';
import { goToLogin } from '@/lib/platform';
import { clearOfflineCache, readOfflineCache, writeOfflineCache } from '@/lib/offline-cache';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { addMonths, subMonths } from 'date-fns';
import { useEffect } from 'react';

interface DayData {
  income: number;
  expense: number;
}

export interface FinancialRecordsResponse {
  combinedData: {
    summary: {
      totalIncome: number;
      totalExpense: number;
      netIncome: number;
    };
    dailyTransactions: Record<string, DayData>;
    categoryAnalysis: Record<string, { amount: number; percentage: number }>;
  };
  individuals: Record<string, {
    userName?: string;
    avatarUrl?: string;
    data: {
      dailyTransactions: Record<string, DayData>;
    };
  }>;
  year: number;
  month: number;
}

async function fetchFinancialData(year: number, month: number): Promise<FinancialRecordsResponse | null> {
  // 캐시 방지를 위해 timestamp 추가
  const timestamp = Date.now();
  const response = await apiFetch(`/api/financial-records?year=${year}&month=${month}&_t=${timestamp}`, {
    cache: 'no-store',
    headers: {
      'Cache-Control': 'no-cache, no-store, must-revalidate',
      'Pragma': 'no-cache',
    },
  });
  
  if (response.status === 401) {
    clearOfflineCache();
    goToLogin();
    throw new Error('Unauthorized');
  }
  
  if (!response.ok) {
    return null;
  }

  const data: FinancialRecordsResponse = await response.json();
  writeOfflineCache(cacheKey(year, month), data);
  return data;
}

const cacheKey = (year: number, month: number) => `financial-records:${year}-${month}`;

export function useFinancialData(date: Date) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const queryClient = useQueryClient();

  // 앱을 다시 열었을 때 기기에 남겨 둔 지난 응답을 먼저 보여 준다 (서버 응답이 오면 교체).
  // 서버 렌더와 첫 화면을 맞추려고 마운트 뒤 effect에서 채운다. updatedAt을 0으로 줘서 늘 오래된 값으로 보고 다시 받게 한다.
  useEffect(() => {
    const key = ['financial-records', year, month];
    if (queryClient.getQueryData(key) !== undefined) return;
    const cached = readOfflineCache<FinancialRecordsResponse>(cacheKey(year, month));
    if (cached) queryClient.setQueryData(key, cached.data, { updatedAt: 0 });
  }, [queryClient, year, month]);

  const query = useQuery({
    queryKey: ['financial-records', year, month],
    queryFn: () => fetchFinancialData(year, month),
    staleTime: 5 * 60 * 1000, // 5분
    gcTime: 10 * 60 * 1000, // 10분
  });

  // Prefetch 이전 달과 다음 달
  useEffect(() => {
    if (query.data) {
      // 이전 달 prefetch
      const prevMonth = subMonths(date, 1);
      const prevYear = prevMonth.getFullYear();
      const prevMonthNum = prevMonth.getMonth() + 1;
      
      queryClient.prefetchQuery({
        queryKey: ['financial-records', prevYear, prevMonthNum],
        queryFn: () => fetchFinancialData(prevYear, prevMonthNum),
        staleTime: 5 * 60 * 1000,
      });

      // 다음 달 prefetch
      const nextMonth = addMonths(date, 1);
      const nextYear = nextMonth.getFullYear();
      const nextMonthNum = nextMonth.getMonth() + 1;
      
      queryClient.prefetchQuery({
        queryKey: ['financial-records', nextYear, nextMonthNum],
        queryFn: () => fetchFinancialData(nextYear, nextMonthNum),
        staleTime: 5 * 60 * 1000,
      });
    }
  }, [query.data, date, queryClient]);

  return query;
}
