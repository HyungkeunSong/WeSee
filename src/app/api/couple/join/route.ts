/**
 * POST /api/couple/join
 * 
 * 초대 코드로 커플 연결
 */

import { NextRequest, NextResponse } from 'next/server';
import { createClientFromRequest, createServiceRoleClient } from '@/lib/supabase/server';
import { findMyCouple } from '@/lib/couple/find';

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

    const body = await request.json();
    const { inviteCode } = body;

    if (!inviteCode) {
      return NextResponse.json(
        { error: '초대 코드를 입력해 주세요.' },
        { status: 400 }
      );
    }


    // 초대 코드 조회·연결은 서버(관리자 권한)에서만 한다.
    // DB 규칙은 커플 구성원만 커플 행을 보고 고칠 수 있게 막혀 있어서,
    // 외부에서 대기 중인 초대 코드 목록을 보거나 가로챌 수 없다.
    const admin = createServiceRoleClient();

    // 초대 코드로 커플 찾기
    const { data: couple, error: findError } = await admin
      .from('couples')
      .select('*')
      .eq('invite_code', inviteCode.toUpperCase())
      .single();


    if (findError || !couple) {
      console.error('[JOIN] 초대 코드를 찾을 수 없음:', findError);
      return NextResponse.json(
        { error: '없는 코드예요. 6자리를 다시 확인해 주세요.' },
        { status: 404 }
      );
    }

    console.log('[JOIN] 커플 찾기 성공:', couple.id);

    // 자기 자신과 연결하려는 경우
    if (couple.user1_id === user.id) {
      console.log('[JOIN] 자기 자신의 코드 사용 시도');
      return NextResponse.json(
        { error: '내가 만든 코드는 입력할 수 없어요. 배우자가 보낸 코드를 넣어 주세요.' },
        { status: 400 }
      );
    }

    // 커플은 같은 플랫폼끼리만 맺는다 (웹 이메일 계정 ↔ 앱인토스 계정은 연결 불가)
    const { data: providers } = await admin
      .from('profiles')
      .select('id, auth_provider')
      .in('id', [couple.user1_id, user.id]);
    const providerOf = (id: string) => providers?.find((p) => p.id === id)?.auth_provider ?? 'email';
    if (providerOf(couple.user1_id) !== providerOf(user.id)) {
      return NextResponse.json(
        { error: '토스 앱과 웹 계정은 서로 연결할 수 없어요. 같은 곳에서 가입한 배우자의 코드를 넣어 주세요.' },
        { status: 400 }
      );
    }

    // 입력한 사람이 이미 다른 사람과 연결돼 있으면 막는다 (한 사람은 한 커플만)
    const mine = await findMyCouple(admin, user.id);
    if (mine?.status === 'connected') {
      return NextResponse.json(
        { error: '이미 배우자와 연결돼 있어요.' },
        { status: 400 }
      );
    }

    // 이미 연결된 경우
    if (couple.status === 'connected') {
      console.log('[JOIN] 이미 연결된 코드');
      return NextResponse.json(
        { error: '이미 쓴 코드예요. 배우자에게 새 코드를 받아 주세요.' },
        { status: 400 }
      );
    }

    console.log('[JOIN] 커플 업데이트 시작');

    // 커플 연결
    // 아직 대기 중이고 자리가 비어 있을 때만 연결 (동시에 두 명이 들어오는 경우 방지)
    const { data: updateData, error: updateError } = await admin
      .from('couples')
      .update({
        user2_id: user.id,
        status: 'connected',
        connected_at: new Date().toISOString(),
      })
      .eq('id', couple.id)
      .eq('status', 'pending')
      .is('user2_id', null)
      .select('id');


    if (updateError) {
      console.error('[JOIN] 커플 연결 오류:', updateError);
      return NextResponse.json(
        { error: '연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.', detail: updateError.message },
        { status: 500 }
      );
    }

    // 실제로 업데이트되었는지 확인
    if (!updateData || updateData.length === 0) {
      console.error('[JOIN] 업데이트된 행이 없음 (RLS 정책 문제일 수 있음)');
      return NextResponse.json(
        { error: '이미 쓴 코드예요. 배우자에게 새 코드를 받아 주세요.' },
        { status: 409 }
      );
    }

    console.log('[JOIN] 커플 연결 완료');

    // 두 사람이 각자 만들어 둔 대기 중 초대 코드는 이제 쓸 일이 없다. 남겨 두면 그 코드로
    // 제3자가 연결되거나 상태 조회가 헷갈리므로 정리한다. 실패해도 연결 자체는 성공이다.
    const { error: cleanupError } = await admin
      .from('couples')
      .delete()
      .eq('status', 'pending')
      .in('user1_id', [couple.user1_id, user.id]);
    if (cleanupError) console.error('[JOIN] 대기 초대 정리 실패:', cleanupError);

    return NextResponse.json({
      success: true,
      message: '연결됐어요!',
    });
  } catch (error) {
    console.error('커플 연결 오류:', error);
    return NextResponse.json(
      { error: '잠시 뒤 다시 시도해 주세요.' },
      { status: 500 }
    );
  }
}
