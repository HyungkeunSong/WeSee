import type { SupabaseClient } from '@supabase/supabase-js';

export interface CoupleRow {
  id: string;
  user1_id: string;
  user2_id: string | null;
  invite_code: string;
  status: 'pending' | 'connected';
  created_at: string;
  connected_at: string | null;
}

/**
 * 내 커플 행 하나를 고른다. 연결된 행이 있으면 그것, 없으면 가장 최근 대기 중 초대.
 *
 * 한 사람에게 행이 여러 개 생길 수 있다(두 사람이 각자 초대 코드를 만든 뒤 한쪽이 상대 코드를 입력,
 * 또는 초대 생성 요청이 겹침). 예전엔 `.single()`이 여러 행에서 실패해 "연결 안 됨"으로 보였다.
 */
export async function findMyCouple(client: SupabaseClient, userId: string): Promise<CoupleRow | null> {
  const { data, error } = await client
    .from('couples')
    .select('*')
    .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[couple] 커플 조회 오류:', error);
    return null;
  }
  const rows = (data ?? []) as CoupleRow[];
  return rows.find((r) => r.status === 'connected') ?? rows[0] ?? null;
}
