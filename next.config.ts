import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 웹 빌드 표시. 앱인토스 빌드(toss/)는 'toss'를 주입한다 → src/lib/platform.ts
  // 빌드 시점 상수라 토스 전용 분기는 웹 번들에서 빠진다.
  env: { NEXT_PUBLIC_PLATFORM: "web" },
};

export default nextConfig;
