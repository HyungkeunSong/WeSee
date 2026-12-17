'use client';

import { apiFetch } from '@/lib/api';
import { IS_TOSS, platformHooks } from '@/lib/platform';
import { useState, useEffect, useRef } from 'react';
import { ChevronLeft, Copy, Check, UserPlus, Camera, Share2, Send, Clock } from 'lucide-react';
import Link from 'next/link';
import { markCoupleJoined } from '@/hooks/useCoupleStatus';
import { createClient } from '@/lib/supabase/client';
import { useProfile, useUpdateProfile } from '@/hooks/useProfile';
import { CoupleConnectionGuide } from '@/components/couple-connection-guide';

type InviteMode = 'create' | 'join';

export default function ProfilePage() {
  const supabase = createClient();
  
  const { data: profile, refetch: refetchProfile } = useProfile();
  const updateProfileMutation = useUpdateProfile();
  
  const [coupleStatus, setCoupleStatus] = useState<any>(null);
  const [isLoadingCoupleStatus, setIsLoadingCoupleStatus] = useState(true);
  const [name, setName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [inputInviteCode, setInputInviteCode] = useState('');
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [copySuccess, setCopySuccess] = useState(false);
  const [joinSuccess, setJoinSuccess] = useState(false);
  const [error, setError] = useState('');
  const [inviteMode, setInviteMode] = useState<InviteMode>('create');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setAvatarUrl(profile.avatar_url || '');
    }
  }, [profile]);

  useEffect(() => {
    loadCoupleStatus();
  }, []);

  useEffect(() => {
    if (joinSuccess) {
      const timer = setTimeout(() => {
        loadCoupleStatus();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [joinSuccess]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadAvatarFile(file);
  };

  const uploadAvatarFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setError('5MB보다 작은 사진만 올릴 수 있어요.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      setError('사진 파일만 올릴 수 있어요.');
      return;
    }
    setIsUploadingAvatar(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await apiFetch('/api/profile/upload-avatar', {
        method: 'POST',
        body: formData,
      });
      if (response.ok) {
        const data = await response.json();
        setAvatarUrl(data.avatarUrl);
        await refetchProfile();
      } else {
        const errorData = await response.json();
        setError(errorData.error || '사진을 올리지 못했어요. 다시 시도해 주세요.');
      }
    } catch (err) {
      setError('사진을 올리지 못했어요. 다시 시도해 주세요.');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const loadCoupleStatus = async () => {
    setIsLoadingCoupleStatus(true);
    try {
      const response = await apiFetch('/api/couple/status');
      if (response.ok) {
        const data = await response.json();
        setCoupleStatus(data);
        if (data.inviteCode) {
          setInviteCode(data.inviteCode);
        }
      }
    } catch (error) {
      console.error('커플 상태 로드 오류:', error);
    } finally {
      setIsLoadingCoupleStatus(false);
    }
  };

  const handleSave = async () => {
    setError('');
    try {
      await updateProfileMutation.mutateAsync({
        name,
        avatarUrl,
      });
      await loadCoupleStatus();
      alert('저장했어요');
    } catch (err) {
      setError('저장하지 못했어요. 다시 시도해 주세요.');
    }
  };

  const handleGenerateInviteCode = async () => {
    setIsGenerating(true);
    setError('');
    try {
      const response = await apiFetch('/api/couple/create-invite', {
        method: 'POST',
      });
      if (response.ok) {
        const data = await response.json();
        setInviteCode(data.inviteCode);
        await loadCoupleStatus();
      } else {
        const errorData = await response.json();
        setError(errorData.error || '초대 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      }
    } catch (error) {
      setError('초대 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleShareInviteCode = async () => {
    if (IS_TOSS) {
      // 앱인토스: 토스 공유 링크(intoss://)로 공유. 실패하면 코드만 복사
      try {
        if (platformHooks.shareInvite) return await platformHooks.shareInvite(inviteCode);
      } catch {}
      return handleCopyInviteCode();
    }
    const inviteUrl = `${window.location.origin}/invite/${inviteCode}`;
    const shareText = `같이봄에서 우리 가계부를 같이 봐요.\n아래 링크를 누르거나 초대 코드를 입력해 주세요.\n초대 코드: ${inviteCode}\n${inviteUrl}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: '같이봄 초대', text: shareText, url: inviteUrl });
      } catch (error) {
        if ((error as Error).name !== 'AbortError') await handleCopyInviteCode();
      }
    } else {
      await handleCopyInviteCode();
    }
  };

  const handleCopyInviteCode = async () => {
    try {
      const inviteUrl = `${window.location.origin}/invite/${inviteCode}`;
      const shareText = IS_TOSS
        ? `토스에서 같이봄을 열고 초대 코드를 입력해 주세요.\n초대 코드: ${inviteCode}`
        : `같이봄에서 우리 가계부를 같이 봐요.\n아래 링크를 누르거나 초대 코드를 입력해 주세요.\n초대 코드: ${inviteCode}\n${inviteUrl}`;
      await navigator.clipboard.writeText(shareText);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (error) {
      setError('복사하지 못했어요. 코드를 직접 알려 주세요.');
    }
  };

  const handleJoinCouple = async () => {
    if (!inputInviteCode.trim()) {
      setError('초대 코드를 입력해 주세요.');
      return;
    }
    setError('');
    setIsJoining(true);
    try {
      const response = await apiFetch('/api/couple/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ inviteCode: inputInviteCode.trim() }),
      });
      const data = await response.json();
      if (response.ok) {
        markCoupleJoined();
        setJoinSuccess(true);
        setInputInviteCode('');
        await loadCoupleStatus();
        setTimeout(() => setJoinSuccess(false), 3000);
      } else {
        setError(data.error || '연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      }
    } catch (err) {
      setError('연결하지 못했어요. 인터넷 연결을 확인해 주세요.');
    } finally {
      setIsJoining(false);
    }
  };

  const isConnected = coupleStatus?.connected === true;
  const isPending = coupleStatus?.status === 'pending' && inviteCode && !isConnected;

  return (
    <>
      <CoupleConnectionGuide />
      
      <div className="absolute inset-0 bg-gray-50 flex flex-col overflow-hidden">
        {/* Header */}
        <div 
          className="flex-none bg-white border-b border-gray-100 px-4 py-4 z-10"
          style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top))' }}
        >
          <div className="flex items-center justify-between max-w-lg mx-auto w-full">
            <Link href="/">
              <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <ChevronLeft size={20} className="text-gray-600" />
              </button>
            </Link>
            <h1 className="text-lg font-semibold text-gray-900">내 프로필</h1>
            <div className="w-9"></div>
          </div>
        </div>

        {/* Content - Scrollable 영역 */}
        <div 
          className="flex-1 overflow-y-auto overscroll-contain"
        >
          <div className="max-w-lg mx-auto px-4 py-5 space-y-4">
            {/* 프로필 정보 */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <h2 className="text-lg font-bold text-gray-900 mb-4">프로필</h2>
              
              <div className="mb-5 flex flex-col items-center">
                <div className="relative">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center overflow-hidden">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="프로필" className="w-full h-full object-cover brightness-[0.97] saturate-[0.9]" />
                    ) : (
                      <span className="text-white text-2xl font-semibold">{name?.charAt(0) || '?'}</span>
                    )}
                  </div>
                  <button
                    onClick={async () => {
                      if (IS_TOSS && platformHooks.pickImages) {
                        const [file] = await platformHooks.pickImages(1).catch(() => []);
                        if (file) await uploadAvatarFile(file);
                        return;
                      }
                      fileInputRef.current?.click();
                    }}
                    disabled={isUploadingAvatar}
                    className="absolute bottom-0 right-0 w-7 h-7 bg-gray-800 hover:bg-gray-900 rounded-full flex items-center justify-center shadow-md transition-all"
                  >
                    {isUploadingAvatar ? <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <Camera size={14} className="text-white" />}
                  </button>
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                </div>
              </div>

              <div className="mb-3">
                <label className="block text-sm font-medium text-gray-600 mb-1.5">이름</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#3182F6] outline-none text-gray-900"
                  placeholder="예: 민준"
                  maxLength={20}
                />
              </div>

              {/* 앱인토스 계정은 내부용 이메일이라 표시하지 않음 */}
              {IS_TOSS ? <div className="mb-5" /> : (
              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-600 mb-1.5">이메일</label>
                <input type="email" value={profile?.email || ''} disabled className="w-full px-4 py-3 bg-gray-100 border border-gray-200 rounded-xl text-gray-400" />
              </div>
              )}

              <button
                onClick={handleSave}
                disabled={updateProfileMutation.isPending || isUploadingAvatar}
                className="w-full py-3 bg-[#3182F6] hover:bg-[#1C6DD0] text-white rounded-xl font-medium transition-colors"
              >
                {updateProfileMutation.isPending ? '저장 중…' : '저장'}
              </button>
            </div>

            {/* 배우자와 연결 */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
              <h2 className="text-lg font-bold text-gray-900 mb-4">배우자와 연결</h2>
              
              {isLoadingCoupleStatus ? (
                <div className="flex items-center justify-center py-12"><div className="w-8 h-8 border-3 border-gray-200 border-t-[#3182F6] rounded-full animate-spin"></div></div>
              ) : isConnected ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl">
                    <div className="w-14 h-14 rounded-full bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center flex-shrink-0 overflow-hidden">
                      {coupleStatus.partner?.avatarUrl ? <img src={coupleStatus.partner.avatarUrl} alt="배우자" className="w-full h-full object-cover brightness-[0.97] saturate-[0.9]" /> : <span className="text-white text-xl font-semibold">{coupleStatus.partner?.name?.charAt(0) || '?'}</span>}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-gray-900 truncate">{coupleStatus.partner?.name || '배우자'}</p>
                        <div className="px-2 py-0.5 bg-green-50 rounded-full flex items-center gap-1"><div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div><span className="text-xs font-medium text-green-700">연결됨</span></div>
                      </div>
                      {!IS_TOSS && <p className="text-sm text-gray-500 truncate">{coupleStatus.partner?.email}</p>}
                    </div>
                  </div>
                  <button className="w-full py-2 text-sm text-gray-400 hover:text-red-600 transition-colors" onClick={() => alert('연결 해제는 아직 준비 중이에요.')}>연결 해제</button>
                </div>
              ) : isPending ? (
                <div className="space-y-4">
                  <div className="text-center"><div className="flex items-center justify-center gap-2 text-amber-600 mb-2"><Clock size={16} /><span className="text-sm font-medium">기다리는 중</span></div><p className="text-xs text-gray-500">배우자가 아래 코드를 입력하면 연결돼요</p></div>
                  <div className="bg-gray-50 rounded-xl p-4">
                    <p className="text-2xl font-bold text-gray-900 tracking-wider font-mono text-center mb-4">{inviteCode}</p>
                    <div className="flex gap-2">
                      <button onClick={handleShareInviteCode} className="flex-1 py-3 bg-[#3182F6] hover:bg-[#1C6DD0] text-white rounded-xl font-medium flex items-center justify-center gap-2 text-sm"><Share2 size={16} />보내기</button>
                      <button onClick={handleCopyInviteCode} className={`px-4 py-3 rounded-xl transition-colors ${copySuccess ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-700'}`}>{copySuccess ? <Check size={16} /> : <Copy size={16} />}</button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex border-b border-gray-200">
                    <button onClick={() => setInviteMode('create')} className={`flex-1 py-3 text-sm font-medium border-b-2 ${inviteMode === 'create' ? 'text-[#3182F6] border-[#3182F6]' : 'text-gray-400 border-transparent'}`}>내가 초대하기</button>
                    <button onClick={() => setInviteMode('join')} className={`flex-1 py-3 text-sm font-medium border-b-2 ${inviteMode === 'join' ? 'text-[#3182F6] border-[#3182F6]' : 'text-gray-400 border-transparent'}`}>받은 코드 입력</button>
                  </div>
                  {inviteMode === 'create' ? (
                    <div className="pt-2">
                      {inviteCode ? (
                        <div className="bg-gray-50 rounded-xl p-4 text-center">
                          <p className="text-xl font-bold mb-3">{inviteCode}</p>
                          <button onClick={handleShareInviteCode} className="w-full py-3 bg-[#3182F6] text-white rounded-xl">배우자에게 보내기</button>
                        </div>
                      ) : (
                        <button onClick={handleGenerateInviteCode} className="w-full py-3 bg-[#3182F6] text-white rounded-xl">코드 만들기</button>
                      )}
                    </div>
                  ) : (
                    <div className="pt-2 space-y-3">
                      <input type="text" value={inputInviteCode} onChange={(e) => setInputInviteCode(e.target.value.toUpperCase())} className="w-full px-4 py-3 bg-gray-50 border rounded-xl text-center text-xl font-mono text-gray-900" placeholder="ABC123" maxLength={6} />
                      <button onClick={handleJoinCouple} className="w-full py-3 bg-[#3182F6] text-white rounded-xl">연결하기</button>
                    </div>
                  )}
                </div>
              )}
              {error && <div className="mt-3 text-xs text-red-600 text-center">{error}</div>}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
