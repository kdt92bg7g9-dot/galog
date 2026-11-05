import Link from 'next/link';

export const metadata = { title: '이용약관 · LIVFOLIO' };

export default function TermsPage() {
  return (
    <main className="space-y-3">
      <div className="flex items-center gap-2">
        <Link href="/settings/" aria-label="뒤로" className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-slate-300 bg-white text-[13.5px] text-slate-600">←</Link>
        <h2 className="text-[16px] font-extrabold tracking-[-0.02em]">이용약관</h2>
      </div>
      <p className="sub-2">시행일 2026년 11월 2일 · 공개 시험판(v2.4.1) 기준</p>

      <section className="card card-pad">
        <h3 className="h-sec">1. 목적과 정의</h3>
        <p className="sub mt-1.5">
          이 약관은 개인이 보유한 자산을 스스로 기록·정리하는 도구 LIVFOLIO(리브폴리오, 이하 「서비스」)의 이용 조건을 정합니다. 「기록」은 사용자가 입력한 자산·처분·거래·고정비 정보와 증빙 사진을, 「계정」은 로그인에 쓰는 이메일과 그 기록 묶음을 뜻합니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">2. 서비스의 내용</h3>
        <ul className="mt-1.5 space-y-1.5 text-[12px] leading-5 text-slate-600">
          <li>• 자산 등록과 관리, 감가상각·현재 가치·일일 사용 비용 계산</li>
          <li>• 처분 절차 기록(방법·이유·단계)과 처분 방법 안내, 판매글 초안 생성</li>
          <li>• 월 고정비(구독·대출) 관리와 월별 리포트·장부</li>
          <li>• 중고 플랫폼 검색 링크 제공과 시세 표본 기록</li>
          <li>• 함께 보기(고른 사람과의 공동 열람), 자산 양도, 커뮤니티(토론장)</li>
        </ul>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">3. 계정</h3>
        <p className="sub mt-1.5">
          정확한 이메일 주소를 유지하는 것은 사용자의 책임입니다. 비밀번호는 본인이 관리하며, 이메일 변경은 새 주소로 온 확인 메일의 링크를 눌러야 완료됩니다. 회원 탈퇴 시 현재 비밀번호와 확인 문구를 대조한 뒤 계정·현재 기록·사진·서버 백업의 삭제가 진행됩니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">4. 기록의 저장과 백업</h3>
        <p className="sub mt-1.5">
          기록은 로그인 계정으로 서버에 자동 저장되며 기기에도 임시 보관됩니다. 오른쪽 하단에 「저장됨」이 표시되면 서버에 반영된 것입니다. 전송이 지연된 동안 브라우저 데이터를 삭제하면 변경을 잃을 수 있으므로, 파일 백업을 함께 보관하십시오. 사진 포함 서버 백업은 최근 3개를 유지합니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">5. 커뮤니티 이용 규칙</h3>
        <ul className="mt-1.5 space-y-1.5 text-[12px] leading-5 text-slate-600">
          <li>• 커뮤니티의 조언과 게시물은 게시자의 개인 견해이며, 투자·세무·법률 자문이 아닙니다.</li>
          <li>• 게시글에 첨부하는 자산 정보는 사용자가 직접 선택한 것입니다. 게시 전에 내용을 확인하십시오.</li>
          <li>• 게시물에 자동으로 닮기는 수치는 기록에서 계산한 요약이며, 자산 이름·사진·이메일은 포함되지 않습니다.</li>
          <li>• 타인의 개인정보 게시, 스팸·홍보, 불법 자산 거래 안내, 명예훼손은 금지합니다.</li>
          <li>• 위반 게시물은 사전 통지 없이 삭제할 수 있고, 커뮤니티 이용을 제한할 수 있습니다.</li>
          <li>• 게시물에 대한 책임은 게시자에 있습니다.</li>
        </ul>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">6. 계산·표시 정보의 한계</h3>
        <p className="sub mt-1.5">
          감가상각·현재 가치·일일 사용 비용·처분 손익은 단순 정액법 등 미리 정한 식으로 계산한 참고 값입니다. 회계·세무 기준이나 실제 중고 거래가와 다를 수 있으며, 투자·세무·법률 자문이 아닙니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">7. 처분·거래는 사용자가 직접</h3>
        <p className="sub mt-1.5">
          서비스는 자산을 대신 팔거나 버리지 않습니다. 모든 처분은 사용자가 직접 실행하고, 마지막 확인도 사용자가 눌러야 완료됩니다. 외부 플랫폼에서의 실제 거래는 그 플랫폼의 약관과 정책을 따릅니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">8. 금지 행위</h3>
        <ul className="mt-1.5 space-y-1 text-[12px] leading-5 text-slate-600">
          <li>• 타인의 자산·개인정보를 권한 없이 기록하거나 게시하는 행위</li>
          <li>• 서비스에 위해를 가하려는 행위, 자동화된 대량 요청, 보안 취약점 악용</li>
          <li>• 법령상 처분이 제한된 자산을 거래 목적으로 기록하는 행위</li>
        </ul>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">9. 지식재산</h3>
        <p className="sub mt-1.5">
          서비스의 소프트웨어·디자인·문서에 대한 권리는 운영자에 귀속되고, 기록의 권리는 사용자에 있습니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">10. 보증과 책임의 제한</h3>
        <p className="sub mt-1.5">
          서비스는 “있는 그대로” 제공됩니다. 오류·중단·데이터 손실에 대해 법령이 허용하는 범위에서 책임을 지지 않습니다. 다만 문제를 알려 주시면 고치도록 노력합니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">11. 서비스의 변경·중단</h3>
        <p className="sub mt-1.5">
          기능과 화면 구성은 개선에 따라 달라질 수 있습니다. 기록 형식처럼 사용자에게 중요한 변화는 앱 안내로 알려 드립니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">12. 약관의 변경</h3>
        <p className="sub mt-1.5">
          서비스의 주요 처리 방식이나 이용 조건이 달라지면 변경 내용과 시행일을 이 화면에 게시합니다.
        </p>
      </section>

      <section className="card card-pad">
        <h3 className="h-sec">13. 준거법</h3>
        <p className="sub mt-1.5">
          이 약관은 대한민국 법령을 따릅니다. (초안 — 정식 공개 전 법률 검토 필요)
        </p>
      </section>

      <p className="sub-2 pb-2 text-center">검토 중인 약관 초안 · 운영자 정보·문의 창구·법정 고지 확정 필요</p>
    </main>
  );
}
