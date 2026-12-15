import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ROOT = path.resolve(__dirname, '..'); // wesee/ (Next 앱)
const API_BASE = 'https://wesee-nu.vercel.app';

/**
 * 앱인토스용 빌드. 화면 코드는 ../src를 그대로 import하고,
 * Next 전용 모듈(next/link, next/navigation)과 쿠키 기반 Supabase 클라이언트만 바꿔 끼운다.
 */
export default defineConfig(({ mode }) => {
  // Supabase URL·anon 키는 공개값(NEXT_PUBLIC_). 웹앱과 같은 .env.local에서 읽는다.
  const env = { ...loadEnv(mode, ROOT, 'NEXT_PUBLIC_'), ...process.env };
  const pub = (k: string) => JSON.stringify(env[k] ?? '');

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        { find: /^next\/link$/, replacement: path.resolve(__dirname, 'src/shims/link.tsx') },
        { find: /^next\/navigation$/, replacement: path.resolve(__dirname, 'src/shims/navigation.ts') },
        { find: /^@\/lib\/supabase\/client$/, replacement: path.resolve(__dirname, 'src/supabase.ts') },
        { find: /^@\//, replacement: `${ROOT}/src/` },
      ],
      dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom'],
    },
    define: {
      'process.env.NEXT_PUBLIC_PLATFORM': JSON.stringify('toss'),
      'process.env.NEXT_PUBLIC_API_BASE': JSON.stringify(API_BASE),
      'process.env.NEXT_PUBLIC_SUPABASE_URL': pub('NEXT_PUBLIC_SUPABASE_URL'),
      'process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY': pub('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    },
    server: { fs: { allow: [ROOT] } },
    build: { outDir: 'dist', emptyOutDir: true },
  };
});
