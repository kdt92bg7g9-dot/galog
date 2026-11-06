'use client';

// 왼쪽 세로 메뉴.
// v2.7.2: 메뉴를 기능 중심 그룹(대시보드 / 자산 / 분석 / 소통 / 설정)으로 재구성했습니다.
//   - 데스크톱(768px 이상): 섹션 라벨 + 아이콘 + 메뉴명 (폭 184px, 폭은 globals.css 의 body padding-left 가 관리)
//   - 모바일(768px 미만): 아이콘 전용 56px 유지 — 화면을 침범하지 않게
//   - 「LIVERA로 돌아가기」는 공통 상단 바(LIVERA Header)의 로고가 담당하므로 메뉴에서 제거했습니다.
//   - 메뉴는 실제 존재하는 라우트만 연결합니다 (/, /assets/, /assets/new/, /metrics/, /disposals/, /community/, /shared/, /settings/).
//   - 파일 이름은 그대로 BottomNav 입니다(다른 화면에서 부르는 이름을 바꾸지 않으려고).
import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { currentScope } from '@/lib/storage';
import NotificationBell from './NotificationBell';

// 톱니바퀴(Feather 설정 아이콘 본체) — 가운데 원은 화면에서 따로 그립니다.
const GEAR_PATH =
  'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z';

type Tab = { href: string; label: string; path: string };
type Group = { label: string; items: Tab[] };

// 실제 구현된 페이지만 메뉴로 연결합니다 (존재하지 않는 기능을 만들지 않습니다).
const GROUPS: Group[] = [
  {
    label: '자산',
    items: [
      { href: '/assets/', label: '자산 목록', path: 'M3 7.5 10 4l7 3.5v5L10 16l-7-3.5zM3 7.5 10 11l7-3.5M10 11v5' },
      { href: '/assets/new/', label: '자산 등록', path: 'M10 5.5v9M5.5 10h9' },
    ],
  },
  {
    label: '분석',
    items: [
      { href: '/metrics/', label: '가치·비용 분석', path: 'M4 16v-6m6 6V4m6 12v-4' },
      { href: '/disposals/', label: '처분 관리', path: 'M4 7h9M10 4l3 3-3 3M16 13H7M10 10l-3 3 3 3' },
    ],
  },
  {
    label: '소통',
    items: [
      { href: '/community/', label: '커뮤니티', path: 'M16 5.5v5a1.5 1.5 0 0 1-1.5 1.5H9l-3.2 3v-3H5.5A1.5 1.5 0 0 1 4 10.5v-5A1.5 1.5 0 0 1 5.5 4h9a1.5 1.5 0 0 1 1.5 1.5z' },
      { href: '/shared/', label: '함께 관리', path: 'M13 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM3.5 17a5 5 0 0 1 10 0M15.5 6.2a2.5 2.5 0 0 1 0 4.9M16.5 17a4.6 4.6 0 0 0-2.3-3.6' },
    ],
  },
];

export default function BottomNav() {
  const pathname = usePathname();
  // 알림은 로그인한 계정에만 쌓입니다. 로그인 전에는 벨을 그리지 않습니다.
  const [uid, setUid] = useState<string | null>(null);
  useEffect(() => {
    setUid(currentScope());
  }, []);
  const isActive = (href: string) => {
    const base = href.replace(/\/$/, '');
    return base === '' ? pathname === '/' : pathname === base || pathname.startsWith(base + '/');
  };
  const itemClass = (active: boolean) =>
    `flex min-h-[48px] flex-col items-center justify-center gap-[4px] md:min-h-[40px] md:flex-row md:gap-[10px] md:px-4 ${
      active ? 'bg-slate-100' : ''
    }`;
  const labelClass = (active: boolean) =>
    `text-[9.5px] leading-none md:text-[12.5px] ${
      active ? 'font-bold text-[#0C1E36]' : 'font-semibold text-slate-400'
    }`;
  const icon = (tab: Tab, active: boolean) => (
    <svg width="19" height="19" viewBox={tab.href === '/settings/' ? '0 0 24 24' : '0 0 20 20'} fill="none" aria-hidden>
      {tab.href === '/settings/' ? (
        <>
          <circle cx="12" cy="12" r="3" stroke={active ? '#0C1E36' : '#94A0AE'} strokeWidth="1.6" />
          <path d={GEAR_PATH} stroke={active ? '#0C1E36' : '#94A0AE'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <path d={tab.path} stroke={active ? '#0C1E36' : '#94A0AE'} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
  return (
    <nav
      aria-label="주요 메뉴"
      className="fixed bottom-0 left-0 top-0 z-20 flex w-[56px] flex-col border-r border-slate-200 bg-white md:w-[184px]"
      style={{
        // 공통 LIVERA 상단 바 아래에서 시작합니다 (아이폰 상태 표시줄 포함).
        paddingTop: 'calc(var(--livera-cbar-h, 44px) + env(safe-area-inset-top))',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* 최상단: 리브폴리오 로고 (누르면 홈) */}
      <Link
        href="/"
        aria-label="홈으로"
        className="flex h-[60px] shrink-0 flex-col items-center justify-center gap-[3px] border-b border-slate-200 md:h-[64px] md:flex-row md:gap-[9px] md:px-4"
      >
        <span
          aria-hidden
          className="flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-[7px] bg-[#0C1E36]"
        >
          <span className="num text-[13px] font-extrabold leading-none text-white">L</span>
        </span>
        <span className="hidden text-[11.5px] font-extrabold tracking-[-0.01em] text-slate-800 md:block">LIVFOLIO</span>
        <span className="text-[7.5px] font-bold leading-none tracking-[-0.02em] text-slate-600 md:hidden">LIVFOLIO</span>
      </Link>

      {uid ? (
        <div className="flex shrink-0 items-center justify-center py-1 md:justify-start md:px-3">
          <NotificationBell uid={uid} />
        </div>
      ) : null}

      <ul className="flex flex-1 flex-col overflow-y-auto py-1">
        <li className="shrink-0">
          <Link href="/" aria-current={isActive('/') ? 'page' : undefined} className={itemClass(isActive('/'))}>
            {icon({ href: '/', label: '', path: 'M3 10.5 10 4l7 6.5V17a1 1 0 0 1-1 1h-4v-5H8v5H4a1 1 0 0 1-1-1z' }, isActive('/'))}
            <span className={labelClass(isActive('/'))}>대시보드</span>
          </Link>
        </li>
        {GROUPS.map((group) => (
          <Fragment key={group.label}>
            <li aria-hidden className="hidden px-4 pb-[2px] pt-3 md:block">
              <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">{group.label}</span>
            </li>
            {group.items.map((tab) => {
              const active = isActive(tab.href);
              return (
                <li key={tab.href} className="shrink-0">
                  <Link href={tab.href} aria-current={active ? 'page' : undefined} className={itemClass(active)}>
                    {icon(tab, active)}
                    <span className={labelClass(active)}>{tab.label}</span>
                  </Link>
                </li>
              );
            })}
          </Fragment>
        ))}
      </ul>

      {/* 맨 아래 고정: 설정 — 실제 존재하는 데이터 관리·백업 기능 화면 */}
      <div className="shrink-0 border-t border-slate-100">
        <Link
          href="/settings/"
          aria-current={isActive('/settings/') ? 'page' : undefined}
          className={itemClass(isActive('/settings/'))}
        >
          {icon({ href: '/settings/', label: '설정', path: GEAR_PATH }, isActive('/settings/'))}
          <span className={labelClass(isActive('/settings/'))}>설정</span>
        </Link>
      </div>
    </nav>
  );
}
