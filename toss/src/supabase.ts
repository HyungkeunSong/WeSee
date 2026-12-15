/**
 * 토스 빌드용 Supabase 클라이언트 (@/lib/supabase/client 대체).
 * iOS 웹뷰는 서드파티 쿠키를 막으므로 쿠키 대신 localStorage에 세션을 둔다.
 * 세션은 /api/toss/session에서 받아 setSession으로 넣는다 (auth.ts).
 */
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function createClient(): SupabaseClient {
  if (!client) {
    client = createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: {
        storage: window.localStorage,
        storageKey: 'gachibom-auth',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}
