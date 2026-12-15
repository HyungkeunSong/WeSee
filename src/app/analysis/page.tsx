'use client';

import { apiFetch } from '@/lib/api';
import { goToLogin } from '@/lib/platform';
import { useState, useEffect, useRef } from 'react';
import { format, subMonths } from 'date-fns';
import { ko } from 'date-fns/locale';
import { TrendingUp, TrendingDown, ChevronDown, ChevronRight, Loader2, X, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { isTransferCategory } from '@/lib/financial/categories';
import { ProfileFilter, type FilterPerson } from '@/components/analysis/profile-filter';
import { useCoupleStatus } from '@/hooks/useCoupleStatus';
import { useProfile } from '@/hooks/useProfile';
import { useCountUp } from '@/hooks/useCountUp';
import { useRecentTrend } from '@/hooks/useTrend';
import { monthKey, monthTotals, parseMonthKey } from '@/lib/financial/trend';

interface CategoryData {
  amount: number;
  percentage: number;
}

interface MonthView {
  summary: {
    totalIncome: number;
    totalExpense: number;
    netIncome: number;
  };
  categoryAnalysis: Record<string, CategoryData>;
}

interface FinancialRecordsResponse {
  combinedData: MonthView;
  /** 그 달에 캡처를 올린 사람만 들어 있다 */
  individuals?: Record<string, { userName?: string; avatarUrl?: string; data: MonthView }>;
  year: number;
  month: number;
}

/** 금액 + 바뀔 때 굴러가는 숫자 */
function CountUpWon({ value }: { value: number }) {
  const v = useCountUp(value);
  return <>{new Intl.NumberFormat('ko-KR').format(v)}원</>;
}

/** '월별로 보기' 카드 왼쪽의 장식용 작은 막대 (최근 6개월 지출) */
function MiniBars({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(...values, 1);
  const six = [...Array(Math.max(0, 6 - values.length)).fill(null), ...values].slice(-6);
  return (
    <span className="flex items-end gap-[3px] h-5" aria-hidden="true">
      {six.map((v, i) => (
        <span
          key={i}
          className="w-[5px] rounded-sm"
          style={{ height: v === null ? 3 : Math.max(3, (v / max) * 20), background: i === 5 ? color : v === null ? '#F3F4F6' : '#D1D5DB' }}
        />
      ))}
    </span>
  );
}

/** 주소의 ?month=2026-11&who=… (월별로 보기 '자세히 보기'에서 넘어올 때) */
function readAnalysisParams(): { month: Date | null; who: string | null } {
  if (typeof window === 'undefined') return { month: null, who: null };
  const q = new URLSearchParams(window.location.search);
  const p = parseMonthKey(q.get('month') ?? '');
  return { month: p ? new Date(p.year, p.month - 1, 1) : null, who: q.get('who') };
}

// 개별 값 로딩을 위한 작은 스피너 컴포넌트
const InlineLoader = () => (
  <Loader2 className="w-5 h-5 text-gray-300 animate-spin" />
);

export default function AnalysisPage() {
  const today = new Date();
  const router = useRouter();
  
  const [currentDate, setCurrentDate] = useState<Date>(today);
  const [financialData, setFinancialData] = useState<FinancialRecordsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [availableMonths, setAvailableMonths] = useState<Set<string>>(new Set());
  const [showBanner, setShowBanner] = useState(true);
  const monthPickerRef = useRef<HTMLDivElement>(null);
  const [who, setWho] = useState<string>('both');

  const { data: couple } = useCoupleStatus();
  const { data: profile } = useProfile();
  // 사진 줄: 커플이 연결돼 있을 때만. 나 → 배우자 순서
  const people: FilterPerson[] =
    couple?.connected && couple.partner && profile
      ? [
          { id: profile.id, name: profile.name || '나', avatarUrl: profile.avatar_url },
          { id: couple.partner.id, name: couple.partner.name || '배우자', avatarUrl: couple.partner.avatarUrl },
        ].map((p) => ({ ...p, missing: !!financialData && !isLoading && !financialData.individuals?.[p.id] }))
      : [];
  // 주소로 넘어온 사람이 이 커플이 아니면 둘이서로
  const effectiveWho = who === 'both' || people.some((p) => p.id === who) ? who : 'both';
  const selectedPerson = people.find((p) => p.id === effectiveWho) ?? null;
  // 고른 사람 기준 데이터. 그 사람이 이 달을 안 올렸으면 null
  const view: MonthView | null = !financialData
    ? null
    : effectiveWho === 'both'
      ? financialData.combinedData
      : financialData.individuals?.[effectiveWho]?.data ?? null;
  const personMissing = !!selectedPerson && !!financialData && !isLoading && !view;
  const namePrefix = selectedPerson ? `${selectedPerson.name}님 ` : '';
  const barColor = selectedPerson ? '#A855F7' : '#3182F6';

  const { data: recent } = useRecentTrend(availableMonths.size >= 2 && people.length === 2);
  
  // 데이터 없는 상태 확인
  const hasNoData = !financialData && !isLoading;

  // 재무 데이터 로드
  const loadFinancialData = async (date: Date) => {
    try {
      setIsLoading(true);
      const year = date.getFullYear();
      const month = date.getMonth() + 1;

      const response = await apiFetch(`/api/financial-records?year=${year}&month=${month}`);
      
      if (response.status === 401) {
        goToLogin();
        return;
      }
      
      if (response.ok) {
        const data = await response.json();
        setFinancialData(data);
      } else {
        setFinancialData(null);
      }
    } catch (error) {
      console.error('재무 데이터 로드 오류:', error);
      setFinancialData(null);
    } finally {
      setIsLoading(false);
    }
  };

  // 데이터가 있는 월 목록 로드
  const loadAvailableMonths = async () => {
    try {
      const response = await apiFetch('/api/financial-records/available-months');
      
      if (response.status === 401) {
        goToLogin();
        return;
      }
      
      if (response.ok) {
        const data = await response.json();
        setAvailableMonths(new Set(data.availableMonths));
      }
    } catch (error) {
      console.error('데이터가 있는 월 목록 로드 오류:', error);
    }
  };

  // 초기 로드
  useEffect(() => {
    loadAvailableMonths();
    
    const fromUrl = readAnalysisParams();
    // 한 번 읽고 주소에서 지운다 (새로고침 때 다른 달로 바꾼 뒤에도 이 달로 돌아가지 않게)
    if (fromUrl.month || fromUrl.who) window.history.replaceState(window.history.state, '', window.location.pathname);
    if (fromUrl.who) setWho(fromUrl.who);
    if (fromUrl.month) {
      setCurrentDate(fromUrl.month);
      localStorage.setItem('currentMonth', `${fromUrl.month.getFullYear()}-${fromUrl.month.getMonth() + 1}`);
      loadFinancialData(fromUrl.month);
      return;
    }

    const savedMonth = localStorage.getItem('currentMonth');
    if (savedMonth) {
      const [year, month] = savedMonth.split('-').map(Number);
      const savedDate = new Date(year, month - 1, 1);
      setCurrentDate(savedDate);
      loadFinancialData(savedDate);
    } else {
      loadFinancialData(today);
    }
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (monthPickerRef.current && !monthPickerRef.current.contains(event.target as Node)) {
        setShowMonthPicker(false);
      }
    };
    if (showMonthPicker) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showMonthPicker]);

  const monthsList = Array.from({ length: 24 }, (_, i) => subMonths(today, i));

  const handleMonthChange = (month: Date) => {
    const monthKey = format(month, 'yyyy-MM');
    
    // 데이터가 없는 월은 선택 불가
    if (!availableMonths.has(monthKey)) {
      return;
    }
    
    setCurrentDate(month);
    setShowMonthPicker(false);
    const year = month.getFullYear();
    const monthNumber = month.getMonth() + 1;
    localStorage.setItem('currentMonth', `${year}-${monthNumber}`);
    loadFinancialData(month);
  };
  
  const hasData = (month: Date) => {
    const monthKey = format(month, 'yyyy-MM');
    return availableMonths.has(monthKey);
  };

  // 소비와 금융 이동(이체·카드대금 등)을 나누고, 비율은 각 묶음 안에서 다시 계산
  const getCategoryGroups = () => {
    if (!view) return { spending: [], transfers: [], spendingTotal: 0, transferTotal: 0 };
    const all = Object.entries(view.categoryAnalysis)
      .filter(([, data]) => data.amount > 0)
      .sort(([, a], [, b]) => b.amount - a.amount);
    const withShare = (rows: [string, CategoryData][]) => {
      const total = rows.reduce((s, [, d]) => s + d.amount, 0);
      return {
        total,
        rows: rows.map(([name, d]) => [name, { amount: d.amount, percentage: total ? (d.amount / total) * 100 : 0 }] as [string, CategoryData]),
      };
    };
    const spending = withShare(all.filter(([name]) => !isTransferCategory(name)));
    const transfers = withShare(all.filter(([name]) => isTransferCategory(name)));
    return { spending: spending.rows, transfers: transfers.rows, spendingTotal: spending.total, transferTotal: transfers.total };
  };

  const { spending: categoryList, transfers: transferList, spendingTotal, transferTotal } = getCategoryGroups();
  const [showTransfers, setShowTransfers] = useState(false);
  const summary = view?.summary;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('ko-KR').format(amount) + '원';
  };

  // 공통 헤더 컴포넌트
  const Header = () => (
    <div className="flex-none bg-white border-b border-gray-100 z-50" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      <div className="h-[90px] max-w-[490px] mx-auto px-4 flex flex-col justify-end pb-4">
        <h1 className="text-3xl font-bold text-gray-900">소비 분석</h1>
      </div>
    </div>
  );

  // 월별로 보기 진입 카드 (캡처를 올린 달이 2개 이상일 때). 고른 사람이 이 달을 안 올렸어도 보여 준다
  const monthlyEntry = recent && recent.months.length > 0 && availableMonths.size >= 2 && people.length === 2 && (
    <div className="p-4 pt-0">
      <button
        type="button"
        onClick={() =>
          router.push(`/analysis/trend?who=${encodeURIComponent(effectiveWho)}&month=${monthKey(currentDate.getFullYear(), currentDate.getMonth() + 1)}`)
        }
        className="w-full bg-white rounded-2xl px-5 py-4 shadow-sm border border-gray-100 flex items-center gap-4 active:bg-gray-50 [-webkit-tap-highlight-color:transparent]"
      >
        <MiniBars
          values={recent.months.map((m) => monthTotals(m, effectiveWho, people.map((p) => p.id)).expense)}
          color={barColor}
        />
        <span className="flex-1 text-left font-semibold text-gray-900">월별로 보기</span>
        <ChevronRight size={20} className="text-gray-400" />
      </button>
    </div>
  );

  return (
    <div className="absolute inset-0 bg-white flex flex-col overflow-hidden">
      <Header />

      <div className="flex-1 overflow-y-auto bg-gray-50 overscroll-contain relative">
        <div className="max-w-lg mx-auto w-full">
          
          {/* 월 선택 */}
          <div className="p-4">
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div ref={monthPickerRef} className="relative">
                <button
                  onClick={() => setShowMonthPicker(!showMonthPicker)}
                  className={`w-full flex items-center justify-between px-4 py-3 bg-white border-2 border-gray-200 hover:border-gray-300 transition-colors ${
                    showMonthPicker ? 'rounded-t-xl' : 'rounded-xl'
                  }`}
                >
                  <span className="font-semibold text-gray-900">
                    {format(currentDate, 'yyyy년 M월', { locale: ko })}
                  </span>
                  <ChevronDown className={`text-gray-500 transition-transform ${showMonthPicker ? 'rotate-180' : ''}`} size={20} />
                </button>

                {showMonthPicker && (
                  <div className="absolute left-0 right-0 top-[calc(100%-2px)] bg-white border-2 border-t border-gray-200 rounded-b-xl shadow-lg max-h-60 overflow-y-auto z-[60]">
                    {monthsList.map((month) => {
                      const isCurrentMonth = format(month, 'yyyy-MM') === format(currentDate, 'yyyy-MM');
                      const hasMonthData = hasData(month);
                      
                      return (
                        <button
                          key={month.toISOString()}
                          onClick={() => handleMonthChange(month)}
                          disabled={!hasMonthData}
                          className={`w-full px-4 py-3 text-left transition-colors ${
                            !hasMonthData
                              ? 'text-gray-300 cursor-not-allowed'
                              : isCurrentMonth
                              ? 'bg-[#EBF4FF] text-[#3182F6] font-medium'
                              : 'text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {format(month, 'yyyy년 M월', { locale: ko })}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 누구 기준으로 볼지 (커플 연결 후) */}
          {people.length === 2 && (
            <div className="px-4 pb-4 -mt-1">
              <ProfileFilter people={people} value={effectiveWho} onChange={setWho} />
            </div>
          )}

          {/* 데이터 없을 때 안내 배너 */}
          {hasNoData && showBanner && (
            <div className="px-4 pb-4">
              <div className="bg-[#EBF4FF] rounded-xl p-4 flex items-center gap-3">
                <div className="w-10 h-10 bg-[#3182F6] rounded-full flex items-center justify-center flex-shrink-0">
                  <Upload size={18} className="text-white" />
                </div>
                <p className="text-base text-gray-700 flex-1">
                  토스 화면을 올려보세요!
                </p>
                <button
                  onClick={() => router.push('/upload')}
                  className="text-base font-semibold text-[#3182F6] hover:text-[#1C6DD0] whitespace-nowrap"
                >
                  업로드
                </button>
                <button
                  onClick={() => setShowBanner(false)}
                  className="p-1 text-gray-400 hover:text-gray-600"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
          )}

          {personMissing && selectedPerson && (
            <div className="px-4 pb-4">
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 text-center">
                <p className="text-base font-semibold text-gray-900">
                  {selectedPerson.name}님은 {format(currentDate, 'M월', { locale: ko })} 캡처를 아직 안 올렸어요
                </p>
                <p className="text-sm text-gray-500 mt-1">올리면 여기에 {selectedPerson.name}님 소비만 따로 보여요</p>
              </div>
            </div>
          )}
          {personMissing && monthlyEntry}

          {/* 요약 카드 */}
          {!personMissing && (<>
          <div className="p-4 pt-0 space-y-3">
            {/* 총 지출 */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 mb-1">{namePrefix}이번 달 총 지출</p>
                  <div className="h-9 flex items-center">
                    {isLoading ? (
                      <InlineLoader />
                    ) : (
                      <p className={`text-3xl font-bold ${hasNoData ? 'text-gray-300' : 'text-gray-900'}`}>
                        <CountUpWon value={summary?.totalExpense || 0} />
                      </p>
                    )}
                  </div>
                  {!isLoading && transferTotal > 0 && (
                    <p className="text-xs text-gray-400 mt-1">
                      이체·카드대금 등 {formatCurrency(transferTotal)} 포함 · 실제 소비 {formatCurrency(spendingTotal)}
                    </p>
                  )}
                </div>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${hasNoData ? 'bg-gray-100' : 'bg-red-50'}`}>
                  <TrendingDown className={hasNoData ? 'text-gray-300' : 'text-red-500'} size={24} />
                </div>
              </div>
            </div>

            {/* 총 수입 */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 mb-1">{namePrefix}이번 달 총 수입</p>
                  <div className="h-9 flex items-center">
                    {isLoading ? (
                      <InlineLoader />
                    ) : (
                      <p className={`text-3xl font-bold ${hasNoData ? 'text-gray-300' : 'text-gray-900'}`}>
                        <CountUpWon value={summary?.totalIncome || 0} />
                      </p>
                    )}
                  </div>
                </div>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center ${hasNoData ? 'bg-gray-100' : 'bg-blue-50'}`}>
                  <TrendingUp className={hasNoData ? 'text-gray-300' : 'text-blue-500'} size={24} />
                </div>
              </div>
            </div>

            {/* 순수입 */}
            <div className={`bg-white rounded-2xl p-5 shadow-sm border ${
              hasNoData 
                ? 'border-gray-100' 
                : (summary?.netIncome || 0) >= 0 
                  ? 'border-blue-100 bg-blue-50/30' 
                  : 'border-red-100 bg-red-50/30'
            }`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500 mb-1">순수입</p>
                  <div className="h-9 flex items-center">
                    {isLoading ? (
                      <InlineLoader />
                    ) : (
                      <p className={`text-3xl font-bold ${
                        hasNoData 
                          ? 'text-gray-300' 
                          : (summary?.netIncome || 0) >= 0 
                            ? 'text-blue-600' 
                            : 'text-red-600'
                      }`}>
                        <CountUpWon value={summary?.netIncome || 0} />
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {monthlyEntry}

          {/* 카테고리별 소비 */}
          <div className="p-4 pt-0">
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-lg font-bold text-gray-900">카테고리별 소비</h2>
                  {!isLoading && spendingTotal > 0 && (
                    <span className="text-sm font-semibold text-gray-500"><CountUpWon value={spendingTotal} /></span>
                  )}
                </div>
                {!isLoading && transferTotal > 0 && (
                  <p className="text-xs text-gray-400 mt-1">이체·카드대금 같은 돈의 이동은 아래에 따로 모았어요</p>
                )}
              </div>

              {isLoading ? (
                <div className="p-12 flex flex-col items-center justify-center gap-3">
                  <InlineLoader />
                  <p className="text-sm text-gray-400">분석 데이터를 불러오는 중...</p>
                </div>
              ) : categoryList.length === 0 ? (
                <div className="p-6">
                  {/* 샘플 카테고리 표시 (0원) */}
                  <div className="space-y-4">
                    {['식비', '교통', '쇼핑', '생활'].map((category) => (
                      <div key={category}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-medium text-gray-300">{category}</span>
                          <span className="text-lg font-bold text-gray-300">0원</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full bg-gray-200 rounded-full" style={{ width: '0%' }} />
                          </div>
                          <span className="text-sm font-medium text-gray-300 w-12 text-right">0%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {categoryList.map(([category, data]) => (
                    <div key={category} className="px-5 py-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-gray-900">{category}</span>
                        <span className="text-lg font-bold text-gray-900">{formatCurrency(data.amount)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div 
                            className="h-full rounded-full transition-all duration-500"
                            style={{ width: `${data.percentage}%`, background: barColor }}
                          />
                        </div>
                        <span className="text-sm font-medium text-gray-500 w-12 text-right">
                          {data.percentage.toFixed(0)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* 금융 이동 — 소비 합계에서 제외 */}
              {!isLoading && transferList.length > 0 && (
                <div className="border-t border-gray-100">
                  <button
                    onClick={() => setShowTransfers(!showTransfers)}
                    className="w-full px-5 py-4 flex items-center justify-between"
                  >
                    <span className="text-sm font-medium text-gray-500">금융 이동 (소비에서 제외)</span>
                    <span className="flex items-center gap-1 text-sm font-semibold text-gray-500">
                      {formatCurrency(transferTotal)}
                      <ChevronDown size={16} className={`transition-transform ${showTransfers ? 'rotate-180' : ''}`} />
                    </span>
                  </button>
                  {showTransfers && (
                    <div className="divide-y divide-gray-100 bg-gray-50/60">
                      {transferList.map(([category, data]) => (
                        <div key={category} className="px-5 py-3 flex items-center justify-between">
                          <span className="text-sm text-gray-600">{category}</span>
                          <span className="text-sm font-semibold text-gray-700">{formatCurrency(data.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          </>)}
        </div>
      </div>
    </div>
  );
}
