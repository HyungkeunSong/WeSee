'use client';

/**
 * 소개 페이지 시연: 폰 화면 안에서 같이봄이 실제로 도는 것처럼 보여준다.
 * 캡처 올리기 → AI 분석 → 둘의 캘린더가 합쳐짐 → 직접 눌러보기(캘린더 접기·주 넘기기·날짜 상세·소비분석 탭).
 * 서버·AI 호출 없음. 데이터는 demo-data.ts의 가짜 값.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSwipeable } from 'react-swipeable';
import { format } from 'date-fns';
import { ko } from 'date-fns/locale';
import {
  CalendarHeart,
  Upload,
  PieChart,
  Menu,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Check,
  TrendingDown,
  TrendingUp,
  RotateCcw,
  Loader2,
} from 'lucide-react';
import { MonthCalendar } from '@/components/month-calendar';
import { ProfileFilter, type FilterPerson } from '@/components/analysis/profile-filter';
import { MiniBars } from '@/components/analysis/mini-bars';
import {
  DEMO_DAYS,
  DEMO_MONTH,
  DEMO_PEOPLE,
  demoCategories,
  demoRecentExpenses,
  demoTotals,
  DEMO_YEAR,
  dayTotals,
  type PersonKey,
} from './demo-data';

const SCREEN_W = 393;
const SCREEN_H = 852;
const DAYS_IN_MONTH = 30;
const MONTH_DATE = new Date(DEMO_YEAR, DEMO_MONTH - 1, 1);
const dateOf = (day: number) => new Date(DEMO_YEAR, DEMO_MONTH - 1, day);
const won = (n: number) => n.toLocaleString('ko-KR');

type Tab = 'home' | 'upload' | 'analysis';
type Stage = 'ready' | 'picking' | 'reading' | 'merging' | 'done';

const ALL_TOTALS = dayTotals();

export function AppDemo() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);

  const [tab, setTab] = useState<Tab>('upload');
  const [stage, setStage] = useState<Stage>('ready');
  const [thumbs, setThumbs] = useState(0); // 올라간 캡처 수
  const [pressing, setPressing] = useState(false);
  const [step, setStep] = useState(0); // 처리 단계 0~3
  const [filled, setFilled] = useState(0); // 캘린더에 채워진 날 수
  const [toast, setToast] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [nudge, setNudge] = useState(0); // 넘길 달이 없을 때 살짝 흔들기
  const [finger, setFinger] = useState<{ x: number; y: number; down: boolean } | null>(null); // 자동 시연의 손가락
  const [autoScrollAnalysis, setAutoScrollAnalysis] = useState(false);
  const screenRef = useRef<HTMLDivElement>(null);

  const timers = useRef<number[]>([]);
  const started = useRef(false);

  const clearTimers = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };
  const at = (ms: number, fn: () => void) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  // 폰 크기에 맞춰 393×852 화면을 비율로 축소
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / SCREEN_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /** 화면 안의 요소 위치(393×852 기준 좌표)로 손가락 이동 */
  const pointTo = (selector: string, text?: string) => {
    const root = screenRef.current;
    if (!root) return;
    const els = [...root.querySelectorAll<HTMLElement>(selector)];
    const el = text ? els.find((e) => e.firstElementChild?.textContent === text) : els[0];
    if (!el) return;
    const r = el.getBoundingClientRect();
    const base = root.getBoundingClientRect();
    const k = base.width / SCREEN_W;
    setFinger({ x: (r.left + r.width / 2 - base.left) / k, y: (r.top + r.height / 2 - base.top) / k, down: false });
  };
  const tap = () => setFinger((f) => (f ? { ...f, down: true } : f));

  const finishNow = useCallback(() => {
    clearTimers();
    setFinger(null);
    setToast(null);
    setThumbs(2);
    setPressing(false);
    setStep(3);
    setFilled(DAYS_IN_MONTH);
    setStage('done');
    setSelectedDay((d) => d ?? 14);
  }, []);

  const play = useCallback(() => {
    clearTimers();
    setTab('upload');
    setStage('picking');
    setThumbs(0);
    setPressing(false);
    setStep(0);
    setFilled(0);
    setToast(null);
    setSelectedDay(null);
    setViewMode('month');
    setFinger(null);
    setAutoScrollAnalysis(false);

    at(700, () => setThumbs(1));
    at(1300, () => setThumbs(2));
    at(2100, () => setPressing(true));
    at(2400, () => {
      setPressing(false);
      setStage('reading');
      setStep(1);
    });
    at(3100, () => setStep(2));
    at(3500, () => setStep(3));
    at(4200, () => {
      setTab('home');
      setStage('merging');
      setToast('서연님 캡처와 합쳐지는 중…');
      for (let d = 1; d <= DAYS_IN_MONTH; d++) at(250 + d * 45, () => setFilled(d));
    });
    at(6000, () => setToast('토스 합계와 같아요 ✓  둘의 수입·지출이 합쳐졌어요'));

    // 장면 1: 둘 다 쓴 날(5일)을 눌러 두 사람 내역을 보고, 그 주만 남기고 캘린더 접기
    at(7200, () => {
      setToast(null);
      pointTo('[data-demo="calendar"] button', '5');
    });
    at(7700, tap);
    at(7850, () => {
      setSelectedDay(5);
      setFinger(null);
    });
    at(9100, () => pointTo('[data-demo="chevron"]'));
    at(9600, tap);
    at(9750, () => {
      setViewMode('week');
      setFinger(null);
    });

    // 장면 2: 소비분석 탭 → 부부 합산 카테고리
    at(11800, () => pointTo('[data-demo="nav-analysis"]'));
    at(12300, tap);
    at(12450, () => {
      setAutoScrollAnalysis(true);
      setTab('analysis');
      setFinger(null);
      setToast('민준 + 서연, 카테고리별로 합쳐서 봐요');
    });
    at(16200, () => {
      setToast(null);
      setStage('done');
    });
  }, []);

  // 화면에 절반 이상 보이면 1회 자동 재생
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          play();
        }
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimers();
    };
  }, [play]);

  const interact = () => {
    if (stage !== 'done') finishNow();
  };

  const goTab = (t: Tab) => {
    interact();
    setToast(null);
    setTab(t);
  };

  // 캘린더: 주간 모드에서 좌우로 주 넘기기, 월간 모드에서는 데모라 다른 달이 없음 → 살짝 흔들기
  const calendarSwipe = useSwipeable({
    onSwipedLeft: () => shiftWeek(1),
    onSwipedRight: () => shiftWeek(-1),
    trackMouse: true,
    preventScrollOnSwipe: true,
    delta: 30,
  });
  const shiftWeek = (dir: 1 | -1) => {
    interact();
    if (viewMode === 'week') {
      setSelectedDay((d) => Math.min(DAYS_IN_MONTH, Math.max(1, (d ?? 14) + dir * 7)));
    } else {
      setNudge(dir);
      window.setTimeout(() => setNudge(0), 220);
    }
  };

  // 상세 영역: 위로 밀면 캘린더 접기, 아래로 밀면 펼치기
  const detailSwipe = useSwipeable({
    onSwipedUp: () => {
      interact();
      setViewMode('week');
    },
    onSwipedDown: () => {
      interact();
      setViewMode('month');
    },
    trackMouse: true,
    preventScrollOnSwipe: true,
    delta: 30,
  });

  const calendarData: Record<string, { income: number; expense: number }> = {};
  for (let d = 1; d <= filled; d++) {
    const t = ALL_TOTALS[d];
    if (t) calendarData[format(dateOf(d), 'yyyy-MM-dd')] = t;
  }

  return (
    <div className="flex flex-col items-center">
      {/* 폰 프레임 */}
      <div id="app-demo" className="w-full max-w-[300px] rounded-[15%/7%] bg-gradient-to-b from-[#e3e4e8] to-[#b9bcc3] p-[0.9%] shadow-[0_16px_40px_rgba(40,40,90,0.16)]">
        <div className="rounded-[14.2%/6.6%] bg-[#111] p-[1.6%]">
          <div
            ref={frameRef}
            className="relative overflow-hidden rounded-[12.8%/5.9%] bg-white select-none"
            style={{ height: SCREEN_H * scale }}
          >
            <div
              className="absolute left-0 top-0 flex flex-col bg-white"
              ref={screenRef}
              style={{ width: SCREEN_W, height: SCREEN_H, transform: `scale(${scale})`, transformOrigin: 'top left' }}
            >
              <StatusBar />
              <div className="relative flex-1 overflow-hidden">
                {tab === 'home' && (
                  <HomeScreen
                    calendarData={calendarData}
                    selectedDay={selectedDay}
                    onSelectDay={(d) => {
                      interact();
                      setSelectedDay(d);
                    }}
                    viewMode={viewMode}
                    onToggleView={() => {
                      interact();
                      setViewMode((m) => (m === 'month' ? 'week' : 'month'));
                    }}
                    calendarSwipe={calendarSwipe}
                    detailSwipe={detailSwipe}
                    nudge={nudge}
                    ready={filled === DAYS_IN_MONTH}
                  />
                )}
                {tab === 'upload' && (
                  <UploadScreen stage={stage} thumbs={thumbs} pressing={pressing} step={step} onStart={finishNow} />
                )}
                {tab === 'analysis' && <AnalysisScreen autoScroll={autoScrollAnalysis} />}

                {toast && (
                  <div className="pointer-events-none absolute bottom-4 left-1/2 z-50 -translate-x-1/2 animate-[demoToast_.3s_ease-out] whitespace-nowrap rounded-full bg-gray-900/90 px-4 py-2.5 text-[13px] font-medium text-white shadow-lg">
                    {toast}
                  </div>
                )}
              </div>
              <BottomNav tab={tab} onTab={goTab} />
              {finger && (
                <div
                  className="pointer-events-none absolute z-[60] h-12 w-12 rounded-full border-[3px] border-white/90 bg-gray-900/30 shadow-[0_4px_14px_rgba(0,0,0,0.25)] transition-[left,top,transform] duration-500 ease-out"
                  style={{ left: finger.x - 24, top: finger.y - 24, transform: finger.down ? 'scale(0.72)' : 'scale(1)' }}
                />
              )}
            </div>
            {/* 다이내믹 아일랜드 */}
            <div className="pointer-events-none absolute left-1/2 top-[1.3%] h-[4.35%] w-[32%] -translate-x-1/2 rounded-full bg-black" />
          </div>
        </div>
      </div>

      <div className="mt-4 flex min-h-6 items-center gap-3 text-xs text-gray-500">
        {stage === 'done' ? (
          <>
            <span className="flex-1">날짜와 사람, 아래 탭을 눌러 보세요</span>
            <button type="button" onClick={play} className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold text-gray-700">
              <RotateCcw size={12} /> 다시 보기
            </button>
          </>
        ) : stage === 'ready' ? (
          <span>화면을 보면 자동으로 시작돼요</span>
        ) : (
          <button type="button" onClick={finishNow} className="font-semibold text-gray-700">
            건너뛰고 직접 눌러 보기 ›
          </button>
        )}
      </div>

      <style>{`@keyframes demoToast{from{opacity:0;transform:translate(-50%,8px)}to{opacity:1;transform:translate(-50%,0)}}
@keyframes demoPop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:scale(1)}}`}</style>
    </div>
  );
}

/* ---------------- 공통 ---------------- */

function StatusBar() {
  return (
    <div className="flex h-[54px] flex-none items-center justify-between bg-white pl-[46px] pr-[34px] text-[17px] font-semibold text-gray-900">
      <span>9:41</span>
      <span className="flex items-center gap-1.5">
        <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden>
          <rect x="0" y="8" width="3" height="4" rx="1" fill="currentColor" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" fill="currentColor" />
          <rect x="10" y="3" width="3" height="9" rx="1" fill="currentColor" />
          <rect x="15" y="0" width="3" height="12" rx="1" fill="currentColor" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden>
          <rect x=".5" y=".5" width="23" height="12" rx="3.5" fill="none" stroke="currentColor" opacity=".4" />
          <rect x="2" y="2" width="17" height="9" rx="2" fill="currentColor" />
          <rect x="24.5" y="4.5" width="1.5" height="4" rx=".7" fill="currentColor" opacity=".4" />
        </svg>
      </span>
    </div>
  );
}

function BottomNav({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const items: Array<{ key: Tab; name: string; Icon: typeof CalendarHeart }> = [
    { key: 'home', name: '홈', Icon: CalendarHeart },
    { key: 'upload', name: '업로드', Icon: Upload },
    { key: 'analysis', name: '소비분석', Icon: PieChart },
  ];
  return (
    <div className="flex-none border-t border-gray-100 bg-white" style={{ height: 56 + 34 }}>
      <div className="flex h-[56px] items-center px-2">
        {items.map(({ key, name, Icon }) => (
          <button
            key={key}
            type="button"
            data-demo={`nav-${key}`}
            onClick={() => onTab(key)}
            className={`flex h-full flex-1 flex-col items-center justify-center ${tab === key ? 'text-[#3182F6]' : 'text-gray-400'}`}
          >
            <Icon className="h-5 w-5" />
            <span className="mt-1 text-[10px] font-medium">{name}</span>
          </button>
        ))}
      </div>
      <div className="flex h-[34px] items-end justify-center pb-2">
        <div className="h-[5px] w-[134px] rounded-full bg-gray-900" />
      </div>
    </div>
  );
}

/* ---------------- 홈 ---------------- */

function HomeScreen({
  calendarData,
  selectedDay,
  onSelectDay,
  viewMode,
  onToggleView,
  calendarSwipe,
  detailSwipe,
  nudge,
  ready,
}: {
  calendarData: Record<string, { income: number; expense: number }>;
  selectedDay: number | null;
  onSelectDay: (d: number) => void;
  viewMode: 'month' | 'week';
  onToggleView: () => void;
  calendarSwipe: ReturnType<typeof useSwipeable>;
  detailSwipe: ReturnType<typeof useSwipeable>;
  nudge: number;
  ready: boolean;
}) {
  const selectedDate = selectedDay ? dateOf(selectedDay) : null;
  const breakdown: Array<{ who: PersonKey; type: 'income' | 'expense'; amount: number }> = [];
  if (ready && selectedDay) {
    for (const who of ['minjun', 'seoyeon'] as PersonKey[]) {
      const v = DEMO_DAYS[who][selectedDay];
      if (!v) continue;
      if (v[0] > 0) breakdown.push({ who, type: 'income', amount: v[0] });
      if (v[1] > 0) breakdown.push({ who, type: 'expense', amount: v[1] });
    }
    breakdown.sort((a, b) => (a.type === b.type ? 0 : a.type === 'income' ? -1 : 1));
  }

  return (
    <div className="absolute inset-0 flex flex-col bg-white">
      <div className="z-30 flex-none bg-white shadow-sm">
        <div className="px-4 py-4">
          <div className="mb-1 text-sm font-medium text-gray-500">{DEMO_YEAR}년</div>
          <div className="flex items-center justify-between">
            <h3 className="text-3xl font-bold text-gray-900">{DEMO_MONTH}월</h3>
            <div className="flex items-center gap-4">
              <span className="text-sm font-semibold text-gray-300">오늘</span>
              <span className="p-2.5">
                <Menu size={24} className="text-gray-400" strokeWidth={2} />
              </span>
            </div>
          </div>
        </div>
        <div
          {...calendarSwipe}
          data-demo="calendar"
          className="border-t border-gray-100 transition-transform duration-200"
          style={{ transform: `translateX(${nudge * -14}px)` }}
        >
          <MonthCalendar
            currentDate={MONTH_DATE}
            data={calendarData}
            selectedDate={selectedDate}
            onDateClick={(d) => onSelectDay(d.getDate())}
            viewMode={viewMode}
          />
        </div>
        <button
          type="button"
          data-demo="chevron"
          onClick={onToggleView}
          className="flex w-full items-center justify-center border-b border-gray-100 py-2 text-gray-400 active:bg-gray-50"
        >
          {viewMode === 'month' ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
        </button>
      </div>

      <div {...detailSwipe} className="flex-1 overflow-hidden bg-white">
        {breakdown.length > 0 && selectedDate ? (
          <div key={selectedDay} className="px-4 pb-4 pt-4">
            <h4 className="mb-4 text-lg font-bold text-gray-900">{format(selectedDate, 'M월 d일 EEEE', { locale: ko })}</h4>
            <div className="space-y-3">
              {breakdown.map((t, i) => {
                const person = DEMO_PEOPLE[t.who];
                return (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
                    style={{ animation: `demoPop .25s ease-out ${i * 60}ms both` }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={person.avatar} alt="" className="h-10 w-10 flex-shrink-0 rounded-full object-cover" />
                    <div className="flex flex-1 items-center justify-between">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{person.name}</div>
                        <div className="mt-0.5 text-xs text-gray-500">{t.type === 'income' ? '수입' : '지출'}</div>
                      </div>
                      <div className={`text-lg font-medium ${t.type === 'income' ? 'text-[#3182F6]' : 'text-[#F04452]'}`}>
                        {t.type === 'income' ? '+' : '-'}
                        {won(t.amount)}원
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center py-12 text-gray-400">
            {ready && selectedDate ? `${format(selectedDate, 'M월 d일')}에는 내역이 없어요` : ''}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- 업로드 ---------------- */

function UploadScreen({
  stage,
  thumbs,
  pressing,
  step,
  onStart,
}: {
  stage: Stage;
  thumbs: number;
  pressing: boolean;
  step: number;
  onStart: () => void;
}) {
  const shots = ['/examples/toss-calendar.webp', '/examples/toss-category.webp'];
  const processing = stage === 'reading' || stage === 'merging' || stage === 'done';
  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="flex-none border-b border-gray-100 bg-white">
        <div className="flex h-[90px] flex-col justify-end px-4 pb-4">
          <h3 className="text-3xl font-bold text-gray-900">캡처 올리기</h3>
        </div>
      </div>
      <div className="flex-1 space-y-4 overflow-hidden bg-gray-50 p-4">
        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between rounded-xl border-2 border-gray-200 px-4 py-3">
            <span className="font-semibold text-gray-900">
              {DEMO_YEAR}년 {DEMO_MONTH}월
            </span>
            <ChevronDown size={20} className="text-gray-500" />
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <p className="font-semibold text-gray-900">토스 캡처</p>
          <p className="mt-1 text-sm leading-relaxed text-gray-500">소비 캘린더 화면과 카테고리별 소비 화면을 함께 올려 주세요.</p>
          <div className="mt-3 flex gap-3">
            {shots.slice(0, thumbs).map((src) => (
              <div
                key={src}
                className="h-[150px] w-[84px] overflow-hidden rounded-xl border border-gray-200"
                style={{ animation: 'demoPop .3s ease-out both' }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="h-full w-full object-cover object-top" />
              </div>
            ))}
            {thumbs < 2 && (
              <div className="flex h-[150px] w-[84px] flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 text-xs text-gray-400">
                캡처 추가
              </div>
            )}
          </div>
        </div>

        {!processing ? (
          <button
            type="button"
            onClick={onStart}
            className={`w-full rounded-xl py-4 text-lg font-semibold transition-all duration-150 ${
              thumbs === 2 ? 'bg-[#3182F6] text-white' : 'bg-gray-200 text-gray-400'
            } ${pressing ? 'scale-[0.97] bg-[#1C6DD0]' : ''}`}
          >
            숫자 읽기
          </button>
        ) : (
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <div className="space-y-4">
              {['올리는 중', '숫자 읽는 중', '저장하는 중'].map((label, i) => {
                const n = i + 1;
                const done = step > n || (step === 3 && n === 3);
                const active = step === n && !done;
                return (
                  <div key={label} className="flex items-center gap-3">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full ${
                        done ? 'bg-[#3182F6] text-white' : active ? 'bg-[#EBF4FF] text-[#3182F6]' : 'bg-gray-100 text-gray-300'
                      }`}
                    >
                      {done ? <Check size={16} /> : active ? <Loader2 size={16} className="animate-spin" /> : n}
                    </div>
                    <span className={`text-sm ${done || active ? 'font-medium text-gray-900' : 'text-gray-400'}`}>{label}</span>
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-center text-xs text-gray-500">다른 탭이나 다른 앱을 봐도 계속 읽어요.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------------- 소비분석 ---------------- */

function AnalysisScreen({ autoScroll }: { autoScroll: boolean }) {
  const [grown, setGrown] = useState(false);
  const [who, setWho] = useState<PersonKey | 'both'>('both');
  const scrollRef = useRef<HTMLDivElement>(null);
  const categoryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setGrown(true), 60);
    if (!autoScroll) return () => window.clearTimeout(t);
    // 자동 시연: 요약 카드를 잠깐 보여준 뒤 카테고리 목록까지 내려감
    const s = window.setTimeout(() => {
      const box = scrollRef.current;
      const target = categoryRef.current;
      if (box && target) box.scrollTo({ top: target.offsetTop - 12, behavior: 'smooth' });
    }, 1300);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(s);
    };
  }, [autoScroll]);

  const people: FilterPerson[] = (['minjun', 'seoyeon'] as PersonKey[]).map((k) => ({
    id: k,
    name: DEMO_PEOPLE[k].name,
    avatarUrl: DEMO_PEOPLE[k].avatar,
  }));
  const totals = demoTotals(who);
  const categories = demoCategories(who);
  const net = totals.income - totals.expense;
  const barColor = who === 'both' ? '#3182F6' : '#A855F7';
  const namePrefix = who === 'both' ? '' : `${DEMO_PEOPLE[who].name}님의 `;

  return (
    <div className="absolute inset-0 flex flex-col">
      <div className="flex-none border-b border-gray-100 bg-white">
        <div className="flex h-[90px] flex-col justify-end px-4 pb-4">
          <h3 className="text-3xl font-bold text-gray-900">소비분석</h3>
        </div>
      </div>
      <div ref={scrollRef} className="relative flex-1 overflow-y-auto overscroll-contain bg-gray-50 [scrollbar-width:none]">
        {/* 월 선택 (시연에선 장식) */}
        <div className="p-4">
          <div className="flex items-center justify-between">
            <span className="flex h-10 w-10 items-center justify-center text-gray-700">
              <ChevronLeft size={24} />
            </span>
            <span className="flex items-center gap-1 px-3 py-2">
              <span className="text-lg font-bold text-gray-900">
                {DEMO_YEAR}년 {DEMO_MONTH}월
              </span>
              <ChevronDown size={18} className="text-gray-400" />
            </span>
            <span className="flex h-10 w-10 items-center justify-center text-gray-200">
              <ChevronRight size={24} />
            </span>
          </div>
        </div>

        <div className="-mt-1 px-4 pb-4">
          <ProfileFilter people={people} value={who} onChange={(v) => setWho(v as PersonKey | 'both')} />
        </div>

        <div className="space-y-3 p-4 pt-0">
          <SummaryCard
            label={`${namePrefix}이번 달 총 지출`}
            value={totals.expense}
            sub="이체·카드대금 없이 모두 실제 소비예요"
            icon={<TrendingDown className="text-red-500" size={24} />}
            iconBg="bg-red-50"
          />
          <SummaryCard
            label={`${namePrefix}이번 달 총 수입`}
            value={totals.income}
            icon={<TrendingUp className="text-blue-500" size={24} />}
            iconBg="bg-blue-50"
          />
          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
            <p className="mb-1 text-sm text-gray-500">순수입</p>
            <p className={`text-3xl font-bold ${net >= 0 ? 'text-blue-600' : 'text-red-600'}`}>{won(net)}원</p>
          </div>
        </div>

        {/* 월별로 보기 진입 카드 (시연에선 장식) */}
        <div className="p-4 pt-0">
          <div className="flex w-full items-center gap-4 rounded-2xl border border-gray-100 bg-white px-5 py-4 shadow-sm">
            <MiniBars values={demoRecentExpenses(who)} color={barColor} />
            <span className="flex-1 text-left font-semibold text-gray-900">월별로 보기</span>
            <ChevronRight size={20} className="text-gray-400" />
          </div>
        </div>

        <div ref={categoryRef} className="p-4 pt-0">
          <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
            <div className="border-b border-gray-100 px-5 py-4">
              <div className="flex items-baseline justify-between">
                <h4 className="text-lg font-bold text-gray-900">카테고리별 소비</h4>
                <span className="text-sm font-semibold text-gray-500">{won(totals.expense)}원</span>
              </div>
            </div>
            <div className="divide-y divide-gray-100">
              {categories.map((c, i) => (
                <div key={c.name} className="px-5 py-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-medium text-gray-900">{c.name}</span>
                    <span className="text-lg font-bold text-gray-900">{won(c.amount)}원</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full transition-[width] duration-700 ease-out"
                        style={{ width: grown ? `${c.percentage}%` : '0%', background: barColor, transitionDelay: `${i * 50}ms` }}
                      />
                    </div>
                    <span className="w-12 text-right text-sm font-medium text-gray-500">{c.percentage}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  sub,
  icon,
  iconBg,
}: {
  label: string;
  value: number;
  sub?: string;
  icon: React.ReactNode;
  iconBg: string;
}) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-sm text-gray-500">{label}</p>
          <p className="text-3xl font-bold text-gray-900">{won(value)}원</p>
          {sub && <p className="mt-1 h-4 truncate text-xs leading-4 text-gray-400">{sub}</p>}
        </div>
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${iconBg}`}>{icon}</div>
      </div>
    </div>
  );
}
