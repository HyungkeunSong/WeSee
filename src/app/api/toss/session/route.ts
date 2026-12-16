/**
 * POST /api/toss/session  { code }
 *
 * 앱인토스 미니앱 로그인. 로그인 화면 없이 토스 사용자 식별키로 Supabase 세션을 발급한다.
 * 1. 미니앱이 보낸 일회용 code를 토스 서버에서 anonKey로 교환 (mTLS)
 *    - 클라이언트가 보낸 anonKey는 받지 않는다. 교환 API 응답만 신뢰한다.
 * 2. anonKey 해시로 만든 내부 이메일로 사용자를 찾고, 없으면 만든다
 * 3. generateLink(magiclink) → verifyOtp로 세션 발급 (메일은 나가지 않음)
 * 응답: { access_token, refresh_token, expires_in, expires_at, user_id, is_new }
 */

import crypto from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createServiceRoleClient } from '@/lib/supabase/server'
import { exchangeAnonKeyCode } from '@/lib/toss/anon-key'
import { TOSS_EMAIL_DOMAIN } from '@/lib/toss/config'

export const runtime = 'nodejs'

function fail(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error, ...extra }, { status })
}

function tossEmail(anonKey: string) {
  const h = crypto.createHash('sha256').update(anonKey).digest('hex').slice(0, 32)
  return `${h}@${TOSS_EMAIL_DOMAIN}`
}

export async function POST(request: NextRequest) {
  let code: unknown
  try {
    ;({ code } = await request.json())
  } catch {
    return fail(400, '다시 시도해 주세요.')
  }
  if (typeof code !== 'string' || !code || code.length > 512) return fail(400, '토스 로그인을 다시 해 주세요.')

  // 1. 코드 → anonKey
  let exchanged
  try {
    exchanged = await exchangeAnonKeyCode(code)
  } catch (e) {
    console.error('[TOSS] 교환 API 호출 실패:', e instanceof Error ? e.message : e)
    return fail(502, '토스 로그인에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  }
  if (!exchanged.ok) {
    console.warn('[TOSS] 코드 교환 실패:', exchanged)
    const rateLimited = exchanged.errorCode === '4095'
    return fail(rateLimited ? 429 : 401, rateLimited ? '잠시 뒤 다시 시도해 주세요.' : '토스 로그인을 하지 못했어요. 다시 시도해 주세요.', {
      tossResultType: exchanged.resultType,
      tossErrorCode: exchanged.errorCode,
      ...(exchanged.retryAfterSeconds ? { retryAfterSeconds: exchanged.retryAfterSeconds } : {}),
    })
  }

  const admin = createServiceRoleClient()
  const email = tossEmail(exchanged.anonKey)

  // 2. 사용자 찾기 / 만들기 (profiles.email은 가입 트리거가 채움)
  const findUserId = async () => {
    const { data } = await admin.from('profiles').select('id').eq('email', email).maybeSingle()
    return data?.id as string | undefined
  }
  let userId = await findUserId()
  let isNew = false
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true })
    if (error || !data.user) {
      // 동시에 첫 진입한 요청이 먼저 만들었을 수 있음
      userId = await findUserId()
      if (!userId) {
        console.error('[TOSS] 사용자 생성 실패:', error?.message)
        return fail(500, '계정을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.')
      }
    } else {
      userId = data.user.id
      isNew = true
      const { error: pe } = await admin.from('profiles').update({ auth_provider: 'toss' }).eq('id', userId)
      if (pe) console.error('[TOSS] auth_provider 기록 실패:', pe.message)
    }
  }

  // 3. 세션 발급: 서버에서 매직링크 토큰을 만들어 바로 교환
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  const tokenHash = link?.properties?.hashed_token
  if (linkError || !tokenHash) {
    console.error('[TOSS] generateLink 실패:', linkError?.message)
    return fail(500, '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  }
  const anon = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: otp, error: otpError } = await anon.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' })
  const session = otp?.session
  if (otpError || !session || session.user.id !== userId) {
    console.error('[TOSS] verifyOtp 실패:', otpError?.message)
    return fail(500, '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.')
  }

  return NextResponse.json({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_in: session.expires_in,
    expires_at: session.expires_at,
    user_id: userId,
    is_new: isNew,
  })
}
