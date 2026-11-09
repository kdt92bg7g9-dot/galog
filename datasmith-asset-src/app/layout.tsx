import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import AuthGate from '@/components/AuthGate';
import GlobalErrorCatcher from '@/components/GlobalErrorCatcher';
import './globals.css';

export const metadata: Metadata = {
  title: 'DATASMITH Asset',
  description: 'Every Asset. One Place. 구매부터 처분까지, 모든 자산을 한곳에서 관리합니다.',
  applicationName: 'DATASMITH',
  manifest: '/datasmith-asset/manifest.webmanifest?v=151',
  appleWebApp: {
    capable: true,
    title: 'DATASMITH Asset',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/datasmith-asset/favicon.svg?v=151', type: 'image/svg+xml' },
      { url: '/datasmith-asset/favicon-light.svg', type: 'image/svg+xml', media: '(prefers-color-scheme: light)' },
      { url: '/datasmith-asset/favicon-32.png?v=151', sizes: '32x32', type: 'image/png' },
      { url: '/datasmith-asset/icon-192.png?v=151', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/datasmith-asset/apple-touch-icon.png?v=151', sizes: '180x180' }],
  },
  openGraph: {
    title: 'DATASMITH Asset',
    description: 'Every Asset. One Place. 구매부터 처분까지, 모든 자산을 한곳에서.',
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
        <script dangerouslySetInnerHTML={{ __html: 'window.LIVERA_NAV_DRAWER=1' }} />
        <script src="/global-nav.js" defer />
        <Script src="/service-gate.js" data-service="livfolio" strategy="beforeInteractive" />
        <GlobalErrorCatcher />
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
