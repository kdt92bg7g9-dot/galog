import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import AuthGate from '@/components/AuthGate';
import GlobalErrorCatcher from '@/components/GlobalErrorCatcher';
import './globals.css';

export const metadata: Metadata = {
  title: 'LIVFOLIO',
  description: 'Every Asset. One Place. 구매부터 처분까지, 모든 자산을 한곳에서 관리합니다.',
  applicationName: 'LIVFOLIO',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: '리브폴리오',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180' }],
  },
  openGraph: {
    title: 'LIVFOLIO · 리브폴리오',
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
      <body className="min-h-screen">
        {/* LIVFOLIO 는 좌측 메뉴를 그룹형 드로어로 제공 — 공통 상단 바가 햄버거(#cb-menu)를 만들도록 플래그를 먼저 설정 */}
        <script dangerouslySetInnerHTML={{ __html: 'window.LIVERA_NAV_DRAWER=1' }} />
        <script src="/global-nav.js" defer />
        <Script src="/service-gate.js" data-service="livfolio" strategy="beforeInteractive" />
        <GlobalErrorCatcher />
        <AuthGate>{children}</AuthGate>
      </body>
    </html>
  );
}
