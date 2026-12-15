import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const ROOT = path.resolve(__dirname, '..'); // wesee/ (Next 앱)
const API_BASE = 'https://wesee-nu.vercel.app';

/**
 * 토스 빌드 화면이 쓰는 웹 public/ 이미지만 toss/public에 복사한다 (번들 크기 최소화).
 * 웹 public/에 새 이미지를 쓰는 화면이 토스 빌드에 들어오면 여기에 추가.
 */
const SHARED_PUBLIC_ASSETS = [
  'examples/toss-calendar.webp',
  'examples/toss-category.webp',
  'guide/capture-guide-poster.webp', // 영상(mp4)은 번들에 넣지 않고 Vercel에서 받음
  'guide/capture-guide-thumb.webp',
];

function copySharedPublicAssets() {
  for (const rel of SHARED_PUBLIC_ASSETS) {
    const dest = path.resolve(__dirname, 'public', rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(path.resolve(ROOT, 'public', rel), dest);
  }
}

/**
 * 앱인토스용 빌드. 화면 코드는 ../src를 그대로 import하고,
 * Next 전용 모듈(next/link, next/navigation)과 쿠키 기반 Supabase 클라이언트만 바꿔 끼운다.
 */
export default defineConfig(({ mode }) => {
  copySharedPublicAssets();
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
