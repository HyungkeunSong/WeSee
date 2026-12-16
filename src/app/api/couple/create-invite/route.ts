/**
 * POST /api/couple/create-invite
 * 
 * 초대 코드 생성
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClientFromRequest } from '@/lib/supabase/server';
import { findMyCouple } from '@/lib/couple/find';

export async function POST(request: NextRequest) {
  try {
    console.log('[1/5] 초대 코드 생성 시작');
    const supabase = await createClientFromRequest(request);

    // 인증 확인
    console.log('[2/5] 사용자 인증 확인 중...');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      console.error('[2/5] 인증 실패:', authError);
      return NextResponse.json(
        { error: '다시 로그인해 주세요.' },
        { status: 401 }
      );
    }
    console.log('[2/5] 사용자 인증 성공:', user.id);

    // 이미 커플이 있는지 확인
    console.log('[3/5] 기존 커플 존재 여부 확인 중...');
    // 기존 행이 여러 개여도(예전 중복 생성분) 연결된 행 → 최근 대기 행 순으로 하나를 돌려준다.
    // 예전엔 .single()이 여러 행에서 실패해 누를 때마다 새 코드가 생겼다.
    const existingCouple = await findMyCouple(supabase, user.id);

    if (existingCouple) {
      console.log('[3/5] 기존 커플 발견, 초대 코드 반환:', existingCouple.invite_code);
      // 이미 커플이 있으면 해당 초대코드 반환
      return NextResponse.json({
        success: true,
        inviteCode: existingCouple.invite_code,
        status: existingCouple.status,
      });
    }
    console.log('[3/5] 기존 커플 없음, 새로 생성 필요');

    // 새 초대 코드 생성
    console.log('[4/5] RPC 함수로 초대 코드 생성 중...');
    const { data: inviteCodeData, error: inviteError } = await supabase
      .rpc('generate_invite_code');

    if (inviteError) {
      console.error('[4/5] RPC 초대 코드 생성 오류:', inviteError);
      return NextResponse.json(
        { error: '초대 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.', detail: inviteError.message },
        { status: 500 }
      );
    }

    const inviteCode = inviteCodeData;
    console.log('[4/5] 초대 코드 생성 성공:', inviteCode);

    // couples 테이블에 삽입
    console.log('[5/5] couples 테이블에 삽입 중...');
    const { data: coupleData, error: coupleError } = await supabase
      .from('couples')
      .insert({
        user1_id: user.id,
        invite_code: inviteCode,
        status: 'pending',
      })
      .select()
      .single();

    if (coupleError) {
      console.error('[5/5] 커플 생성 오류:', coupleError);
      return NextResponse.json(
        { error: '초대 코드를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.', detail: coupleError.message },
        { status: 500 }
      );
    }

    console.log('[5/5] 커플 생성 완료:', coupleData);

    return NextResponse.json({
      success: true,
      inviteCode: coupleData.invite_code,
      status: coupleData.status,
    });
  } catch (error) {
    console.error('[ERROR] 초대 코드 생성 중 예외 발생:', error);
    return NextResponse.json(
      { error: '잠시 뒤 다시 시도해 주세요.', detail: String(error) },
      { status: 500 }
    );
  }
}
