import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import LayoutWithNav from "@/components/layout-with-nav";
import { Providers } from "@/components/providers";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "같이봄 (WeSee) - 부부 자산 공유 앱",
  description: "개인의 자동화된 자산관리 데이터를 부부 단위로 자연스럽게 공유하고, 대화 가능한 월간 재무 요약으로 바꿔주는 앱",
  icons: {
    icon: '/favicon.svg',
    apple: '/icon-180.png',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: '같이봄',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#ffffff',
};

/**
 * iOS 홈 화면 앱(standalone + black-translucent)에서 뷰포트 높이가
 * 상태바 높이(다이내믹 아일랜드 기기 59pt)만큼 짧게 잡히는 문제 보정.
 * 앱 화면이 실제로 차지하는 높이(= 화면 전체)를 --app-height로 넘긴다.
 * 백그라운드 복귀·회전 때 값이 다시 틀어지므로 해당 이벤트마다 재계산.
 */
const APP_HEIGHT_SCRIPT = `(function(){
  var d=document.documentElement;
  function isIOSStandalone(){
    return (navigator.standalone===true||matchMedia('(display-mode: standalone)').matches)
      && /iPhone|iPod/.test(navigator.userAgent);
  }
  function set(){
    var h=window.innerHeight;
    if(isIOSStandalone()){
      var portrait=matchMedia('(orientation: portrait)').matches;
      var sh=portrait?Math.max(screen.width,screen.height):Math.min(screen.width,screen.height);
      h=Math.max(h,sh);
    }
    d.style.setProperty('--app-height',h+'px');
  }
  set();
  addEventListener('resize',set);
  addEventListener('pageshow',set);
  addEventListener('orientationchange',function(){setTimeout(set,300);});
  document.addEventListener('visibilitychange',function(){if(!document.hidden){set();setTimeout(set,300);}});
})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <script dangerouslySetInnerHTML={{ __html: APP_HEIGHT_SCRIPT }} />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>
          <LayoutWithNav>{children}</LayoutWithNav>
        </Providers>
      </body>
    </html>
  );
}
