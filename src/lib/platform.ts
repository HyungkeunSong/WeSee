/**
 * 웹/앱인토스 빌드 구분.
 * - 웹(Next): NEXT_PUBLIC_PLATFORM이 없어 IS_TOSS=false → 토스 분기는 번들에서 빠지고 기존 동작 그대로
 * - 토스(Vite): define으로 'toss' 주입
 * 공유 코드는 토스 SDK를 직접 import하지 않는다(웹 빌드에 SDK가 없음). 토스 빌드의 main.tsx가
 * 아래 platformHooks를 채워 넣는다.
 */
export const IS_TOSS = process.env.NEXT_PUBLIC_PLATFORM === 'toss'

export interface PlatformHooks {
  /** 라우터 이동 (전체 새로고침 없이) */
  navigate?: (path: string) => void
  /** 세션이 끊겼을 때 다시 인증 */
  reauth?: () => void
  /** 데이터 다시 불러오기 (웹의 페이지 새로고침 대신) */
  reload?: () => void
  /** 커플 초대 공유 (토스 공유 링크) */
  shareInvite?: (inviteCode: string) => Promise<void>
  /** 앨범에서 사진 고르기. null이면 기본 file input 사용 */
  pickImages?: ((maxCount: number) => Promise<File[]>) | null
  /** 이벤트 로그 (토스 Analytics) */
  logEvent?: (type: TrackType, logName: string, params: TrackParams) => void
  /** 세션을 새로 받아 온다 (API가 401일 때) */
  refreshAuth?: () => Promise<void>
}

export type TrackType = 'screen' | 'click' | 'impression' | 'event'
export type TrackParams = Record<string, string | number | boolean | null | undefined>

export const platformHooks: PlatformHooks = {}

/** 인증이 필요할 때: 웹은 로그인 화면, 토스는 식별키로 다시 인증 */
export function goToLogin() {
  if (IS_TOSS && platformHooks.reauth) return platformHooks.reauth()
  window.location.href = '/login'
}

/** 전체 이동: 웹은 기존처럼 페이지 로드, 토스는 라우터 이동 */
export function hardNavigate(path: string) {
  if (IS_TOSS && platformHooks.navigate) return platformHooks.navigate(path)
  window.location.href = path
}

/** 새로고침: 웹은 기존처럼 reload, 토스는 데이터만 다시 불러옴 */
export function reloadPage() {
  if (IS_TOSS && platformHooks.reload) return platformHooks.reload()
  window.location.reload()
}

/**
 * 이벤트 로그. 토스 빌드에서만 토스 Analytics로 보내고 웹에서는 아무것도 하지 않는다.
 * 금액·가맹점·이름 같은 개인 정보는 넣지 않는다 (개수·단계·결과만).
 */
export function track(type: TrackType, logName: string, params: TrackParams = {}) {
  if (!IS_TOSS || !platformHooks.logEvent) return
  try {
    platformHooks.logEvent(type, logName, params)
  } catch {
    // 로그 실패는 무시
  }
}
