'use client';

import { apiFetch } from '@/lib/api';
import { useEffect, useState, Suspense } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, Check, X, AlertCircle, Lock } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import Link from 'next/link';
import { AppLogo } from '@/components/icons/app-logo';

type InviteStatus = 'checking' | 'joining' | 'success' | 'error' | 'already_connected' | 'not_logged_in';

function InviteContent() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  
  const inviteCode = params?.code as string;
  const [status, setStatus] = useState<InviteStatus>('checking');
  const [error, setError] = useState('');
  const [partnerName, setPartnerName] = useState('');

  useEffect(() => {
    handleInvite();
  }, []);

  const handleInvite = async () => {
    try {
      setStatus('checking');
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        setStatus('not_logged_in');
        setTimeout(() => {
          router.push(`/login?redirect=/invite/${inviteCode}`);
        }, 2000);
        return;
      }

      const statusResponse = await apiFetch('/api/couple/status');
      if (statusResponse.ok) {
        const statusData = await statusResponse.json();
        if (statusData.connected) {
          setStatus('already_connected');
          setPartnerName(statusData.partner?.name || '배우자');
          return;
        }
      }

      setStatus('joining');
      const response = await apiFetch('/api/couple/join', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          inviteCode: inviteCode.toUpperCase(),
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setStatus('success');
        setTimeout(() => {
          router.push('/profile');
        }, 2000);
      } else {
        setStatus('error');
        setError(data.error || '연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      }
    } catch (err) {
      setStatus('error');
      setError('연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
      console.error('초대 처리 오류:', err);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
      {/* 헤더 로고 */}
      <div className="pt-8 pb-4 text-center">
        <div className="inline-flex items-center justify-center gap-2">
          <AppLogo size={30} />
          <span className="text-2xl font-bold bg-gradient-to-r from-[#FF6B9D] via-[#FFA07A] to-[#FFB6A3] bg-clip-text text-transparent">
            같이봄
          </span>
        </div>
      </div>

      {/* 메인 컨텐츠 */}
      <div className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
            {status === 'checking' && (
              <div className="space-y-4">
                <Loader2 size={48} className="text-[#3182F6] animate-spin mx-auto" />
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1">코드 확인 중</h2>
                  <p className="text-gray-500 text-sm">초대 코드를 확인하고 있어요</p>
                </div>
              </div>
            )}

            {status === 'joining' && (
              <div className="space-y-4">
                <Loader2 size={48} className="text-[#FF6B9D] animate-spin mx-auto" />
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1">연결하는 중</h2>
                  <p className="text-gray-500 text-sm">
                    초대 코드: <span className="font-mono font-semibold text-gray-900">{inviteCode}</span>
                  </p>
                </div>
              </div>
            )}

            {status === 'success' && (
              <div className="space-y-5">
                <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto">
                  <Check size={32} className="text-white" strokeWidth={3} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1">연결됐어요!</h2>
                  <p className="text-gray-600 text-sm">이제 둘의 수입·지출이 한 캘린더에 합쳐져요</p>
                </div>
                <div className="bg-green-50 rounded-xl p-4">
                  <p className="text-green-700 text-sm">
                    토스 캡처를 올리면 바로 볼 수 있어요
                  </p>
                </div>
                <p className="text-xs text-gray-400">잠시 뒤 내 프로필로 넘어가요</p>
              </div>
            )}

            {status === 'error' && (
              <div className="space-y-5">
                <div className="w-16 h-16 bg-red-500 rounded-full flex items-center justify-center mx-auto">
                  <X size={32} className="text-white" strokeWidth={3} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1">연결하지 못했어요</h2>
                  <p className="text-gray-600 text-sm">{error}</p>
                </div>
                <div className="bg-red-50 rounded-xl p-4 text-left">
                  <p className="text-red-700 text-sm mb-1">
                    초대 코드: <span className="font-mono">{inviteCode}</span>
                  </p>
                  <p className="text-red-600 text-xs">
                    코드를 다시 확인하거나 배우자에게 새 코드를 받아 주세요
                  </p>
                </div>
                <div className="space-y-2">
                  <button
                    onClick={handleInvite}
                    className="w-full py-3 bg-[#3182F6] hover:bg-[#1C6DD0] text-white rounded-xl font-semibold transition-colors"
                  >
                    다시 시도
                  </button>
                  <Link href="/profile" className="block">
                    <button className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl font-medium transition-colors">
                      내 프로필로 가기
                    </button>
                  </Link>
                </div>
              </div>
            )}

            {status === 'already_connected' && (
              <div className="space-y-5">
                <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
                  <AlertCircle size={32} className="text-amber-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1">이미 연결돼 있어요</h2>
                  <p className="text-gray-600 text-sm">
                    <strong>{partnerName}</strong>님과 연결돼 있어요
                  </p>
                </div>
                <div className="bg-amber-50 rounded-xl p-4">
                  <p className="text-amber-800 text-sm">
                    한 사람과만 연결할 수 있어요
                  </p>
                </div>
                <Link href="/profile" className="block">
                  <button className="w-full py-3 bg-[#3182F6] hover:bg-[#1C6DD0] text-white rounded-xl font-semibold transition-colors">
                    내 프로필로 가기
                  </button>
                </Link>
              </div>
            )}

            {status === 'not_logged_in' && (
              <div className="space-y-5">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto">
                  <Lock size={28} className="text-[#3182F6]" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 mb-1">로그인해 주세요</h2>
                  <p className="text-gray-600 text-sm">로그인하면 바로 연결해요</p>
                </div>
                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-blue-800 text-sm">
                    이 코드는 로그인한 뒤에 자동으로 입력돼요
                  </p>
                </div>
                <p className="text-xs text-gray-400">로그인 화면으로 넘어가요</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 하단 정보 */}
      <div className="py-6 text-center">
        <p className="text-sm text-gray-400">둘이 쓰고 번 돈, 같이 봐요</p>
      </div>
    </div>
  );
}

export default function InvitePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={40} className="text-[#3182F6] animate-spin" />
          <p className="text-gray-500 text-sm">불러오는 중…</p>
        </div>
      </div>
    }>
      <InviteContent />
    </Suspense>
  );
}
