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
    // black-translucent는 iOS 홈 화면 앱에서 화면 높이를 상태바만큼 짧게 잡아
    // 하단 59pt에 아무것도 그려지지 않는 버그가 있음 (GNB가 떠 보이고 라벨이 잘림).
    // default는 앱 화면이 상태바 아래에서 시작해 화면 바닥까지 정상으로 그려짐.
    statusBarStyle: 'default',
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
 * 예전 설정(black-translucent)으로 홈 화면에 추가된 iOS 앱 감지.
 * 이 상태에선 화면 하단 상태바 높이(59pt)만큼이 그려지지 않는 영역이 되는데,
 * 그 영역이 홈 인디케이터 자리를 이미 덮으므로 GNB의 하단 여백을 없애 최대한 바닥에 붙인다.
 * (홈 화면에서 지우고 다시 추가하면 statusBarStyle default가 적용돼 이 보정은 꺼짐)
 */
const SHORT_VIEWPORT_SCRIPT = `(function(){
  try{
    var standalone=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
    if(!standalone||!/iPhone|iPod/.test(navigator.userAgent))return;
    var probe=document.createElement('div');
    probe.style.cssText='position:fixed;top:0;height:env(safe-area-inset-top);visibility:hidden';
    document.documentElement.appendChild(probe);
    function check(){
      var top=probe.getBoundingClientRect().height;
      var sh=Math.max(screen.width,screen.height);
      var short=top>0&&window.innerHeight+1<sh;
      document.documentElement.toggleAttribute('data-short-viewport',short);
    }
    check();
    addEventListener('resize',check);
    document.addEventListener('visibilitychange',function(){if(!document.hidden)setTimeout(check,300);});
  }catch(e){}
})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko">
      <head>
        <script dangerouslySetInnerHTML={{ __html: SHORT_VIEWPORT_SCRIPT }} />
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
