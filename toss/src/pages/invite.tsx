/**
 * 초대 수락 (토스 전용). intoss://gachibom/invite?code=XXXXXX 로 들어오거나 코드를 직접 입력한다.
 * 웹의 /invite/[code]와 달리 로그인 이동이 없다(토스 계정으로 이미 인증됨).
 */
import { markCoupleJoined } from '@/hooks/useCoupleStatus';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';

export default function TossInvitePage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [code, setCode] = useState((params.get('code') ?? '').toUpperCase().slice(0, 6));
  const [status, setStatus] = useState<'checking' | 'ready' | 'connected' | 'joining' | 'done'>('checking');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch('/api/couple/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setStatus(d?.connected ? 'connected' : 'ready'))
      .catch(() => setStatus('ready'));
  }, []);

  const join = async () => {
    if (code.length !== 6) return;
    setStatus('joining');
    setError('');
    const res = await apiFetch('/api/couple/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode: code }),
    }).catch(() => null);
    const body = await res?.json().catch(() => ({}));
    if (res?.ok) {
      markCoupleJoined();
      setStatus('done');
      await queryClient.invalidateQueries();
      setTimeout(() => navigate('/', { replace: true }), 900);
    } else {
      setError(body?.error || '연결하지 못했어요. 코드를 확인해 주세요.');
      setStatus('ready');
    }
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-white px-6" style={{ paddingBottom: 'calc(24px + var(--nav-safe-bottom))' }}>
      <div className="flex-1 pt-16">
        {status === 'connected' ? (
          <>
            <h1 className="text-2xl font-bold text-gray-900">이미 배우자와 연결돼 있어요</h1>
            <p className="mt-3 text-sm text-gray-500">한 사람과만 연결할 수 있어요.</p>
          </>
        ) : status === 'done' ? (
          <h1 className="text-2xl font-bold text-gray-900">연결됐어요!</h1>
        ) : (
          <>
            <h1 className="text-2xl font-bold text-gray-900 leading-snug">
              배우자의 초대 코드로
              <br />
              연결할게요
            </h1>
            <p className="mt-3 text-sm text-gray-500">연결하면 두 사람의 소비가 한 캘린더에 합쳐져요.</p>
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
              placeholder="ABC123"
              className="mt-8 w-full rounded-xl bg-gray-50 py-4 text-center font-mono text-2xl font-bold tracking-[0.3em] text-gray-900 outline-none focus:ring-2 focus:ring-[#3182F6]"
            />
            {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
          </>
        )}
      </div>
      {status === 'connected' || status === 'done' ? (
        <button onClick={() => navigate('/', { replace: true })} className="w-full rounded-2xl bg-[#3182F6] py-4 font-semibold text-white">
          홈으로
        </button>
      ) : (
        <div className="space-y-2">
          <button
            onClick={join}
            disabled={code.length !== 6 || status !== 'ready'}
            className="w-full rounded-2xl bg-[#3182F6] py-4 font-semibold text-white disabled:bg-gray-200 disabled:text-gray-400"
          >
            {status === 'joining' ? '연결 중…' : '연결하기'}
          </button>
          <button onClick={() => navigate('/', { replace: true })} className="w-full py-3 text-sm text-gray-500">
            나중에 할게요
          </button>
        </div>
      )}
    </div>
  );
}
