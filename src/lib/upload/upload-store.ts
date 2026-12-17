'use client';

import { apiFetch } from '@/lib/api';
import { goToLogin, track } from '@/lib/platform';
/**
 * 업로드 진행 상태 전역 저장소
 *
 * 업로드 페이지 컴포넌트 안에 상태를 두면 GNB로 다른 탭에 가는 순간 언마운트되어
 * 진행 상황이 사라진다. 모듈 수준 저장소로 빼서 탭을 옮겨도 작업이 이어지고,
 * 어느 화면에서든 진행 상태를 볼 수 있게 한다. (전역 표시: components/upload-status-bar.tsx)
 */

import { useSyncExternalStore } from 'react';
import { compressImage, type CompressedImage } from '@/lib/image-utils';
import { createClient } from '@/lib/supabase/client';
import type { FinancialData } from '@/types/financial';

export const MAX_IMAGES = 6;

export interface PickedImage {
  id: string;
  preview: string;
  compressed: CompressedImage | null;
}

export type UploadPhase =
  | { kind: 'idle' }
  | { kind: 'processing'; step: number }
  /** 캡처에서 달을 못 읽음 → 사용자가 고름 */
  | { kind: 'pickMonth'; message: string }
  /** 그 달에 이미 올린 기록이 있음 → 바꿀지 물음 (읽은 결과를 들고 있음) */
  | { kind: 'confirmOverwrite'; year: number; month: number; data: FinancialData }
  | { kind: 'review'; year: number; month: number; data: FinancialData }
  | { kind: 'done'; year: number; month: number; message: string }
  | { kind: 'error'; message: string };

export interface UploadState {
  images: PickedImage[];
  phase: UploadPhase;
}

let state: UploadState = { images: [], phase: { kind: 'idle' } };
const listeners = new Set<() => void>();
// 업로드가 끝난 캡처 경로 — 달을 골라 다시 요청할 때 다시 올리지 않음
let uploadedPaths: string[] | null = null;

function setState(patch: Partial<UploadState>) {
  if (patch.phase?.kind === 'error' && state.phase.kind !== 'error') {
    track('event', 'upload_fail', { image_count: state.images.length });
  }
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getSnapshot = () => state;
const EMPTY: UploadState = { images: [], phase: { kind: 'idle' } };

export function useUploadStore(): UploadState {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

/* ---------- 네트워크 유틸 ---------- */

/** 화면이 다시 보일 때까지 대기 (백그라운드에서는 iOS가 네트워크를 끊음) */
function waitUntilVisible(): Promise<void> {
  if (document.visibilityState === 'visible') return Promise.resolve();
  return new Promise((resolve) => {
    const onChange = () => {
      if (document.visibilityState === 'visible') {
        document.removeEventListener('visibilitychange', onChange);
        resolve();
      }
    };
    document.addEventListener('visibilitychange', onChange);
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 실패하면 화면이 보일 때 다시 시도 (최대 3회) */
async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      await waitUntilVisible();
      return await fn();
    } catch (e) {
      lastError = e;
      await sleep(800 * (i + 1));
    }
  }
  throw lastError;
}

/** 서버가 분석 결과를 저장했는지 가장 최근 updated_at 변화로 확인 (화면이 보이는 동안 최대 90초) */
async function waitForSave(getUpdatedAt: () => Promise<string | null>, prevUpdatedAt: string | null) {
  let waited = 0;
  while (waited < 90_000) {
    await waitUntilVisible();
    try {
      if ((await getUpdatedAt()) !== prevUpdatedAt) return true;
    } catch {
      // 복귀 직후 네트워크가 아직 안 붙었을 수 있음
    }
    await sleep(2000);
    waited += 2000;
  }
  return false;
}

/** 저장이 끝난 뒤: 토스 합계와 다르면 확인 화면, 같으면 완료 */
function showSaved({ year, month, data }: { year: number; month: number; data: FinancialData }) {
  localStorage.setItem('currentMonth', `${year}-${month}`);
  track('event', 'upload_complete', { image_count: state.images.length, total_matched: data.check?.totalMatched === true });
  if (data.check?.totalMatched !== true) {
    setState({ phase: { kind: 'review', year, month, data } });
    return;
  }
  const total = data.check?.tossTotalShown;
  setState({
    phase: {
      kind: 'done',
      year,
      month,
      message: total != null
        ? `${month}월 캡처로 저장했어요 · 토스 합계 ${new Intl.NumberFormat('ko-KR').format(total)}원과 같아요`
        : `${month}월 캡처로 저장했어요`,
    },
  });
}

/* ---------- 액션 ---------- */

export const uploadActions = {
  addImages(files: File[]) {
    uploadedPaths = null;
    const room = MAX_IMAGES - state.images.length;
    const picked = files.slice(0, room).map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      preview: URL.createObjectURL(file),
    }));
    setState({ images: [...state.images, ...picked.map(({ id, preview }) => ({ id, preview, compressed: null }))] });
    for (const { id, file } of picked) {
      compressImage(file)
        .catch(() => ({ file, originalSize: file.size, compressedSize: file.size, width: 0, height: 0 }))
        .then((compressed) =>
          setState({ images: state.images.map((img) => (img.id === id ? { ...img, compressed } : img)) })
        );
    }
  },

  removeImage(id: string) {
    uploadedPaths = null;
    const target = state.images.find((img) => img.id === id);
    if (target) URL.revokeObjectURL(target.preview);
    setState({ images: state.images.filter((img) => img.id !== id) });
  },

  /** 결과 확인을 마쳤거나 알림을 닫을 때 */
  finish() {
    state.images.forEach((img) => URL.revokeObjectURL(img.preview));
    uploadedPaths = null;
    setState({ images: [], phase: { kind: 'idle' } });
  },

  backToIdle() {
    setState({ phase: { kind: 'idle' } });
  },

  /**
   * 캡처를 올려 읽고 저장한다. 저장할 달은 서버가 캡처에서 읽은 달로 정한다.
   * picked: 달을 못 읽었을 때 사용자가 고른 달
   */
  async start(picked?: { year: number; month: number }) {
    if (state.phase.kind === 'processing') return;
    const step = (n: number) => setState({ phase: { kind: 'processing', step: n } });
    if (!picked) track('click', 'upload_start', { image_count: state.images.length });
    step(1);

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        goToLogin();
        return;
      }

      // 응답을 못 받았을 때(앱 백그라운드 등) 서버가 저장했는지 보려고, 가장 최근에 저장된 기록을 기준으로 삼는다
      const getLatest = async () => {
        const { data } = await supabase
          .from('financial_records')
          .select('updated_at, year, month, data')
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        return data as { updated_at: string; year: number; month: number; data: FinancialData } | null;
      };
      const getUpdatedAt = async () => (await getLatest())?.updated_at ?? null;
      const prevUpdatedAt = await getUpdatedAt();

      const now = new Date();
      const ref = { year: now.getFullYear(), month: now.getMonth() + 1 };

      // 1단계: 비공개 Storage로 직접, 동시에 업로드. 끊기면 화면 복귀 후 자동 재시도
      let paths = uploadedPaths;
      if (!paths) {
        const batch = Date.now();
        try {
          paths = await Promise.all(
            state.images.map(async (img, i) => {
              const path = `${user.id}/${ref.year}/${ref.month}/${batch}_${i}.jpg`;
              await withRetry(async () => {
                const { error } = await supabase.storage
                  .from('financial-images')
                  .upload(path, img.compressed!.file, { contentType: 'image/jpeg', upsert: false });
                // 이전 시도가 실제로는 올라갔는데 응답만 못 받은 경우 → 성공으로 처리
                if (error && !/exists|duplicate/i.test(error.message)) throw new Error(error.message);
              });
              return path;
            })
          );
        } catch (e) {
          console.error('캡처 업로드 실패:', e);
          throw new Error('캡처를 올리지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
        }
        uploadedPaths = paths;
      }

      // 2단계: AI 분석·저장. 서버는 연결이 끊겨도 끝까지 진행한다.
      step(2);
      let res: Response | null = null;
      try {
        res = await apiFetch('/api/process-images', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paths, ref, ...(picked ?? {}) }),
        });
      } catch {
        res = null; // 백그라운드 전환 등으로 응답을 못 받음
      }

      let saved: { year: number; month: number; data: FinancialData } | null = null;
      if (res?.ok) {
        const body = await res.json();
        saved = { year: body.year, month: body.month, data: body.data as FinancialData };
      } else if (res && res.status < 500) {
        const body = await res.json().catch(() => ({}));
        if (body.code === 'MONTH_UNKNOWN') {
          setState({ phase: { kind: 'pickMonth', message: body.error } });
          return;
        }
        uploadedPaths = null; // 서버가 캡처를 지웠으므로 다음엔 다시 업로드
        if (body.code === 'ALREADY_EXISTS') {
          setState({ phase: { kind: 'confirmOverwrite', year: body.year, month: body.month, data: body.data } });
          return;
        }
        throw new Error(body.error || '캡처를 읽지 못했어요. 다시 올려 주세요.');
      } else {
        let message = '읽은 결과를 확인하지 못했어요. 다시 시도해 주세요.';
        if (res) {
          const body = await res.json().catch(() => ({}));
          message = body.error || message;
        }
        step(3);
        const ok = res ? (await getUpdatedAt()) !== prevUpdatedAt : await waitForSave(getUpdatedAt, prevUpdatedAt);
        if (!ok) throw new Error(message);
        const latest = await getLatest();
        saved = latest ? { year: latest.year, month: latest.month, data: latest.data } : null;
      }

      uploadedPaths = null;
      if (saved) showSaved(saved);
      else throw new Error('읽은 결과를 확인하지 못했어요. 다시 시도해 주세요.');
    } catch (err) {
      console.error('업로드 처리 오류:', err);
      setState({ phase: { kind: 'error', message: err instanceof Error ? err.message : '잠시 뒤 다시 시도해 주세요.' } });
    }
  },

  /** 이미 올린 달을 새로 읽은 결과로 바꿈 */
  async confirmOverwrite() {
    const phase = state.phase;
    if (phase.kind !== 'confirmOverwrite') return;
    setState({ phase: { kind: 'processing', step: 3 } });
    try {
      const res = await apiFetch('/api/process-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: { year: phase.year, month: phase.month, data: phase.data } }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || '저장하지 못했어요. 다시 시도해 주세요.');
      showSaved({ year: body.year, month: body.month, data: body.data as FinancialData });
    } catch (err) {
      setState({ phase: { kind: 'error', message: err instanceof Error ? err.message : '저장하지 못했어요. 다시 시도해 주세요.' } });
    }
  },
};
