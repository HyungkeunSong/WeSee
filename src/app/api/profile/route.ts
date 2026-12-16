/**
 * GET/PUT /api/profile
 * 
 * 프로필 조회 및 업데이트
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClientFromRequest } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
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

    // 프로필 조회
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (profileError) {
      console.error('프로필 조회 오류:', profileError);
      return NextResponse.json(
        { error: '프로필을 불러오지 못했어요.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      profile,
    });
  } catch (error) {
    console.error('프로필 조회 오류:', error);
    return NextResponse.json(
      { error: '잠시 뒤 다시 시도해 주세요.' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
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

    const body = await request.json();
    const { name, avatarUrl } = body;

    // 프로필 업데이트
    const updateData: any = {};
    if (name !== undefined) updateData.name = name;
    if (avatarUrl !== undefined) updateData.avatar_url = avatarUrl;

    const { data: profile, error: updateError } = await supabase
      .from('profiles')
      .update(updateData)
      .eq('id', user.id)
      .select()
      .single();

    if (updateError) {
      console.error('프로필 업데이트 오류:', updateError);
      return NextResponse.json(
        { error: '저장하지 못했어요. 다시 시도해 주세요.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      profile,
    });
  } catch (error) {
    console.error('프로필 업데이트 오류:', error);
    return NextResponse.json(
      { error: '잠시 뒤 다시 시도해 주세요.' },
      { status: 500 }
    );
  }
}
