'use client';

import { usePathname } from 'next/navigation';
import BottomNav from './bottom-nav';

export default function LayoutWithNav({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  
  // 네비게이션을 표시하지 않을 경로들
  const hideNavPaths = ['/login', '/signup', '/invite'];
  const hideNavPrefixes = ['/test']; // 테스트 페이지들
  const shouldShowNav = !hideNavPaths.includes(pathname) && 
    !hideNavPrefixes.some(prefix => pathname.startsWith(prefix));

  // GNB가 필요한 페이지: 전체를 하나의 fixed 컨테이너로 감싸서 GNB 움직임 방지
  // 높이는 inset-0(=bottom:0) 대신 --app-height로 지정한다.
  // iOS 홈 화면 앱(standalone)에서는 뷰포트 높이가 상태바 높이만큼 짧게 잡혀
  // bottom:0이 화면 바닥보다 위에 생기고, GNB 아래에 흰 띠가 남는다. (layout.tsx 스크립트 참고)
  if (shouldShowNav) {
    return (
      <div
        className="fixed top-0 left-0 right-0 flex flex-col bg-white overflow-hidden"
        style={{ height: 'var(--app-height, 100dvh)' }}
      >
        <div className="flex-1 relative overflow-hidden">
          {children}
        </div>
        <BottomNav />
      </div>
    );
  }

  return <>{children}</>;
}
