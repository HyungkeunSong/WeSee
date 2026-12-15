import { IS_TOSS, platformHooks } from '@/lib/platform';

/**
 * 초대 보내기. 공유 시트를 띄우고, 안 되면 초대 문구를 복사한다.
 * - 토스: 토스 공유 링크(intoss://)
 * - 웹: 초대 링크(/invite/CODE). 링크를 누르면 코드가 미리 채워진 화면으로 간다
 * @returns 'shared' | 'copied' | 'cancelled' | 'failed'
 */
export async function sendInvite(inviteCode: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  if (IS_TOSS && platformHooks.shareInvite) {
    try {
      await platformHooks.shareInvite(inviteCode);
      return 'shared';
    } catch {
      return copyInvite(inviteCode);
    }
  }

  const url = `${window.location.origin}/invite/${inviteCode}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: '같이봄 초대', text: inviteText(inviteCode), url });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  return copyInvite(inviteCode);
}

export function inviteText(inviteCode: string) {
  if (IS_TOSS) return `토스에서 같이봄을 열고 초대 코드를 입력해 주세요.\n초대 코드: ${inviteCode}`;
  return `같이봄에서 우리 가계부를 같이 봐요.\n아래 링크를 누르거나 초대 코드를 입력해 주세요.\n초대 코드: ${inviteCode}\n${window.location.origin}/invite/${inviteCode}`;
}

export async function copyInvite(inviteCode: string): Promise<'copied' | 'failed'> {
  const text = inviteText(inviteCode);
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
}
