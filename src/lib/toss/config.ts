/**
 * 앱인토스 설정. appName은 아직 미정이라 임시값 — 여기 한 곳만 바꾸면 된다.
 * 콘솔에서 appName을 확정하면 이 값을 바꾸고 배포한다.
 */
export const TOSS_APP_NAME = 'gachibom'

/** 앱인토스 미니앱이 실행되는 출처. API CORS 허용 목록으로 쓴다. */
export const TOSS_ALLOWED_ORIGINS = [
  `https://${TOSS_APP_NAME}.apps.tossmini.com`, // 출시본
  `https://${TOSS_APP_NAME}.private-apps.tossmini.com`, // QR 테스트본
]

/** 토스 사용자 내부 계정 이메일 도메인 (실제 메일 아님) */
export const TOSS_EMAIL_DOMAIN = `toss.${TOSS_APP_NAME}.local`

/** 사용자 식별키 인증 코드 교환 API (mTLS) */
export const TOSS_ANON_KEY_EXCHANGE_URL =
  'https://apps-in-toss-api.toss.im/api-partner/v1/apps-in-toss/users/anon-key/exchange'
