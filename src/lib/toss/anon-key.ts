import https from 'node:https'
import { TOSS_ANON_KEY_EXCHANGE_URL } from '@/lib/toss/config'

/**
 * 미니앱이 User.createAnonymousKeyAuthCode()로 받은 일회용 코드를 토스 서버에서 anonKey로 교환한다.
 * 토스 파트너 API는 mTLS로만 인증한다. 인증서·키는 Vercel 환경변수(PEM)에서만 읽는다.
 */

export type ExchangeResult =
  | { ok: true; anonKey: string }
  | { ok: false; status: number; resultType?: string; errorCode?: string; reason?: string; retryAfterSeconds?: number }

let agent: https.Agent | null = null
function mtlsAgent(): https.Agent {
  if (agent) return agent
  const pem = (v: string | undefined, name: string) => {
    if (!v) throw new Error(`${name} is not set`)
    return v.replace(/\\n/g, '\n') // 한 줄로 저장된 경우 대비
  }
  agent = new https.Agent({
    cert: pem(process.env.TOSS_MTLS_CERT, 'TOSS_MTLS_CERT'),
    key: pem(process.env.TOSS_MTLS_KEY, 'TOSS_MTLS_KEY'),
    keepAlive: true,
  })
  return agent
}

function postJson(url: string, body: unknown, timeoutMs = 10_000): Promise<{ status: number; json: unknown }> {
  const data = JSON.stringify(body)
  return new Promise((resolve, reject) => {
    const req = https.request(
      url,
      {
        method: 'POST',
        agent: mtlsAgent(),
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) },
        timeout: timeoutMs,
      },
      (res) => {
        let raw = ''
        res.setEncoding('utf8')
        res.on('data', (c) => (raw += c))
        res.on('end', () => {
          let json: unknown = null
          try { json = JSON.parse(raw) } catch { json = { raw: raw.slice(0, 200) } }
          resolve({ status: res.statusCode ?? 0, json })
        })
      }
    )
    req.on('timeout', () => req.destroy(new Error('toss exchange timeout')))
    req.on('error', reject)
    req.end(data)
  })
}

type TossEnvelope = {
  resultType?: string
  success?: { anonKey?: string } | null
  error?: { errorCode?: string; reason?: string; data?: { retryAfterSeconds?: number } } | null
}

export async function exchangeAnonKeyCode(code: string): Promise<ExchangeResult> {
  const { status, json } = await postJson(TOSS_ANON_KEY_EXCHANGE_URL, { code })
  const env = (json ?? {}) as TossEnvelope
  // HTTP 200이어도 resultType이 SUCCESS가 아니면 실패 (4011 코드 무효, 4095 한도 초과)
  if (status === 200 && env.resultType === 'SUCCESS' && typeof env.success?.anonKey === 'string' && env.success.anonKey) {
    return { ok: true, anonKey: env.success.anonKey }
  }
  return {
    ok: false,
    status,
    resultType: env.resultType,
    errorCode: env.error?.errorCode,
    reason: env.error?.reason,
    retryAfterSeconds: env.error?.data?.retryAfterSeconds,
  }
}
