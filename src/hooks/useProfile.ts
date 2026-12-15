import { apiFetch } from '@/lib/api';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { readOfflineCache, writeOfflineCache } from '@/lib/offline-cache';

const PROFILE_CACHE_KEY = 'profile';

export interface Profile {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
  created_at: string;
}

async function fetchProfile(): Promise<Profile | null> {
  const response = await apiFetch('/api/profile');
  
  if (response.status === 401) {
    return null;
  }
  
  if (!response.ok) {
    throw new Error('Failed to fetch profile');
  }
  
  const data = await response.json();
  if (data.profile) writeOfflineCache(PROFILE_CACHE_KEY, data.profile);
  return data.profile;
}

async function updateProfile(updates: { name?: string; avatarUrl?: string }): Promise<Profile> {
  const response = await apiFetch('/api/profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(updates),
  });
  
  if (!response.ok) {
    throw new Error('Failed to update profile');
  }
  
  const data = await response.json();
  return data.profile;
}

export function useProfile() {
  const queryClient = useQueryClient();
  // 다시 열 때 기기에 남겨 둔 프로필을 먼저 쓴다 (토스 빌드의 닉네임 확인 스피너를 건너뜀). 뒤에서 새로 받아 교체
  useEffect(() => {
    if (queryClient.getQueryData(['profile']) !== undefined) return;
    const cached = readOfflineCache<Profile>(PROFILE_CACHE_KEY);
    if (cached) queryClient.setQueryData(['profile'], cached.data, { updatedAt: 0 });
  }, [queryClient]);

  return useQuery({
    queryKey: ['profile'],
    queryFn: fetchProfile,
    staleTime: 10 * 60 * 1000, // 10분 동안 캐시 유지
    gcTime: 30 * 60 * 1000, // 30분 동안 메모리에 보관
    retry: 1,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (data) => {
      // 프로필 데이터 캐시 업데이트
      queryClient.setQueryData(['profile'], data);
      writeOfflineCache(PROFILE_CACHE_KEY, data);
    },
  });
}
