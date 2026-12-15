import { createServerClient } from '@supabase/ssr'
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

/**
 * 서버 컴포넌트에서 사용하는 Supabase 클라이언트
 * 서버 환경에서 실행되며 쿠키를 통해 인증 상태 관리
 */
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Server Component에서는 쿠키 설정이 실패할 수 있음
            // Middleware나 Route Handler에서 처리 필요
          }
        },
      },
    }
  )
}

/**
 * Service Role 클라이언트 (RLS 우회)
 * 관리자 권한이 필요한 서버 사이드 작업에서만 사용
 */
export function createServiceRoleClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')
  }

  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  )
}

/**
 * Authorization: Bearer <access_token> 헤더에서 토큰을 꺼낸다. 없으면 null.
 */
export function getBearerToken(request: Request): string | null {
  const header = request.headers.get('authorization')
  if (!header) return null
  const match = header.match(/^Bearer\s+(.+)$/i)
  return match ? match[1].trim() || null : null
}

/**
 * API 라우트용 Supabase 클라이언트.
 * - Bearer 토큰이 있으면 그 토큰으로 인증한다 (앱인토스 빌드: 쿠키를 못 씀)
 * - 없으면 기존 쿠키 방식 (웹)
 * 두 경우 모두 RLS는 해당 사용자 권한으로 적용되고, auth.getUser()로 사용자를 확인한다.
 */
export async function createClientFromRequest(request: Request): Promise<SupabaseClient> {
  const token = getBearerToken(request)
  if (!token) return createClient()

  const client = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }
  )
  // 저장된 세션이 없으므로 getUser()가 헤더 토큰을 검증하도록 기본값을 넣는다
  const getUser = client.auth.getUser.bind(client.auth)
  client.auth.getUser = (jwt?: string) => getUser(jwt ?? token)
  return client
}
