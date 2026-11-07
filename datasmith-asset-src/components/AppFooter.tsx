'use client';

// 화면 최하단 공통 안내.
//
// 왜 한 파일로 모았나
//   홈과 설정의 최하단 안내가 서로 달라서, 어느 화면을 보고 있느냐에 따라
//   버전·배포일이 보이기도 하고 안 보이기도 했습니다. 두 화면 모두 이 부품을 씁니다.
//
// 들어 있는 것
//   ① 저장·금액 안내 문구  ② 개인정보 처리방침 · 이용약관 · 관리자에게 문의(mailto)
//   ③ 버전 기록(펼치기)   ④ DATASMITH Asset v버전 · 단계 · 배포일   ⑤ 기본값 안내
import { useState } from 'react';
import Link from 'next/link';
import { APP_RELEASE_DATE, APP_STAGE, APP_VERSION } from '@/lib/version';
import { DEFAULT_PREFS } from '@/lib/storage';
import { LIFESTYLE_MODES } from '@/lib/lifestyle';
import { RELEASE_NOTES } from '@/lib/releaseNotes';

/** 관리자 문의 메일 주소. 이 주소로 메일 앱이 열립니다. */
export const CONTACT_EMAIL = 'admin@datasmith.co.kr';

const MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('DATASMITH Asset 문의')}`;

export default function AppFooter() {
  const [openHistory, setOpenHistory] = useState(false);
  const defaultMode = LIFESTYLE_MODES.find((m) => m.key === DEFAULT_PREFS.primaryMode)?.name ?? '-';

  return (
    <footer className="border-t border-slate-200 pt-3">
      <p className="sub-2 leading-4">
        변경은 사용자의 계정에 자동 저장됩니다. 저장 상태는 오른쪽 하단에 일시적으로 표시되고, 전송이 제한되거나 불가한 경우 지속적으로 표시됩니다.
      </p>
      <p className="sub-2 mt-1 leading-4">
        모든 금액은 참고용 계산값이며 실제 거래가·회계·세무 기준과 다릅니다. 현금·투자자산은 감가상각과 합계에서
        제외합니다.
      </p>

      <ul className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-bold text-[#0C1E36]">
        <li>
          <Link prefetch={false} href="https://datasmith.co.kr/policies/privacy.html" className="underline underline-offset-2">
            DATASMITH 개인정보 처리방침
          </Link>
        </li>
        <li>
          <Link prefetch={false} href="https://datasmith.co.kr/policies/terms.html" className="underline underline-offset-2">
            DATASMITH 이용약관
          </Link>
        </li>
        <li>
          <Link prefetch={false} href="https://datasmith.co.kr/version.html" className="underline underline-offset-2">
            버전 관리
          </Link>
        </li>
        <li>
          <a href={MAILTO} className="underline underline-offset-2">
            관리자에게 문의
          </a>
        </li>
      </ul>

      <button
        type="button"
        onClick={() => setOpenHistory((v) => !v)}
        aria-expanded={openHistory}
        className="mt-2 flex min-h-[32px] items-center gap-1 text-[11.5px] font-bold text-slate-500"
      >
        {openHistory ? '버전 기록 닫기' : '버전 기록'}
        <span aria-hidden className="text-[10px]">
          {openHistory ? '▲' : '▼'}
        </span>
      </button>

      {openHistory ? (
        <ol className="mt-1 rounded-[8px] bg-slate-50 px-2.5 py-2">
          {RELEASE_NOTES.map((note) => (
            <li key={note.version} className="border-t border-slate-200 py-1.5 first:border-0 first:pt-0">
              <div className="flex items-baseline justify-between gap-2">
                <span className="num text-[11.5px] font-extrabold text-slate-800">v{note.version}</span>
                <span className="num shrink-0 text-[10px] font-medium text-slate-400">{note.date}</span>
              </div>
              <ul className="mt-0.5 space-y-0.5">
                {note.items.map((item) => (
                  <li key={item} className="text-[11px] leading-4 text-slate-600">
                    · {item}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      ) : null}

      <p className="num sub-2 mt-2 text-center">
        DATASMITH Asset v{APP_VERSION} · {APP_STAGE} · 배포일 {APP_RELEASE_DATE}
      </p>
      <p className="sub-2 mt-1 text-center">기본값: {defaultMode}</p>
    </footer>
  );
}
