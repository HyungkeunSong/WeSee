import { RELEASES, type Release } from './version.generated';

export type { Release };
export const CURRENT: Release = RELEASES[0];
export const APP_VERSION = CURRENT.version;
/** 앱 정보 '업데이트 소식'에 보여 줄 메이저 업데이트 (x.0.0) */
export const MAJOR_RELEASES = RELEASES.filter((r) => /^\d+\.0\.0$/.test(r.version));
export const formatReleaseDate = (d: string) => d.replaceAll('-', '.');
