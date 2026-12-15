import { TOSS_ALLOWED_ORIGINS } from '@/lib/toss/config'

/**
 * /api/* CORS. 앱인토스 출처만 허용한다.
 * 쿠키는 허용하지 않는다(Allow-Credentials 없음) — 토스 빌드는 Bearer 토큰으로만 인증.
 * 개발 중에는 로컬 Vite 서버(localhost·사설 IP)도 허용한다.
 */
export function isAllowedOrigin(origin: string | null): origin is string {
  if (!origin) return false
  if (TOSS_ALLOWED_ORIGINS.includes(origin)) return true
  if (process.env.NODE_ENV !== 'production') {
    return /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(origin)
  }
  return false
}

export function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}
