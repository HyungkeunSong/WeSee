/**
 * 공유 화면 코드가 쓰는 플랫폼 기능(@/lib/platform의 platformHooks)을 토스 SDK로 채운다.
 */
import {
  Analytics,
  Environment,
  SafeAreaInsets,
  fetchAlbumItems,
  getTossShareLink,
  share,
} from '@apps-in-toss/web-framework';
import { platformHooks } from '@/lib/platform';
import { TOSS_APP_NAME } from '@/lib/toss/config';
import { ensureSession } from './auth';

const safe = <T,>(fn: () => T): T | undefined => {
  try {
    return fn();
  } catch {
    return undefined;
  }
};

/** 하단 GNB 여백: 토스가 알려주는 safe area. 기존 PWA 보정(data-short-viewport)은 토스 빌드에 없음 */
export function applySafeArea() {
  const set = (bottom: number) =>
    document.documentElement.style.setProperty('--nav-safe-bottom', `${Math.max(0, bottom)}px`);
  const initial = safe(() => SafeAreaInsets.get());
  if (initial) set(initial.bottom);
  safe(() => SafeAreaInsets.subscribe({ onEvent: (insets) => set(insets.bottom) }));
}

async function dataUriToFile(dataUri: string, name: string): Promise<File> {
  const url = dataUri.startsWith('data:') ? dataUri : `data:image/jpeg;base64,${dataUri}`;
  const blob = await (await fetch(url)).blob();
  return new File([blob], name, { type: blob.type || 'image/jpeg' });
}

export function installPlatformHooks() {
  platformHooks.refreshAuth = () => ensureSession(true);
  platformHooks.logEvent = (type, logName, params) => {
    const p = { log_name: logName, ...params };
    const sent =
      type === 'screen' ? Analytics.screen(p)
      : type === 'click' ? Analytics.click(p)
      : type === 'impression' ? Analytics.impression(p)
      : Analytics.log({ log_name: logName, log_type: 'event', params });
    void sent?.catch(() => {});
  };

  platformHooks.shareInvite = async (inviteCode) => {
    const link = await getTossShareLink(`intoss://${TOSS_APP_NAME}/invite?code=${encodeURIComponent(inviteCode)}`);
    await share({ message: `같이봄에서 우리 가계부를 같이 봐요.\n초대 코드: ${inviteCode}\n${link}` });
  };

  // 앨범 API를 쓸 수 있는 토스 앱에서만. 아니면(로컬 브라우저 등) 기본 file input
  const albumSupported = safe(() => fetchAlbumItems.isSupported()) === true;
  platformHooks.pickImages = albumSupported
    ? async (maxCount) => {
        const items = await fetchAlbumItems({ maxCount, maxWidth: 1440, base64: true });
        return Promise.all(items.map((it, i) => dataUriToFile(it.dataUri, `album_${Date.now()}_${i}.jpg`)));
      }
    : null;
}

/** 초대 링크(intoss://gachibom/invite?code=...)로 들어온 경우 초대 코드 */
export function initialInviteCode(): string | null {
  const url = safe(() => Environment.initialURL);
  if (!url) return null;
  const m = url.match(/\/invite\b[^?#]*\?([^#]*)/);
  if (!m) return null;
  return new URLSearchParams(m[1]).get('code');
}
