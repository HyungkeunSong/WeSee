import { StrictMode, useEffect, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import './index.css';

import { Providers } from '@/components/providers';
import LayoutWithNav from '@/components/layout-with-nav';
import { useProfile } from '@/hooks/useProfile';
import { platformHooks } from '@/lib/platform';
import HomePage from '@/app/page';
import AnalysisPage from '@/app/analysis/page';
import MonthlyTrendPage from '@/app/analysis/trend/page';
import UploadPage from '@/app/upload/page';
import ProfilePage from '@/app/profile/page';
import AppInfoPage from '@/app/app-info/page';

import { ensureSession } from './auth';
import { applySafeArea, initialInviteCode, installPlatformHooks } from './platform';
import { NicknameScreen } from './nickname';
import TossInvitePage from './pages/invite';
import { installMock } from './mock';

// 개발용 인증 우회: npm run dev 에서 ?mock 또는 ?mock=connected
const mockMode = import.meta.env.DEV ? new URLSearchParams(location.search).get('mock') : null;
if (import.meta.env.DEV && mockMode !== null) installMock(mockMode);

applySafeArea();
installPlatformHooks();
if (import.meta.env.DEV && mockMode !== null) {
  // 목 모드: 토스 인증·Analytics가 없으니 재인증은 끄고 로그는 콘솔로
  platformHooks.refreshAuth = undefined;
  platformHooks.logEvent = (type, logName, params) => console.info('[track]', type, logName, params);
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-white px-8 text-center">{children}</div>;
}

/** 라우터 안에서만 쓸 수 있는 기능(이동·캐시)을 공유 코드용 훅에 연결 */
function RouterHooks() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useEffect(() => {
    platformHooks.navigate = (path) => navigate(path);
    platformHooks.reload = () => void queryClient.invalidateQueries();
    platformHooks.reauth = () => {
      ensureSession(true)
        .then(() => queryClient.invalidateQueries())
        .catch(() => navigate('/', { replace: true }));
    };
    // 초대 링크로 처음 들어왔으면 초대 화면으로
    const code = initialInviteCode();
    if (code && location.pathname !== '/invite') navigate(`/invite?code=${encodeURIComponent(code)}`, { replace: true });
  }, [navigate, queryClient]);
  return null;
}

/** 토스 식별키로 세션 확보 → 닉네임 없으면 입력 화면 → 앱 */
function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  const run = () => {
    setState('loading');
    (mockMode !== null ? Promise.resolve() : ensureSession())
      .then(() => setState('ready'))
      .catch((e) => {
        setError(e instanceof Error ? e.message : String(e));
        setState('error');
      });
  };
  useEffect(run, []);

  if (state === 'loading') {
    return (
      <Centered>
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-gray-200 border-t-[#3182F6]" />
      </Centered>
    );
  }
  if (state === 'error') {
    return (
      <Centered>
        <p className="text-base font-semibold text-gray-900">같이봄을 열지 못했어요</p>
        <p className="text-sm text-gray-500">{error}</p>
        <button onClick={run} className="rounded-xl bg-[#3182F6] px-6 py-3 text-sm font-semibold text-white">
          다시 시도
        </button>
      </Centered>
    );
  }
  return <NicknameGate>{children}</NicknameGate>;
}

function NicknameGate({ children }: { children: ReactNode }) {
  const { data: profile, isLoading } = useProfile();
  if (isLoading) {
    return (
      <Centered>
        <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-gray-200 border-t-[#3182F6]" />
      </Centered>
    );
  }
  if (profile && !profile.name?.trim()) return <NicknameScreen />;
  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <Providers>
        <RouterHooks />
        <AuthGate>
          <Routes>
            <Route path="/invite" element={<TossInvitePage />} />
            <Route
              path="*"
              element={
                <LayoutWithNav>
                  <Routes>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/analysis" element={<AnalysisPage />} />
                    <Route path="/analysis/trend" element={<MonthlyTrendPage />} />
                    <Route path="/upload" element={<UploadPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/app-info" element={<AppInfoPage />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Routes>
                </LayoutWithNav>
              }
            />
          </Routes>
        </AuthGate>
      </Providers>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
