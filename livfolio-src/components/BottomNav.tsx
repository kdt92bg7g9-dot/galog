'use client';

// 왼쪽 세로 메뉴.
// v2.2.9: 「등록」 항목을 메뉴에서 뺐습니다. 등록은 자산 화면의 [개별 등록] 버튼으로 합니다.
// v2.4.1: 알림(벨)을 홈 위로 옮기고 알림 칸만 부드러운 노란 배경으로 구분했습니다.
//         설정 아이콘을 해 모양 대신 톱니바퀴로 바꾸었습니다.
// v2.6.1: 메뉴를 다시 구성했습니다. 항목이 세로로 늘어나 벌어지던 간격을 정리하고,
//         커뮤니티·설정 위에 구분선을 두었으며 설정은 맨 아래에 고정했습니다.
//         알림 노란 배경은 읽지 않은 알림이 있을 때만 나타납니다(NotificationBell 안에서 적용).
//
// v2.1.12 변경: 로고(리브폴리오)를 이 메뉴 최상단로 옮겼습니다.
//   - 위쪽 고정 머리글(header)을 없애고, 왼쪽 기둥 최상단를 로고 자리로 씁니다.
//   - 로고를 누르면 홈으로 갑니다.
//   - 파일 이름은 그대로 BottomNav 입니다(다른 화면에서 부르는 이름을 바꾸지 않으려고).
import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { currentScope } from '@/lib/storage';
import NotificationBell from './NotificationBell';

// 아이콘은 이모지 대신 선(stroke) 아이콘을 사용합니다.
const TABS = [
  {
    href: '/',
    label: '홈',
    path: 'M3 10.5 10 4l7 6.5V17a1 1 0 0 1-1 1h-4v-5H8v5H4a1 1 0 0 1-1-1z',
  },
  {
    href: '/assets/',
    label: '자산',
    path: 'M3 7.5 10 4l7 3.5v5L10 16l-7-3.5zM3 7.5 10 11l7-3.5M10 11v5',
  },
  {
    href: '/disposals/',
    label: '처분',
    path: 'M4 7h9M10 4l3 3-3 3M16 13H7M10 10l-3 3 3 3',
  },
  {
    href: '/community/',
    label: '커뮤니티',
    path: 'M16 5.5v5a1.5 1.5 0 0 1-1.5 1.5H9l-3.2 3v-3H5.5A1.5 1.5 0 0 1 4 10.5v-5A1.5 1.5 0 0 1 5.5 4h9a1.5 1.5 0 0 1 1.5 1.5z',
  },
  {
    href: '/settings/',
    label: '설정',
    // 톱니바퀴(Feather 설정 아이콘 본체) — 가운데 원은 화면에서 따로 그립니다.
    path: 'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z',
  },
];

export default function BottomNav() {
  const pathname = usePathname();
  // 알림은 로그인한 계정에만 쌓입니다. 로그인 전에는 벨을 그리지 않습니다.
  const [uid, setUid] = useState<string | null>(null);
  useEffect(() => {
    setUid(currentScope());
  }, []);
  return (
    <nav
      aria-label="주요 메뉴"
      className="fixed bottom-0 left-0 top-0 z-20 flex w-[56px] flex-col border-r border-slate-200 bg-white"
      style={{
        // 아이폰 상태 표시줄(시계·배터리) 아래에서 시작합니다.
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* 최상단: 리브폴리오 로고 (누르면 홈) */}
      <Link
        href="/"
        aria-label="홈으로"
        className="flex h-[60px] shrink-0 flex-col items-center justify-center gap-[3px] border-b border-slate-200"
      >
        <span
          aria-hidden
          className="flex h-[26px] w-[26px] items-center justify-center rounded-[7px] bg-[#0C1E36]"
        >
          <span className="num text-[13px] font-extrabold leading-none text-white">L</span>
        </span>
        <span className="text-[7.5px] font-bold leading-none tracking-[-0.02em] text-slate-600">LIVFOLIO</span>
      </Link>

      <ul className="flex flex-1 flex-col py-1">
        {TABS.map((tab, tabIndex) => {
          const base = tab.href.replace(/\/$/, '');
          const active = base === '' ? pathname === '/' : pathname.startsWith(base);
          return (
            <Fragment key={tab.href}>
            {tabIndex === 0 && uid ? (
              <li key="bell" className="shrink-0">
                <NotificationBell uid={uid} />
              </li>
            ) : null}
            <li
              className={
                tab.href === '/settings/'
                  ? 'mt-auto shrink-0 border-t border-slate-100'
                  : tab.href === '/community/'
                    ? 'shrink-0 border-t border-slate-100'
                    : 'shrink-0'
              }
            >
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`flex h-full min-h-[52px] flex-col items-center justify-center gap-[4px] ${
                  active ? 'bg-slate-100' : ''
                }`}
              >
                  {tab.href === '/settings/' ? (
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" aria-hidden>
                      <circle cx="12" cy="12" r="3" stroke={active ? '#0C1E36' : '#94A0AE'} strokeWidth="1.6" />
                      <path
                        d={tab.path}
                        stroke={active ? '#0C1E36' : '#94A0AE'}
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden>
                      <path
                        d={tab.path}
                        stroke={active ? '#0C1E36' : '#94A0AE'}
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                <span
                  className={`text-[9.5px] leading-none ${
                    active ? 'font-bold text-[#0C1E36]' : 'font-semibold text-slate-400'
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            </li>
            </Fragment>
          );
        })}
      </ul>

      {/* 맨 하단: LIVERA 메인으로 돌아가기 */}
      <a
        id="livera-return-item"
        href="https://livera-project.netlify.app/"
        className="flex shrink-0 flex-col items-center justify-center gap-[4px] border-t border-slate-100 py-[10px]"
      >
        <svg width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden>
          <path d="M16 10H4m0 0 4-4m-4 4 4 4" stroke="#94A0AE" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-center text-[8px] font-semibold leading-[1.35] text-slate-400">
          LIVERA로
          <br />
          돌아가기
        </span>
      </a>
    </nav>
  );
}
