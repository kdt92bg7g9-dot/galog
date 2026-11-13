'use client';

// 왼쪽 세로 메뉴.
// v2.8.0: 메뉴를 사용 목적 그룹(Overview / Assets / Insight / Community / System)으로 정리하고,
//   알림을 메뉴에서 분리해 공통 상단 바(#ds-cbar)의 벨로 옮겼습니다.
//   - v2.34.0: 모든 화면 폭(PC 포함)에서 공통 상단 바의 햄버거(#cb-menu)로 여는 그룹형 드로어 하나만 사용합니다.
//     PC 상시 사이드바(184px)와 본문 좌측 여백은 제거 — 본문은 항상 전체 폭을 사용합니다.
//   - 「DATASMITH로 돌아가기」는 공통 상단 바의 로고가 담당하므로 메뉴에 없습니다.
//   - 메뉴는 실제 존재하는 라우트만 연결합니다 (/, /assets/, /assets/new/, /metrics/, /reports/, /disposals/, /community/, /shared/, /settings/).
//   v2.8.1: 로고·그룹 제목·메뉴·설정이 모두 같은 왼쪽 기준선(좌우 16px)에서 시작하도록 정렬을 통일했습니다.
//   v2.8.2: 모바일 드로어에서는 항목(아이콘 위·텍스트 아래)을 화면 기준 중앙에 정렬하고, 데스크톱(768px 이상)은 왼쪽 기준선을 유지합니다.
//   v2.8.3: 모바일 포함 전 구간에서 메뉴 항목을 아이콘+텍스트 한 줄 왼쪽 정렬로 통일했습니다 — 시작 X 좌표를 좌우 16px(px-4)로 통일하고
//   아이콘·텍스트 간격(10px)을 일정하게 유지합니다. 섹션 제목(Overview/Assets/Insight/Community/System)도 모바일에서 같은 기준선으로 표시합니다.
//   - 파일 이름은 그대로 BottomNav 입니다(다른 화면에서 부르는 이름을 바꾸지 않으려고).
import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { currentScope } from '@/lib/storage';

// 톱니바퀴(Feather 설정 아이콘 본체) — 가운데 원은 화면에서 따로 그립니다.
const GEAR_PATH =
  'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z';

type Tab = { href: string; label: string; path: string };

// v2.34.3: 서비스 전환 — 홈·Asset·Pet·CV 공통 (다른 서비스는 basePath 밖이라 일반 링크로 이동)
const SERVICES = [
  { key: 'home', name: 'DATASMITH', desc: '통합 홈', href: '/', color: '#101822' },
  { key: 'asset', name: 'DATASMITH Asset', desc: '함께 사용하는 가계부', href: '/asset/', color: '#2B4C7E' },
  { key: 'pet', name: 'DATASMITH Pet', desc: '반려동물 라이프 · 케어', href: '/pet/', color: '#0F4A3F' },
  { key: 'cv', name: 'DATASMITH CV', desc: '경력 · 전문성 아카이브', href: '/cv/#/admin', color: '#6D5BB5' },
];
type Group = { label: string; items: Tab[] };

// 실제 구현된 페이지만 메뉴로 연결합니다 (존재하지 않는 기능을 만들지 않습니다).
const GROUPS: Group[] = [
  {
    label: 'Overview',
    items: [
      { href: '/', label: '대시보드', path: 'M3 10.5 10 4l7 6.5V17a1 1 0 0 1-1 1h-4v-5H8v5H4a1 1 0 0 1-1-1z' },
      { href: '/book/', label: '가계부', path: 'M5 3.5h9a1.5 1.5 0 0 1 1.5 1.5v11.5H6.5A1.5 1.5 0 0 1 5 15zM5 15a1.5 1.5 0 0 1 1.5-1.5h9M8 7h4.5M8 10h3' },
    ],
  },
  {
    label: 'Assets',
    items: [
      { href: '/assets/', label: '자산 목록', path: 'M3 7.5 10 4l7 3.5v5L10 16l-7-3.5zM3 7.5 10 11l7-3.5M10 11v5' },
      { href: '/assets/new/', label: '자산 등록', path: 'M10 5.5v9M5.5 10h9' },
    ],
  },
  {
    label: 'Insight',
    items: [
      { href: '/metrics/', label: '가치·비용 분석', path: 'M4 16v-6m6 6V4m6 12v-4' },
      { href: '/reports/', label: '처분 보고서', path: 'M5.5 3.5H11l4 4v9a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5v-12a.5.5 0 0 1 .5-.5zM11 3.5V7h4M7.5 10.5h5M7.5 13h5' },
      { href: '/disposals/', label: '처분 관리', path: 'M4 7h9M10 4l3 3-3 3M16 13H7M10 10l-3 3 3 3' },
    ],
  },
  {
    label: 'Community',
    items: [
      { href: '/community/', label: '커뮤니티', path: 'M16 5.5v5a1.5 1.5 0 0 1-1.5 1.5H9l-3.2 3v-3H5.5A1.5 1.5 0 0 1 4 10.5v-5A1.5 1.5 0 0 1 5.5 4h9a1.5 1.5 0 0 1 1.5 1.5z' },
      { href: '/shared/', label: '함께 관리', path: 'M13 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM3.5 17a5 5 0 0 1 10 0M15.5 6.2a2.5 2.5 0 0 1 0 4.9M16.5 17a4.6 4.6 0 0 0-2.3-3.6' },
    ],
  },
];

export default function BottomNav() {
  const pathname = usePathname();
  // 알림은 로그인한 계정에만 쌓입니다. 로그인 전에는 벨 연결을 만들지 않습니다.
  const [uid, setUid] = useState<string | null>(null);
  // 모바일 드로어 열림 상태 — 공통 상단 바의 햄버거(#cb-menu)가 datasmith:drawer-toggle 이벤트로 토글합니다.
  const [drawer, setDrawer] = useState(false);
  useEffect(() => {
    setUid(currentScope());
  }, []);
  useEffect(() => {
    const toggle = () => setDrawer((v) => !v);
    document.addEventListener('datasmith:drawer-toggle', toggle);
    return () => document.removeEventListener('datasmith:drawer-toggle', toggle);
  }, []);
  // ESC 로 닫기 (Pet·CV 와 동일)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawer(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  // 화면 이동 시에는 드로어를 닫습니다.
  useEffect(() => {
    setDrawer(false);
  }, [pathname]);
  // 드로어가 실제로 존재하는 화면에서만 햄버거를 표시합니다(로그인 화면 등에서는 숨김).
  useEffect(() => {
    document.documentElement.setAttribute('data-ds-drawer', '1');
    return () => {
      document.documentElement.removeAttribute('data-ds-drawer');
    };
  }, []);
  const isActive = (href: string) => {
    const base = href.replace(/\/$/, '');
    return base === '' ? pathname === '/' : pathname === base || pathname.startsWith(base + '/');
  };
  const itemClass = (active: boolean) =>
    `mx-3 flex min-h-[44px] items-center gap-3 rounded-[10px] px-3 ${
      active ? 'bg-[rgba(30,64,120,.09)]' : 'hover:bg-slate-50'
    }`;
  const labelClass = (active: boolean) =>
    `text-[14px] leading-none ${
      active ? 'font-bold text-[#0f172a]' : 'font-medium text-slate-600'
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
    <>
      {drawer ? (
        <div aria-hidden className="fixed inset-0 z-30 bg-black/40" onClick={() => setDrawer(false)} />
      ) : null}
      <nav
        aria-label="주요 메뉴"
        aria-hidden={drawer ? undefined : true}
        className={`fixed bottom-0 left-0 top-0 z-40 flex w-[min(82vw,300px)] flex-col border-r border-slate-200 bg-white ${
          drawer ? 'translate-x-0 shadow-[0_0_40px_rgba(12,30,54,0.25)]' : '-translate-x-full'
        }`}
        style={{
          // v2.34.0: 모든 화면 폭에서 동일한 좌측 슬라이드 Drawer (PC 상시 사이드바 제거) — 닫힌 동안은 포커스에서도 제외
          visibility: drawer ? 'visible' : 'hidden',
          transition: `transform 200ms ease, visibility 0s linear ${drawer ? '0s' : '200ms'}`,
          // 공통 DATASMITH 상단 바 아래에서 시작합니다 (아이폰 상태 표시줄 포함).
          paddingTop: 'calc(var(--ds-cbar-h, 44px) + env(safe-area-inset-top))',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {/* v2.25.0: DATASMITH Asset 전용 로고 블록(심볼+워드마크)은 제거 — 서비스 진입 표시와 홈 이동은
            공통 상단 바(로고=홈, DATASMITH)가 담당하고, 메뉴는 로고가 있던 자리부터 자연스럽게 시작합니다. */}

        {/* 알림 진입은 통합 상단바의 벨 하나로 통일합니다(v2.23.0) — 별도 알림 센터 모달과 벨 클릭 가로채기는 제거.
            알림 데이터·RPC(my_notifications·mark_notification_read·mark_all_notifications_read)·읽음 상태 로직은 그대로 유지됩니다. */}

        <div className="shrink-0 border-b border-slate-100 pb-2">
          <p aria-hidden className="px-6 pb-1 pt-[14px]">
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">서비스</span>
          </p>
          {SERVICES.map((svc) => {
            const current = svc.key === 'asset';
            const inner = (
              <>
                <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: svc.color }} />
                <span className="min-w-0">
                  <span className={`block text-[14px] leading-tight ${current ? 'font-bold text-[#0f172a]' : 'font-medium text-slate-600'}`}>
                    {svc.name}
                  </span>
                  <span className="block text-[11px] leading-tight text-slate-400">{svc.desc}</span>
                </span>
              </>
            );
            return current ? (
              <button
                key={svc.key}
                type="button"
                aria-current="page"
                onClick={() => setDrawer(false)}
                className="mx-3 flex min-h-[48px] w-[calc(100%-24px)] items-center gap-3 rounded-[10px] bg-slate-100 px-3 text-left"
              >
                {inner}
              </button>
            ) : (
              <a key={svc.key} href={svc.href} className="mx-3 flex min-h-[48px] items-center gap-3 rounded-[10px] px-3 hover:bg-slate-50">
                {inner}
              </a>
            );
          })}
        </div>

        <ul className="flex flex-1 flex-col overflow-y-auto py-1">
          {GROUPS.map((group) => (
            <Fragment key={group.label}>
              <li aria-hidden className="px-6 pb-1 pt-[14px]">
                <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">{group.label}</span>
              </li>
              {group.items.map((tab) => {
                const active = isActive(tab.href);
                return (
                  <li key={tab.href} className="shrink-0">
                    <Link prefetch={false} href={tab.href} aria-current={active ? 'page' : undefined} className={itemClass(active)}>
                      {icon(tab, active)}
                      <span className={labelClass(active)}>{tab.label}</span>
                    </Link>
                  </li>
                );
              })}
            </Fragment>
          ))}
        </ul>

        {/* 맨 아래 고정: System — 설정 (실제 존재하는 데이터 관리·백업 기능 화면) */}
        <div className="shrink-0 border-t border-slate-100">
          <p aria-hidden className="px-6 pb-1 pt-[14px]">
            <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400">System</span>
          </p>
          <Link prefetch={false}
            href="/settings/"
            aria-current={isActive('/settings/') ? 'page' : undefined}
            className={itemClass(isActive('/settings/'))}
          >
            {icon({ href: '/settings/', label: '설정', path: GEAR_PATH }, isActive('/settings/'))}
            <span className={labelClass(isActive('/settings/'))}>설정</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
