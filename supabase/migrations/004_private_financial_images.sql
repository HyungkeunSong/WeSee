-- ============================================
-- 재무 캡처 비공개 전환 + 아바타 버킷 분리
--
-- 배경: 003에서 프로필 사진 때문에 financial-images 버킷을 public으로 바꿔
--       토스 캡처도 URL만 알면 로그인 없이 열람 가능했음.
-- 적용: Supabase 대시보드 > SQL Editor에서 전체 실행
-- ============================================

-- 1. 아바타 전용 public 버킷
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Avatar upload own folder" ON storage.objects;
DROP POLICY IF EXISTS "Avatar update own folder" ON storage.objects;
DROP POLICY IF EXISTS "Avatar delete own folder" ON storage.objects;

-- 경로: avatars/{user_id}/{timestamp}.{ext}
CREATE POLICY "Avatar upload own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'avatars' AND auth.uid()::TEXT = (storage.foldername(name))[1]);

CREATE POLICY "Avatar update own folder"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'avatars' AND auth.uid()::TEXT = (storage.foldername(name))[1]);

CREATE POLICY "Avatar delete own folder"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'avatars' AND auth.uid()::TEXT = (storage.foldername(name))[1]);

-- 2. financial-images: 비공개 + 본인 폴더만
UPDATE storage.buckets SET public = false WHERE id = 'financial-images';

DROP POLICY IF EXISTS "Users can upload own images" ON storage.objects;
DROP POLICY IF EXISTS "Users can view own images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete own images" ON storage.objects;

-- 경로: financial-images/{user_id}/{year}/{month}/{file}
CREATE POLICY "Users can upload own images"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'financial-images' AND auth.uid()::TEXT = (storage.foldername(name))[1]);

CREATE POLICY "Users can view own images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'financial-images' AND auth.uid()::TEXT = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete own images"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'financial-images' AND auth.uid()::TEXT = (storage.foldername(name))[1]);

-- 3. 예전 financial-images/avatars/... 를 가리키는 프로필 사진은 더 이상 열리지 않으므로 비움
--    (프로필 화면에서 다시 올리면 avatars 버킷에 저장됨)
UPDATE public.profiles
SET avatar_url = NULL
WHERE avatar_url LIKE '%/financial-images/avatars/%';

