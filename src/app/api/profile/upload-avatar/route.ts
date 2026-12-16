/**
 * POST /api/profile/upload-avatar
 * 
 * 프로필 이미지 업로드
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClientFromRequest } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClientFromRequest(request);

    // 인증 확인
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json(
        { error: '다시 로그인해 주세요.' },
        { status: 401 }
      );
    }

    // FormData에서 파일 추출
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: '사진을 골라 주세요.' },
        { status: 400 }
      );
    }

    // 파일 확장자 추출
    const fileExt = file.name.split('.').pop();
    const timestamp = Date.now();
    
    // 파일 경로: avatars 버킷 / {user_id}/{timestamp}.{ext}
    const filePath = `${user.id}/${timestamp}.${fileExt}`;

    // File을 ArrayBuffer로 변환
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Supabase Storage에 업로드
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(filePath, buffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      console.error('Storage 업로드 오류:', uploadError);
      return NextResponse.json(
        { 
          error: '사진을 올리지 못했어요. 다시 시도해 주세요.',
          details: uploadError.message 
        },
        { status: 500 }
      );
    }

    // Public URL 생성
    const { data: { publicUrl } } = supabase.storage
      .from('avatars')
      .getPublicUrl(filePath);

    // 프로필에 avatar_url 업데이트
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl })
      .eq('id', user.id);

    if (updateError) {
      console.error('프로필 업데이트 오류:', updateError);
      return NextResponse.json(
        { error: '저장하지 못했어요. 다시 시도해 주세요.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      avatarUrl: publicUrl,
    });
  } catch (error) {
    console.error('프로필 이미지 업로드 오류:', error);
    return NextResponse.json(
      { error: '잠시 뒤 다시 시도해 주세요.' },
      { status: 500 }
    );
  }
}
