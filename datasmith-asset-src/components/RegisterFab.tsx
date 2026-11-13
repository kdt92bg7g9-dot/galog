'use client';

// 오른쪽 가운데에 항상 떠 있는 등록 단추(FAB).
// v2.3.1: 누르면 「개별 등록」「일괄 등록」을 고르는 작은 메뉴가 열립니다.
//  - 화면을 스크롤해도 항상 오른쪽 가운데 같은 자리에 있습니다(fixed).
//  - 메뉴가 열려 있을 때 단추 밖을 누르거나 ESC 를 누르면 닫힙니다.
//  - 로그인·가입·비밀번호·약관·등록 화면에서는 숨깁니다(그 화면들에선 필요 없음).

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const HIDE_PREFIXES = ['/login', '/register', '/reset', '/terms', '/privacy', '/auth/', '/assets/new/', '/assets/bulk/', '/book/'];

export default function RegisterFab() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // 화면을 옮기면(주소가 바뀌면) 메뉴를 닫습니다.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // 메뉴가 열려 있을 때: 밖을 누르면 닫힙니다.
  useEffect(() => {
    if (!open) return;
    function onDown(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const hide = HIDE_PREFIXES.some((p) => pathname.startsWith(p));
  if (hide) return null;

  const optionClass =
    'flex items-center gap-1.5 rounded-full border border-[#0C1E36]/15 bg-white px-4 py-2.5 text-[12.5px] font-bold text-[#0C1E36] shadow-[0_4px_16px_rgba(12,30,54,0.18)] active:opacity-80';

  return (
    <div ref={rootRef} className="fixed right-[14px] top-1/2 z-50 -translate-y-1/2">
      {/* 메뉴(단추 위로 열림) */}
      <div
        aria-hidden={!open}
        className={`absolute bottom-full right-0 mb-2 flex flex-col items-end gap-2 transition-all duration-150 ${
          open ? 'visible scale-100 opacity-100' : 'invisible scale-95 opacity-0'
        }`}
        style={{ transformOrigin: 'bottom right' }}
      >
        <Link prefetch={false} href="/book/?add=1" className={optionClass} tabIndex={open ? 0 : -1}>
          <span aria-hidden className="text-[14px] font-extrabold leading-none">
            +
          </span>
          수입·지출 적기
        </Link>
        <Link prefetch={false} href="/assets/new/" className={optionClass} tabIndex={open ? 0 : -1}>
          <span aria-hidden className="text-[14px] font-extrabold leading-none">
            +
          </span>
          개별 등록
        </Link>
        <Link prefetch={false} href="/assets/bulk/" className={optionClass} tabIndex={open ? 0 : -1}>
          <span aria-hidden className="text-[14px] font-extrabold leading-none">
            +
          </span>
          일괄 등록
        </Link>
      </div>

      {/* 원형 단추 */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="자산 등록 메뉴"
        className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0C1E36] text-white shadow-[0_6px_20px_rgba(12,30,54,0.35)] active:opacity-85"
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          aria-hidden
          className={`transition-transform duration-200 ${open ? 'rotate-45' : ''}`}
        >
          <path d="M10 3.5v13M3.5 10h13" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
