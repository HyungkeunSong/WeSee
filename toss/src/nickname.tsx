/**
 * 첫 진입 닉네임 입력. 토스 계정은 이름이 없어서 커플 화면·캘린더에 표시할 이름을 받는다.
 * 앱인토스는 진입 즉시 바텀시트를 금지하므로 일반 화면 안의 입력칸으로 받는다.
 */
import { useState } from 'react';
import { useUpdateProfile } from '@/hooks/useProfile';
import { track } from '@/lib/platform';

export function NicknameScreen() {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const update = useUpdateProfile();
  const trimmed = name.trim();

  const submit = async () => {
    if (!trimmed || update.isPending) return;
    setError('');
    try {
      await update.mutateAsync({ name: trimmed });
      track('event', 'nickname_saved');
    } catch {
      track('event', 'nickname_save_fail');
      setError('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  return (
    <div className="fixed inset-0 flex flex-col bg-white px-6" style={{ paddingBottom: 'calc(24px + var(--nav-safe-bottom))' }}>
      <div className="flex-1 pt-16">
        <h1 className="text-2xl font-bold text-gray-900 leading-snug">
          같이봄에서 쓸
          <br />
          이름을 알려주세요
        </h1>
        <p className="mt-3 text-sm text-gray-500">배우자와 연결하면 캘린더에 이 이름으로 보여요.</p>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && submit()}
          maxLength={20}
          placeholder="예: 민준"
          className="mt-8 w-full border-b-2 border-gray-200 py-3 text-xl text-gray-900 outline-none focus:border-[#3182F6]"
        />
        {error && <p className="mt-3 text-sm text-red-500">{error}</p>}
      </div>
      <button
        onClick={submit}
        disabled={!trimmed || update.isPending}
        className="w-full rounded-2xl bg-[#3182F6] py-4 text-base font-semibold text-white disabled:bg-gray-200 disabled:text-gray-400"
      >
        {update.isPending ? '저장 중…' : '시작하기'}
      </button>
    </div>
  );
}
