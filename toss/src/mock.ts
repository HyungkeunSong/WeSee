/**
 * 개발용 인증 우회 (npm run dev 에서 ?mock 붙여 열 때만).
 * 토스 앱 밖에서는 식별키 인증을 할 수 없어서, /api/* 요청을 가짜 데이터로 응답한다.
 * 모든 숫자는 가짜. import.meta.env.DEV 분기라 운영 번들에는 들어가지 않는다.
 *   ?mock            : 닉네임 없음 + 커플 미연결 (첫 진입)
 *   ?mock=connected  : 닉네임 있음 + 커플 연결 + 이번 달 가짜 기록
 *   ?mock=invite     : 닉네임 있음 + 미연결. 초대 코드를 만들면 8초 뒤 배우자가 입력한 것처럼 연결
 */
export function installMock(mode: string) {
  const connected = mode === 'connected';
  const named = connected || mode === 'invite';
  const now = new Date();
  const state = {
    profile: { id: 'mock-me', email: 'mock@toss.gachibom.local', name: named ? '민준' : null, avatar_url: null as string | null, auth_provider: 'toss' },
    connected,
    inviteCode: connected ? 'AB12CD' : null as string | null,
  };
  const day = (d: number, expense: number, income = 0) => [String(d), { income, expense }] as const;
  const daily = Object.fromEntries([day(1, 12000), day(3, 45300), day(5, 8900), day(8, 61000, 2500000), day(12, 23400), day(15, 9800)]);
  const totalExpense = Object.values(daily).reduce((s, d) => s + d.expense, 0);
  const data = {
    summary: { totalIncome: 2500000, totalExpense, netIncome: 2500000 - totalExpense },
    dailyTransactions: daily,
    categoryAnalysis: { 식비: { amount: 90000, percentage: 56 }, 쇼핑: { amount: 41400, percentage: 26 }, '카페·간식': { amount: 29000, percentage: 18 } },
    uploadedAt: now.toISOString(),
    recognitionMethod: 'gpt-vision',
  };

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const realFetch = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    if (!url.pathname.startsWith('/api/')) return realFetch(input, init);
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : {};
    await new Promise((r) => setTimeout(r, 200));
    switch (url.pathname) {
      case '/api/profile':
        if (method === 'PUT') Object.assign(state.profile, body.name !== undefined ? { name: body.name } : {});
        return json({ success: true, profile: state.profile });
      case '/api/couple/status':
        return json({
          connected: state.connected,
          inviteCode: state.inviteCode,
          status: state.connected ? 'connected' : state.inviteCode ? 'pending' : null,
          partner: state.connected ? { id: 'mock-partner', name: '서연', email: null, avatarUrl: null } : null,
        });
      case '/api/couple/create-invite':
        state.inviteCode ??= 'XY34ZW';
        if (mode === 'invite' && !state.connected) setTimeout(() => (state.connected = true), 8000);
        return json({ success: true, inviteCode: state.inviteCode, status: 'pending' });
      case '/api/couple/join':
        state.connected = true;
        return json({ success: true });
      case '/api/financial-records/available-months':
        return json({ availableMonths: state.connected ? [`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`] : [] });
      case '/api/financial-records': {
        if (!state.connected) return json({ error: '커플 연결이 필요합니다.' }, 403);
        const y = Number(url.searchParams.get('year')), m = Number(url.searchParams.get('month'));
        const isThisMonth = y === now.getFullYear() && m === now.getMonth() + 1;
        return json({
          // 실제 API(mergeCoupleData)는 기록 없는 달에 null이 아닌 빈 구조를 준다
          combinedData: isThisMonth
            ? data
            : { summary: { totalIncome: 0, totalExpense: 0, netIncome: 0 }, dailyTransactions: {}, categoryAnalysis: {} },
          individuals: isThisMonth ? { 'mock-me': { userName: '민준', data } } : {},
          year: y,
          month: m,
        });
      }
      default:
        return json({ error: 'mock: 지원하지 않는 경로' }, 404);
    }
  };
}
