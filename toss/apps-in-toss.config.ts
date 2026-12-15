import { defineConfig } from '@apps-in-toss/web-framework/config';
import { TOSS_APP_NAME } from '../src/lib/toss/config';

export default defineConfig({
  appName: TOSS_APP_NAME,
  // 캡처·프로필 사진을 앨범에서 고름
  permissions: [{ name: 'photos', access: 'read' }],
  webView: {
    // 홈 화면 자체 당겨서 새로고침이 있어 웹뷰 기본 동작은 끔
    pullToRefreshEnabled: false,
    bounces: false,
  },
  webBundleDir: 'dist',
});
