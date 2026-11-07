'use client';

// 화면 최하단 공통 안내.
//
// 왜 한 파일로 모았나
//   홈과 설정의 최하단 안내가 서로 달라서, 어느 화면을 보고 있느냐에 따라
//   버전·배포일이 보이기도 하고 안 보이기도 했습니다. 두 화면 모두 이 부품을 씁니다.
//
// 들어 있는 것
//   ① 저장·금액 안내 문구  ② DATASMITH Asset v버전 · 단계 · 배포일  ③ 기본값 안내
//   (개인정보 처리방침·이용약관·버전 관리는 상단 메뉴에서 열 수 있습니다)
import { APP_RELEASE_DATE, APP_STAGE, APP_VERSION } from '@/lib/version';
import { DEFAULT_PREFS } from '@/lib/storage';
import { LIFESTYLE_MODES } from '@/lib/lifestyle';

/** 관리자 문의 메일 주소(다른 화면에서 사용). */
export const CONTACT_EMAIL = 'admin@datasmith.co.kr';

export default function AppFooter() {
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

      <p className="num sub-2 mt-2 text-center">
        DATASMITH Asset v{APP_VERSION} · {APP_STAGE} · 배포일 {APP_RELEASE_DATE}
      </p>
      <p className="sub-2 mt-1 text-center">기본값: {defaultMode}</p>
    </footer>
  );
}
