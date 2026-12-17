import { createClient } from '@/lib/supabase/client'
import { platformHooks, track } from '@/lib/platform'

/**
 * API 호출 공통 함수.
 * - 웹: NEXT_PUBLIC_API_BASE가 비어 있어 같은 출처 + 쿠키 인증 (기존과 동일)
 * - 앱인토스 빌드: NEXT_PUBLIC_API_BASE(= Vercel 주소)로 보내고, Supabase 세션의
 *   access_token을 Authorization: Bearer 헤더로 붙인다.
 *   기기에 세션이 없거나 서버가 401을 주면 토스 식별키로 세션을 새로 받아 한 번 다시 보낸다.
 *   (첫 진입 직후 토큰 없이 나간 요청이 401로 실패해 이름 등록이 몇 번 막히던 문제)
 */
const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? ''

async function accessToken(): Promise<string | null> {
  const { data } = await createClient().auth.getSession()
  return data.session?.access_token ?? null
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!API_BASE) return fetch(path, init)

  const send = (token: string | null) => {
    const headers = new Headers(init.headers)
    if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`)
    return fetch(`${API_BASE}${path}`, { ...init, headers })
  }
  const refresh = platformHooks.refreshAuth
  const callerAuth = new Headers(init.headers).has('Authorization')

  let token = callerAuth ? null : await accessToken()
  const hadToken = !!token
  if (!callerAuth && !token && refresh) {
    await refresh().catch(() => {})
    token = await accessToken()
  }
  const res = await send(token)
  if (res.status !== 401 || callerAuth || !refresh) return res

  await refresh().catch(() => {})
  const retried = await send(await accessToken())
  track('event', 'api_auth_retry', {
    path: path.split('?')[0],
    had_token: hadToken,
    recovered: retried.status !== 401,
  })
  return retried
}
