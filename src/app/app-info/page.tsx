'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Code, Mail, ExternalLink } from 'lucide-react';
import { AppLogo } from '@/components/icons/app-logo';
import Link from 'next/link';
import { CURRENT, MAJOR_RELEASES, formatReleaseDate } from '@/lib/version';

export default function AppInfoPage() {
  return (
    <div className="absolute inset-0 bg-gray-50 flex flex-col overflow-hidden">
      {/* Header - Sticky 고정 및 높이 조정 (다이나믹 아일랜드 대응) */}
      <div 
        className="flex-none bg-white border-b border-gray-100 px-5 py-6 z-10"
        style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top))' }}
      >
        <div className="flex items-center justify-between max-w-lg mx-auto w-full">
          <Link href="/">
            <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <ChevronLeft size={24} className="text-gray-700" />
            </button>
          </Link>
          <h1 className="text-xl font-bold">앱 정보</h1>
          <div className="w-10"></div>
        </div>
      </div>

      {/* Content - Scrollable 영역 */}
      <div 
        className="flex-1 overflow-y-auto overscroll-contain"
      >
        <div className="max-w-lg mx-auto px-5 py-6 space-y-6">
          {/* 앱 로고 및 이름 */}
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 text-center">
            <AppLogo size={80} className="mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">같이봄</h2>
            <p className="text-gray-600 mb-1">WeSee</p>
            <p className="text-sm text-gray-500">둘이 쓰고 번 돈, 같이 봐요</p>
          </div>

          {/* 버전 정보 */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 flex justify-between items-center">
              <span className="text-gray-600">현재 버전</span>
              <span className="font-semibold text-gray-900">
                {CURRENT.version}
                <span className="ml-2 text-sm font-normal text-gray-400">{formatReleaseDate(CURRENT.date)}</span>
              </span>
            </div>
          </div>

          {/* 업데이트 소식 (메이저 업데이트만) */}
          {MAJOR_RELEASES.length > 0 && (
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="font-semibold text-gray-900">업데이트 소식</h3>
              </div>
              <div className="divide-y divide-gray-100">
                {MAJOR_RELEASES.map((r) => (
                  <div key={r.version} className="px-5 py-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-semibold text-gray-900">{r.title ?? `${r.version} 업데이트`}</p>
                      <span className="shrink-0 text-xs text-gray-400">
                        {r.version} · {formatReleaseDate(r.date)}
                      </span>
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {r.notes.map((n) => (
                        <li key={n} className="flex items-start gap-2 text-sm text-gray-600">
                          <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gray-400" />
                          {n}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 앱 소개 */}
          <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h3 className="font-semibold text-gray-900 mb-3">앱 소개</h3>
            <p className="text-gray-600 leading-relaxed text-sm">
              둘이 쓰고 번 돈을 캡처 두 장으로 한 캘린더에 모아 봐요.
            </p>
            <ul className="mt-4 space-y-2">
              {['캡처만 올리면 숫자는 AI가 읽어요', '둘의 수입·지출이 한 캘린더에 합쳐져요', '어디에 많이 썼는지 카테고리로 봐요'].map((t) => (
                <li key={t} className="flex items-start gap-2 text-sm text-gray-600">
                  <span className="text-blue-600 mt-0.5">•</span>
                  {t}
                </li>
              ))}
            </ul>
          </div>

          {/* 만든 방법: 사용자에게 덜 중요한 정보라 한 단계 안쪽에 둠 */}
          <TechInfo />

          {/* 문의하기 */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
              <Mail size={20} className="text-gray-600" />
              <h3 className="font-semibold text-gray-900">문의하기</h3>
            </div>
            <div className="px-5 py-4">
              <a
                href="mailto:support@wesee.app"
                className="flex items-center justify-between py-2 text-gray-600 hover:text-blue-600 transition-colors"
              >
                <span>메일 보내기</span>
                <ExternalLink size={16} />
              </a>
            </div>
          </div>

          {/* 저작권 */}
          <div className="text-center py-6">
            <p className="text-sm text-gray-500 mb-1">
              © 2026 WeSee. All rights reserved.
            </p>
            <p className="text-xs text-gray-400">
              Made with ❤️ for couples
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

const TECH = [
  { label: '화면', value: 'Next.js 16, React 19, TailwindCSS' },
  { label: '서버·저장', value: 'Supabase (PostgreSQL, Auth, Storage)' },
  { label: '숫자 읽기', value: 'OpenAI GPT-5.2 Vision API' },
  { label: '배포', value: 'Vercel' },
];

function TechInfo() {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full px-5 py-4 flex items-center gap-2 outline-none active:bg-gray-50"
      >
        <Code size={20} className="text-gray-600" />
        <span className="flex-1 text-left font-semibold text-gray-900">만든 방법</span>
        <ChevronRight size={18} className={`text-gray-400 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>
      {open && (
        <div className="divide-y divide-gray-100 border-t border-gray-100">
          {TECH.map((t) => (
            <div key={t.label} className="px-5 py-3">
              <p className="text-sm font-medium text-gray-700 mb-1">{t.label}</p>
              <p className="text-sm text-gray-600">{t.value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
