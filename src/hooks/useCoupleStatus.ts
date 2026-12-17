import { apiFetch } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';
import { track } from '@/lib/platform';

export interface CoupleStatus {
  connected: boolean;
  inviteCode: string | null;
  status?: 'pending' | 'connected' | null;
  partner: { id: string; name: string | null; avatarUrl?: string | null } | null;
}

export const COUPLE_STATUS_KEY = ['couple-status'] as const;

// 이 기기에서 마지막으로 본 연결 상태. 연결 안 됨 → 연결됨으로 바뀌면 상대가 초대 코드를 입력한 것
let lastConnected: boolean | undefined;

/** 초대 코드를 입력해 연결에 성공했을 때 (초대받은 쪽) */
export function markCoupleJoined() {
  if (lastConnected !== true) track('event', 'couple_connected', { role: 'joiner' });
  lastConnected = true;
}

async function fetchCoupleStatus(): Promise<CoupleStatus | null> {
  const res = await apiFetch('/api/couple/status');
  if (res.status === 401) return null;
  if (!res.ok) throw new Error('연결 정보를 불러오지 못했어요.');
  const data: CoupleStatus = await res.json();
  if (lastConnected === false && data.connected) track('event', 'couple_connected', { role: 'inviter' });
  lastConnected = data.connected;
  return data;
}

/**
 * 커플 연결 상태.
 * @param pollMs 초대 코드를 보여 주는 동안 상대가 입력했는지 확인하는 주기. 연결되면 멈춘다.
 */
export function useCoupleStatus(pollMs?: number) {
  return useQuery({
    queryKey: COUPLE_STATUS_KEY,
    queryFn: fetchCoupleStatus,
    staleTime: 30_000,
    refetchInterval: (q) => (pollMs && !q.state.data?.connected ? pollMs : false),
  });
}
