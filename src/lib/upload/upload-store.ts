'use client';

import { apiFetch } from '@/lib/api';
import { goToLogin } from '@/lib/platform';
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
  | { kind: 'processing'; step: number; year: number; month: number }
  | { kind: 'monthMismatch'; readMonth: number; message: string }
  | { kind: 'review'; year: number; month: number; data: FinancialData }
  | { kind: 'done'; year: number; month: number; message: string }
  | { kind: 'error'; message: string };

export interface UploadState {
  images: PickedImage[];
  selectedMonth: Date | null; // null이면 페이지가 기본값(저장된 월/오늘)을 정함
  phase: UploadPhase;
}

let state: UploadState = { images: [], selectedMonth: null, phase: { kind: 'idle' } };
const listeners = new Set<() => void>();
// 업로드가 끝난 캡처 경로 — 월만 바꿔 재시도할 때 다시 올리지 않음
let uploadedPaths: string[] | null = null;

function setState(patch: Partial<UploadState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const getSnapshot = () => state;
const EMPTY: UploadState = { images: [], selectedMonth: null, phase: { kind: 'idle' } };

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

/** 서버가 분석 결과를 저장했는지 updated_at 변화로 확인 (화면이 보이는 동안 최대 90초) */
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

/* ---------- 액션 ---------- */

export const uploadActions = {
  setSelectedMonth(month: Date) {
    setState({ selectedMonth: month });
  },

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

  async start(targetMonth: Date) {
    if (state.phase.kind === 'processing') return;

    const year = targetMonth.getFullYear();
    const month = targetMonth.getMonth() + 1;
    const step = (n: number) => setState({ phase: { kind: 'processing', step: n, year, month } });
    step(1);

    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        goToLogin();
        return;
      }

      const getRecord = async () => {
        const { data } = await supabase
          .from('financial_records')
          .select('updated_at, data')
          .eq('user_id', user.id)
          .eq('year', year)
          .eq('month', month)
          .maybeSingle();
        return data as { updated_at: string; data: FinancialData } | null;
      };
      const getUpdatedAt = async () => (await getRecord())?.updated_at ?? null;
      const prevUpdatedAt = await getUpdatedAt();

      // 1단계: 비공개 Storage로 직접, 동시에 업로드. 끊기면 화면 복귀 후 자동 재시도
      let paths = uploadedPaths;
      if (!paths) {
        const batch = Date.now();
        try {
          paths = await Promise.all(
            state.images.map(async (img, i) => {
              const path = `${user.id}/${year}/${month}/${batch}_${i}.jpg`;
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
          body: JSON.stringify({ paths, year, month }),
        });
      } catch {
        res = null; // 백그라운드 전환 등으로 응답을 못 받음
      }

      let saved: FinancialData | null = null;
      if (res?.ok) {
        saved = (await res.json()).data as FinancialData;
      } else if (res && res.status < 500) {
        const body = await res.json().catch(() => ({}));
        if (body.code === 'MONTH_MISMATCH') {
          setState({ phase: { kind: 'monthMismatch', readMonth: body.readMonth, message: body.error } });
          return;
        }
        uploadedPaths = null; // 서버가 캡처를 지웠으므로 다음엔 다시 업로드
        throw new Error(body.error || '캡처를 읽지 못했어요. 다시 올려 주세요.');
      } else {
        let message = '분석 결과를 확인하지 못했어요. 다시 시도해 주세요.';
        if (res) {
          const body = await res.json().catch(() => ({}));
          message = body.error || message;
        }
        step(3);
        const ok = res ? (await getUpdatedAt()) !== prevUpdatedAt : await waitForSave(getUpdatedAt, prevUpdatedAt);
        if (!ok) throw new Error(message);
        saved = (await getRecord())?.data ?? null;
      }

      uploadedPaths = null;
      localStorage.setItem('currentMonth', `${year}-${month}`);

      if (saved && saved.check?.totalMatched !== true) {
        setState({ selectedMonth: targetMonth, phase: { kind: 'review', year, month, data: saved } });
      } else {
        const total = saved?.check?.tossTotalShown;
        setState({
          selectedMonth: targetMonth,
          phase: {
            kind: 'done',
            year,
            month,
            message: total != null
              ? `${month}월을 저장했어요 · 토스 합계 ${new Intl.NumberFormat('ko-KR').format(total)}원과 같아요`
              : `${month}월을 저장했어요`,
          },
        });
      }
    } catch (err) {
      console.error('업로드 처리 오류:', err);
      setState({ phase: { kind: 'error', message: err instanceof Error ? err.message : '잠시 뒤 다시 시도해 주세요.' } });
    }
  },
};
