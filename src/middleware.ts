import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import { corsHeaders, isAllowedOrigin } from '@/lib/cors'

/**
 * Next.js Middleware
 * - /api/*: 앱인토스 출처에 CORS 허용. Bearer 요청은 쿠키 세션 갱신을 건너뛴다.
 * - 그 외: 모든 요청에서 Supabase 쿠키 세션을 갱신
 */
export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith('/api/')) {
    const origin = request.headers.get('origin')
    const allowed = isAllowedOrigin(origin)

    if (request.method === 'OPTIONS') {
      return new NextResponse(null, {
        status: allowed ? 204 : 403,
        headers: allowed ? corsHeaders(origin) : undefined,
      })
    }

    const response = request.headers.has('authorization')
      ? NextResponse.next({ request })
      : (await updateSession(request)).supabaseResponse
    if (allowed) {
      for (const [k, v] of Object.entries(corsHeaders(origin))) response.headers.set(k, v)
    }
    return response
  }

  const { supabaseResponse } = await updateSession(request)
  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * 다음을 제외한 모든 경로에 매칭:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public 폴더의 파일들 (.svg, .png 등)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
