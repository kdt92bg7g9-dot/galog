import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import AuthGate from '@/components/AuthGate';
import GlobalErrorCatcher from '@/components/GlobalErrorCatcher';
import './globals.css';

export const metadata: Metadata = {
  title: 'DATASMITH Asset',
  description: '함께 사용하는 가계부. 수입·지출부터 가진 물건의 가치까지 한곳에서 봅니다.',
  applicationName: 'DATASMITH',
  manifest: '/asset/manifest.webmanifest?v=151',
  appleWebApp: {
    capable: true,
    title: 'DATASMITH Asset',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/asset/favicon.svg?v=151', type: 'image/svg+xml' },
      { url: '/asset/favicon-light.svg', type: 'image/svg+xml', media: '(prefers-color-scheme: light)' },
      { url: '/asset/favicon-32.png?v=151', sizes: '32x32', type: 'image/png' },
      { url: '/asset/icon-192.png?v=151', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/asset/apple-touch-icon.png?v=151', sizes: '180x180' }],
  },
  openGraph: {
    title: 'DATASMITH Asset — 함께 사용하는 가계부',
    description: '수입·지출을 적고, 가진 물건의 지금 가치와 하루 사용 비용을 한곳에서 봅니다(참고용).',
    siteName: 'DATASMITH',
    images: [{ url: 'https://datasmith.co.kr/brand/og.png?v=20261119', width: 1200, height: 630 }],
    type: 'website',
    locale: 'ko_KR',
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#0C1E36',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        {/* 통일 디자인(Business 규격 + Asset 대표색) — 겉모습 전용 레이어 */}
        <script src="/datasmith-saveguard.js" />
        <script src="/datasmith-theme.js" />
        <link rel="stylesheet" href="/datasmith-unify-asset.css" />
        <script src="/datasmith-unify.js" defer />
      </head>
      <body className="min-h-screen">
        {/* DATASMITH 는 좌측 메뉴를 그룹형 드로어로 제공 — 공통 상단 바가 햄버거(#cb-menu)를 만들도록 플래그를 먼저 설정 */}
        <script dangerouslySetInnerHTML={{ __html: 'window.DS_NAV_DRAWER=1' }} />
        <script src="/global-nav.js" defer />
        <script src="/datasmith-insight.js" defer />
        <script src="/asset-insight.js" defer />
        <Script src="/service-gate.js" data-service="asset" strategy="beforeInteractive" />
        <GlobalErrorCatcher />
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
