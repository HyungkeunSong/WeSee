import { createClient } from '@/lib/supabase/client'

/**
 * API 호출 공통 함수.
 * - 웹: NEXT_PUBLIC_API_BASE가 비어 있어 같은 출처 + 쿠키 인증 (기존과 동일)
 * - 앱인토스 빌드: NEXT_PUBLIC_API_BASE(= Vercel 주소)로 보내고, Supabase 세션의
 *   access_token을 Authorization: Bearer 헤더로 붙인다.
 */
const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? ''

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  if (!API_BASE) return fetch(path, init)

  const headers = new Headers(init.headers)
  if (!headers.has('Authorization')) {
    const { data } = await createClient().auth.getSession()
    const token = data.session?.access_token
    if (token) headers.set('Authorization', `Bearer ${token}`)
  }
  return fetch(`${API_BASE}${path}`, { ...init, headers })
}
