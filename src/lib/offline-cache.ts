/**
 * 마지막으로 받은 데이터를 기기(localStorage)에 남겨 두는 캐시.
 * 앱을 다시 열면 이 값을 먼저 보여 주고, 서버 응답이 오면 바꿔 끼운다.
 * 금융 데이터가 기기에 남으므로 로그아웃·인증 만료(401) 때 clearOfflineCache()로 지운다.
 */
const PREFIX = 'wesee:cache:v1:';
const MAX_ENTRIES = 12; // 넘기면 오래 안 본 것부터 지움
const MAX_AGE_MS = 60 * 24 * 60 * 60 * 1000; // 60일 지난 값은 안 씀

interface Entry<T> {
  savedAt: number;
  data: T;
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null; // 사파리 개인 정보 보호 모드 등
  }
}

export function readOfflineCache<T>(key: string): Entry<T> | null {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(PREFIX + key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as Entry<T>;
    if (!entry || typeof entry.savedAt !== 'number' || Date.now() - entry.savedAt > MAX_AGE_MS) {
      s.removeItem(PREFIX + key);
      return null;
    }
    return entry;
  } catch {
    return null;
  }
}

export function writeOfflineCache<T>(key: string, data: T) {
  const s = storage();
  if (!s) return;
  try {
    s.setItem(PREFIX + key, JSON.stringify({ savedAt: Date.now(), data }));
    pruneOfflineCache(s);
  } catch {
    // 용량 초과 등: 캐시는 없어도 되니 무시
  }
}

function pruneOfflineCache(s: Storage) {
  const entries: { key: string; savedAt: number }[] = [];
  for (let i = 0; i < s.length; i++) {
    const key = s.key(i);
    if (!key?.startsWith(PREFIX)) continue;
    try {
      entries.push({ key, savedAt: (JSON.parse(s.getItem(key) ?? '') as Entry<unknown>).savedAt ?? 0 });
    } catch {
      entries.push({ key, savedAt: 0 });
    }
  }
  if (entries.length <= MAX_ENTRIES) return;
  entries
    .sort((a, b) => a.savedAt - b.savedAt)
    .slice(0, entries.length - MAX_ENTRIES)
    .forEach((e) => s.removeItem(e.key));
}

export function clearOfflineCache() {
  const s = storage();
  if (!s) return;
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const key = s.key(i);
    if (key?.startsWith(PREFIX)) keys.push(key);
  }
  keys.forEach((k) => s.removeItem(k));
}
