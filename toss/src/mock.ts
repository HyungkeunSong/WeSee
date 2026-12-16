/**
 * 개발용 인증 우회 (npm run dev 에서 ?mock 붙여 열 때만).
 * 토스 앱 밖에서는 식별키 인증을 할 수 없어서, /api/* 요청을 가짜 데이터로 응답한다.
 * 모든 숫자는 가짜. import.meta.env.DEV 분기라 운영 번들에는 들어가지 않는다.
 *   ?mock            : 닉네임 없음 + 커플 미연결 (첫 진입)
 *   ?mock=connected  : 닉네임 있음 + 커플 연결 + 14개월 가짜 기록 (민준·서연)
 *                      &months=N 으로 기록 개월 수를 바꾼다 (월별로 보기 데이터 양별 확인용)
 *                      3달 전은 서연만 미업로드, 4달 전은 둘 다 미업로드
 *   ?mock=invite     : 닉네임 있음 + 미연결. 초대 코드를 만들면 8초 뒤 배우자가 입력한 것처럼 연결
 */
export function installMock(mode: string) {
  const connected = mode === 'connected';
  const named = connected || mode === 'invite';
  const now = new Date();
  const state = {
    profile: { id: 'mock-me', email: 'mock@toss.gachibom.local', name: named ? '민준' : null, avatar_url: (new URLSearchParams(location.search).has('avatars') ? '/guide/capture-guide-poster.webp' : null) as string | null, auth_provider: 'toss' },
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

  // 월별 가짜 기록: 사람·달마다 고정된 값 (새로고침해도 같다)
  const ME = 'mock-me', PARTNER = 'mock-partner';
  const monthsBack = Math.max(1, Number(new URLSearchParams(location.search).get('months')) || 14);
  const key = (y: number, m: number) => `${y}-${String(m).padStart(2, '0')}`;
  const thisKey = key(now.getFullYear(), now.getMonth() + 1);
  const ago = (n: number) => { const d = new Date(now.getFullYear(), now.getMonth() - n, 1); return key(d.getFullYear(), d.getMonth() + 1); };
  const BASE: Record<string, [string, number][]> = {
    [ME]: [['식비', 620000], ['쇼핑', 280000], ['카페·간식', 150000], ['교통·자동차', 130000], ['주거·통신', 95000], ['생활', 70000], ['카드대금', 400000], ['이체', 150000]],
    [PARTNER]: [['식비', 540000], ['쇼핑', 330000], ['카페·간식', 170000], ['교통·자동차', 90000], ['미용', 80000], ['생활', 60000], ['카드대금', 300000]],
  };
  const INCOME: Record<string, number> = { [ME]: 3200000, [PARTNER]: 2650000 };
  const rand = (seed: string) => { let h = 2166136261; for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
  const genMonth = (user: string, k: string) => {
    const live = k === thisKey;
    const cats = Object.fromEntries(
      BASE[user].map(([name, base]) => [name, Math.round((base * (0.6 + rand(user + k + name) * 0.8) * (live ? 0.5 : 1)) / 100) * 100]),
    );
    const totalExpense = Object.values(cats).reduce((a, b) => a + b, 0);
    const totalIncome = INCOME[user] + (k.endsWith('-12') && user === ME ? 500000 : 0);
    const total = Object.values(cats).reduce((a, b) => a + b, 0) || 1;
    return {
      summary: { totalIncome, totalExpense, netIncome: totalIncome - totalExpense },
      dailyTransactions: Object.fromEntries([day(1, Math.round(totalExpense * 0.3)), day(10, Math.round(totalExpense * 0.3), totalIncome), day(14, totalExpense - 2 * Math.round(totalExpense * 0.3))]),
      categoryAnalysis: Object.fromEntries(Object.entries(cats).map(([n, a]) => [n, { amount: a, percentage: Math.round((a / total) * 1000) / 10 }])),
      uploadedAt: now.toISOString(),
      recognitionMethod: 'gpt-vision',
    };
  };
  const records: Record<string, Record<string, ReturnType<typeof genMonth>>> = {};
  for (let n = monthsBack - 1; n >= 0; n--) {
    const k = ago(n);
    records[k] = {};
    if (n === 4 && monthsBack > 5) continue; // 둘 다 미업로드
    records[k][ME] = n === 0 ? (data as ReturnType<typeof genMonth>) : genMonth(ME, k);
    if (!(n === 3 && monthsBack > 4)) records[k][PARTNER] = genMonth(PARTNER, k);
  }
  const uploadedKeys = Object.keys(records).filter((k) => Object.keys(records[k]).length > 0).sort();
  const NAMES: Record<string, string> = { [ME]: '민준', [PARTNER]: '서연' };
  const sumMonth = (byUser: Record<string, ReturnType<typeof genMonth>>) => {
    const list = Object.values(byUser);
    const cat: Record<string, { amount: number; percentage: number }> = {};
    for (const d of list) for (const [n, c] of Object.entries(d.categoryAnalysis)) cat[n] = { amount: (cat[n]?.amount ?? 0) + c.amount, percentage: 0 };
    const tot = Object.values(cat).reduce((a, c) => a + c.amount, 0) || 1;
    for (const c of Object.values(cat)) c.percentage = Math.round((c.amount / tot) * 1000) / 10;
    const inc = list.reduce((a, d) => a + d.summary.totalIncome, 0), exp = list.reduce((a, d) => a + d.summary.totalExpense, 0);
    const daily: Record<string, { income: number; expense: number }> = {};
    for (const d of list) for (const [dd, v] of Object.entries(d.dailyTransactions)) daily[dd] = { income: (daily[dd]?.income ?? 0) + v.income, expense: (daily[dd]?.expense ?? 0) + v.expense };
    return { summary: { totalIncome: inc, totalExpense: exp, netIncome: inc - exp }, dailyTransactions: daily, categoryAnalysis: cat };
  };

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const realFetch = window.fetch.bind(window);

  // &delay=4000 처럼 주면 API 응답을 늦춰 로딩 화면을 볼 수 있다 (탭을 닫을 때까지 유지)
  const qsDelay = new URLSearchParams(location.search).get('delay');
  if (qsDelay !== null) sessionStorage.setItem('mock-delay', qsDelay);
  const delayMs = Number(sessionStorage.getItem('mock-delay') ?? 200) || 200;

  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, location.href);
    if (!url.pathname.startsWith('/api/')) return realFetch(input, init);
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : {};
    await new Promise((r) => setTimeout(r, delayMs));
    switch (url.pathname) {
      case '/api/profile':
        if (method === 'PUT') Object.assign(state.profile, body.name !== undefined ? { name: body.name } : {});
        return json({ success: true, profile: state.profile });
      case '/api/couple/status':
        return json({
          connected: state.connected,
          inviteCode: state.inviteCode,
          status: state.connected ? 'connected' : state.inviteCode ? 'pending' : null,
          partner: state.connected ? { id: 'mock-partner', name: '서연', email: null, avatarUrl: state.profile.avatar_url ? '/examples/toss-category.webp' : null } : null,
        });
      case '/api/couple/create-invite':
        state.inviteCode ??= 'XY34ZW';
        if (mode === 'invite' && !state.connected) setTimeout(() => (state.connected = true), 8000);
        return json({ success: true, inviteCode: state.inviteCode, status: 'pending' });
      case '/api/couple/join':
        state.connected = true;
        return json({ success: true });
      case '/api/financial-records/available-months':
        return json({ availableMonths: state.connected ? [...uploadedKeys].reverse() : [] });
      case '/api/financial-records': {
        if (!state.connected) return json({ error: '배우자와 먼저 연결해 주세요.' }, 403);
        const y = Number(url.searchParams.get('year')), m = Number(url.searchParams.get('month'));
        const byUser = records[key(y, m)] ?? {};
        return json({
          // 실제 API(mergeCoupleData)는 기록 없는 달에 null이 아닌 빈 구조를 준다
          combinedData: sumMonth(byUser),
          individuals: Object.fromEntries(Object.entries(byUser).map(([id, d]) => [id, { userName: NAMES[id], data: d }])),
          year: y,
          month: m,
        });
      }
      case '/api/financial-records/trend': {
        if (!state.connected) return json({ error: '배우자와 먼저 연결해 주세요.' }, 403);
        const to = url.searchParams.get('to') ?? thisKey;
        const n = Number(url.searchParams.get('months')) || 12;
        const firstMonth = uploadedKeys[0] ?? null;
        if (!firstMonth) return json({ firstMonth: null, months: [] });
        const [ty, tm] = to.split('-').map(Number);
        const months = [];
        for (let i = n - 1; i >= 0; i--) {
          const d = new Date(ty, tm - 1 - i, 1);
          const k = key(d.getFullYear(), d.getMonth() + 1);
          if (k < firstMonth) continue;
          const byUser = Object.fromEntries(
            Object.entries(records[k] ?? {}).map(([id, r]) => [
              id,
              { summary: r.summary, categories: Object.fromEntries(Object.entries(r.categoryAnalysis).map(([c, v]) => [c, v.amount])) },
            ]),
          );
          months.push({ key: k, year: d.getFullYear(), month: d.getMonth() + 1, byUser });
        }
        return json({ firstMonth, months });
      }
      default:
        return json({ error: 'mock: 지원하지 않는 경로' }, 404);
    }
  };
}
