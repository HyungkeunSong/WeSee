/**
 * GET /api/financial-records/available-months
 * 
 * 데이터가 있는 월 목록을 반환 (최근 24개월)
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

    // couple_id 조회
    const { data: coupleData, error: coupleError } = await supabase
      .from('couples')
      .select('id')
      .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
      .eq('status', 'connected')
      .single();

    if (coupleError || !coupleData) {
      return NextResponse.json(
        { error: '배우자와 먼저 연결해 주세요.' },
        { status: 403 }
      );
    }

    // 데이터가 있는 년/월 목록 조회 (최근 2년)
    const { data: records, error: recordsError } = await supabase
      .from('financial_records')
      .select('year, month')
      .eq('couple_id', coupleData.id)
      .order('year', { ascending: false })
      .order('month', { ascending: false });

    if (recordsError) {
      console.error('재무 기록 조회 오류:', recordsError);
      return NextResponse.json(
        { error: '불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.' },
        { status: 500 }
      );
    }

    // 중복 제거 및 "YYYY-MM" 형식으로 변환
    const availableMonths = Array.from(
      new Set(
        (records || []).map(r => `${r.year}-${String(r.month).padStart(2, '0')}`)
      )
    );

    return NextResponse.json({ availableMonths });
  } catch (error) {
    console.error('월 목록 조회 오류:', error);
    return NextResponse.json(
      { error: '잠시 뒤 다시 시도해 주세요.' },
      { status: 500 }
    );
  }
}
