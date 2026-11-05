import Link from 'next/link';

export const metadata = { title: '개인정보 처리 안내 · LIVFOLIO' };

export default function PrivacyPage() {
  return (
    <main className="space-y-3">
      <div className="flex items-center gap-2">
        <Link href="/settings/" aria-label="뒤로" className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[13.5px] text-slate-600">←</Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">개인정보 처리 안내</h2>
      </div>
      <p className="sub-2">시행일 2026년 11월 2일 · 공개 시험판(v2.4.1) 기준</p>

      <section className="card card-pad">
        <h3 className="h-sec">1. 안내의 범위</h3>
        <p className="sub mt-1.5">
          이 안내는 LIVFOLIO(리브폴리오)가 실제로 구현하여 처리하는 개인정보의 항목, 방법, 보관과 삭제를 설명합니다. 운영자 신원·문의 창구·수탁사 계약·저장 지역·국외 이전 세부는 정식 서비스 공개 전 확정하여 제11조에 기재합니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">2. 처리하는 정보</h3>
        <ul className="mt-1.5 space-y-1.5 text-[12px] leading-5 text-slate-600">
          <li>• <strong>계정</strong> — 이메일 주소, 인증 정보(암호화된 세션 토큰). 가입·로그인·이메일 변경·비밀번호 재설정에 사용합니다.</li>
          <li>• <strong>기록</strong> — 자산(이름·분류·구매가·구매일·사용 시작일·모델·메모 등), 처분 기록(방법·이유·단계), 거래 금액(수입·비용·실현 손익), 월 고정비(구독·대출 조건), 목표 모드와 설정, 시세 표본, 판매 서식.</li>
          <li>• <strong>증빙</strong> — 자산 사진. 기기에서 축소한 뒤 계정별 비공개 저장소에 저장합니다.</li>
          <li>• <strong>커뮤니티</strong> — 별명, 게시글·답글 본문, 나의 목표·지표 요약(모드·등급·점수·전체 목표율, 대표 지표 값, 배지 획득 여부, 자산 개수, 월 고정비 합계), 그리고 첨부를 선택한 자산의 기본 정보(이름·분류·브랜드·모델·구매가·구매일·보유 기간·현재 가치 추정치).</li>
          <li>• <strong>오류 기록</strong> — 화면 표시 오류 로그. 설정의 오류 기록 화면에서 확인·복사할 수 있습니다.</li>
        </ul>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">3. 수집하지 않는 정보</h3>
        <ul className="mt-1.5 space-y-1.5 text-[12px] leading-5 text-slate-600">
          <li>• 커뮤니티에는 이메일·사진·계정 정보를 전송하지 않습니다. 별명과 요약 숫자, 첨부를 선택한 자산의 기본 정보만 저장합니다.</li>
          <li>• 중고 플랫폼 검색 — 앱이 검색어를 자동으로 전송하지 않습니다. 사용자가 검색 링크를 열 때만 검색어가 해당 사이트로 전달되며, 이후에는 해당 사이트의 개인정보 정책이 적용됩니다.</li>
          <li>• 광고·행태 추적 도구를 사용하지 않습니다.</li>
        </ul>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">4. 저장 위치와 보안</h3>
        <ul className="mt-1.5 space-y-1.5 text-[12px] leading-5 text-slate-600">
          <li>• <strong>기기</strong> — 브라우저 저장 공간에 임시 보관합니다(전송 대기 중 기록 포함). 브라우저 데이터를 삭제하면 사라질 수 있습니다.</li>
          <li>• <strong>서버</strong> — Supabase를 계정별 저장소로 사용합니다. 행 수준 보안(RLS)으로 로그인한 본인만 자기 기록을 읽고 쓸 수 있으며, 계정 간 접근은 차단됩니다.</li>
          <li>• <strong>사진 포함 백업</strong> — 비공개 저장소의 계정별 경로에 저장하고 최근 3개를 유지합니다. 백업 파일을 내려받으면 그 파일은 사용자의 소관입니다.</li>
          <li>• <strong>함께 보기(공유)</strong> — 사용자가 직접 고른 사람에게만 해당 항목이 보입니다. 공유를 해제하면 즉시 접근이 차단됩니다.</li>
          <li>• <strong>자산 양도</strong> — 받는 사람이 수락하기 전까지는 항목이 이동하지 않습니다.</li>
        </ul>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">5. 자동 저장과 전송 대기</h3>
        <p className="sub mt-1.5">
          로그인 중의 변경은 사용자의 개인 계정 서버에 자동 저장됩니다. 저장 상태는 오른쪽 하단에 일시적으로 표시되고, 전송이 제한되거나 불가한 경우 지속적으로 표시됩니다. 전송 대기 중인 변경은 이 기기에만 임시 보관되며, 이 상태에서 브라우저 데이터를 삭제하면 변경을 잃을 수 있으므로 파일 백업을 함께 보관하십시오.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">6. 이메일 변경과 회원 탈퇴</h3>
        <ul className="mt-1.5 space-y-1.5 text-[12px] leading-5 text-slate-600">
          <li>• <strong>이메일 변경</strong> — 새 주소로 온 확인 메일의 링크를 눌러야 완료됩니다. 서버 설정에 따라 예전 주소의 확인 링크까지 요구될 수 있으며, 변경 대기 중에는 설정 화면에 그 상태가 표시됩니다.</li>
          <li>• <strong>회원 탈퇴</strong> — 현재 비밀번호와 확인 문구를 대조한 뒤, 사진·백업 파일을 저장소 규칙에 맞는 방식으로 정리하고 계정과 현재 기록의 삭제를 요청합니다. 서버 정리에 실패하면 삭제를 멈추고 그 이유를 알려 줍니다.</li>
          <li>• 내려받은 파일, 다른 기기의 사본, 서비스 제공자의 재해복구 백업까지 즉시 삭제된다는 뜻은 아닙니다.</li>
        </ul>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">7. 열람·수정·삭제 권리</h3>
        <p className="sub mt-1.5">
          모든 기록은 화면에서 직접 열람·수정·삭제할 수 있습니다. 설정의 백업 메뉴에서 기록 전체를 파일로 내려받을 수 있고, 계정 탈퇴로 계정과 기록의 삭제를 요청할 수 있습니다. 삭제는 서버의 현재 기록과 다른 기기에도 반영되지만, 별도로 만든 서버 백업과 내려받은 파일은 자동으로 삭제되지 않습니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">8. 보관 기간</h3>
        <p className="sub mt-1.5">
          기록은 계정이 유지되는 동안 저장됩니다. 사진 포함 서버 백업은 최근 3개만 유지하고 오래된 것부터 지웁니다. 탈퇴 시 현재 기록·사진·서버 백업의 삭제를 요청·실행합니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">9. 아동</h3>
        <p className="sub mt-1.5">
          이 서비스는 만 14세 미만 아동을 대상으로 하지 않습니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">10. 안내의 변경</h3>
        <p className="sub mt-1.5">
          처리 방식에 중요한 변화가 있으면 이 화면의 시행일을 갱신하고 앱 안내로 알려 드립니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">11. 운영자 정보·문의 (확정 전)</h3>
        <p className="sub mt-1.5">
          운영자 신원, 문의 창구(이메일), 수탁사 계약 내용, 저장 지역, 국외 이전 세부는 정식 서비스 공개 전에 확정하여 이 조에 기재합니다. 시험 기간에는 민감한 개인정보나 타인의 동의 없는 사진을 기록에 넣지 마십시오.
        </p>
      </section>

      <Link href="/settings/" className="btn-ghost">설정으로</Link>
    </main>
  );
}
