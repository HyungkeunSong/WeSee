/**
 * 토스 빌드 인증.
 * 저장된 세션이 있으면 그대로 쓰고(만료면 supabase-js가 refresh_token으로 갱신),
 * 없거나 갱신이 안 되면 토스 식별키 인증 코드를 받아 서버에서 Supabase 세션을 발급받는다.
 *   User.createAnonymousKeyAuthCode() → POST {API}/api/toss/session { code } → setSession
 */
import { User } from '@apps-in-toss/web-framework';
import { createClient } from './supabase';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE!;

export class TossAuthError extends Error {}

let inflight: Promise<void> | null = null;

export function ensureSession(force = false): Promise<void> {
  // 동시에 여러 곳에서 불려도 한 번만 발급
  inflight ??= (async () => {
    const supabase = createClient();
    if (!force) {
      const { data } = await supabase.auth.getSession();
      if (data.session) return;
    }
    let code: string;
    try {
      ({ code } = await User.createAnonymousKeyAuthCode());
    } catch (e) {
      throw new TossAuthError(`토스 인증 코드를 받지 못했어요. (${e instanceof Error ? e.message : e})`);
    }
    const res = await fetch(`${API_BASE}/api/toss/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.access_token) {
      throw new TossAuthError(body.error || `로그인에 실패했어요. (${res.status})`);
    }
    const { error } = await supabase.auth.setSession({
      access_token: body.access_token,
      refresh_token: body.refresh_token,
    });
    if (error) throw new TossAuthError(error.message);
  })().finally(() => {
    inflight = null;
  });
  return inflight;
}
