/* 가록 사용법 안내(튜토리얼) — 장부 · 돌봄 (2026-11-19 대표가 준 역할 문서 45~60조)
   · 처음 그 서비스에 들어오면 「처음 쓰는 법」 하나만 한 번 보여 줍니다(이 기기에만 기록, 서버로 보내지 않음).
   · 나머지는 내 계정 창의 「사용법」에서 골라 봅니다 — 1단계 처음 쓰는 법 · 2단계 더 잘 쓰는 법 · 3단계 깊게 쓰는 법.
   · 한 화면에는 행동 하나만. 단계가 가리키는 단추가 지금 화면에 없으면 그 단계는 건너뜁니다.
   · 기능 · 화면을 바꾸면 아래 TOURS 의 단추(s) · 글(t, d)도 같은 판에서 고칩니다. 점검: node scripts/check-guide.js */
(function () {
  'use strict';
  if (window.DS_GUIDE || window.EW_CARE) return;
  var path = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  var SVC = /^\/(semteo|ledger)\//.test(path) ? 'ledger' : /^\/(pet|care)\//.test(path) ? 'care' : '';
  if (!SVC) return;

  function q(s) { try { return document.querySelector(s); } catch (e) { return null; } }
  function click(s) { var e = q(s); if (e) e.click(); }
  function seen(e) {
    if (!e) return false;
    var r = e.getBoundingClientRect(), c = getComputedStyle(e);
    return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none';
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ---------- 내용 ---------- */
  /* 장부: 「전체」에는 탭 · 기록 줄이 없으므로 「나」 공간의 대시보드에서 안내합니다(화면을 그리는 중이면 몇 번 다시 누름) */
  var ledgerHome = function () {
    var n = 0;
    function tryIt() {
      if (seen(q('[data-tab=dash]'))) { if (q('[data-tab=dash]:not(.on)')) click('[data-tab=dash]'); return wait(300); }
      if (++n > 6) return 0;
      click('.spmode [data-sp=me]');
      return wait(450).then(tryIt);
    }
    return tryIt();
  };
  var careHome = function () { try { if (typeof S !== 'undefined' && S.route !== 'today') click('[data-act=route][data-v=today]'); } catch (e) {} };
  var TOURS = {
    ledger: [
      { id: 'start', lv: 1, title: '장부 처음 쓰는 법', sub: '기록 · 수정 · 삭제 · 공간 · 메뉴', pre: ledgerHome, steps: [
        { t: '장부는 이렇게 씁니다', d: '돈을 쓰거나 받았을 때, 물건을 샀을 때 바로 남겨 두는 곳입니다. 짧은 안내 몇 단계만 따라 해 보시길 바랍니다.' },
        { s: '#ds-qa', t: '한 줄로 바로 기록', d: '오늘 점심을 사 먹었다면 「점심 9,000」이라고 입력하고 「기록」을 누릅니다. 지출로 알맞게 들어갑니다.' },
        { s: '[data-form="book:expense"]', t: '칸을 채워서 기록', d: '날짜 · 분류 · 결제 수단(카드 · 현금 · 계좌이체 등)까지 직접 정하려면 「지출 기록」을 누릅니다. 이 줄을 옆으로 밀면 수입 · 물건 · 주고받은 돈 단추도 있고, 많이 누른 단추가 앞으로 옵니다.' },
        { s: '.row[data-ebook]', t: '수정 · 삭제', d: '잘못 입력한 기록은 그 줄을 누릅니다. 열린 창에서 수정하고, 삭제는 한 번 더 눌러야 삭제됩니다.',
          alt: '[data-tab=manage]', altD: '기록을 남긴 뒤 「관리」에서 그 줄을 누르면 수정할 수 있습니다. 삭제는 한 번 더 눌러야 삭제됩니다.' },
        { s: '.spmode', t: '공간 바꾸기', d: '나 · 가족 · 사업 기록은 공간마다 따로 모입니다. 맨 위 줄에서 형태를 고르면, 그 아래에 그 형태의 공간들이 나옵니다. 지금 보는 공간은 테두리로 표시됩니다.' },
        { s: '[data-tab=dash]', box: 'parent', t: '메뉴', d: '대시보드는 이번 달 요약, 관리는 모든 기록, 보고서는 달마다의 흐름, 설정은 공간 그림 · 색 꾸미기입니다.' },
        { s: '#acBtn', t: '다시 보기', d: '이 안내와 다른 사용법은 오른쪽 위 동그라미를 누르고 「사용법」에서 언제든 다시 볼 수 있습니다.' }
      ] },
      { id: 'asset', lv: 2, title: '산 물건을 물건으로 남기기', sub: '구매 가격 · 현재 가치 · 처분', pre: ledgerHome, steps: [
        { t: '왜 물건으로 남기나요', d: '노트북처럼 오래 쓰는 물건은 지금 가치가 얼마인지, 팔 때 얼마쯤 받을지 함께 볼 수 있습니다.' },
        { s: '.row[data-ebook]', t: '지출에서 바로 넘기기', d: '지출 기록 줄을 누르면 창 아래에 「이 지출을 물건으로 남기기」가 있습니다. 누르면 이름 · 구매 가격 · 구매일이 그대로 넘어갑니다.' },
        { s: '[data-newasset]', t: '물건만 따로 등록', d: '지출 기록 없이 바로 등록하려면 「물건 등록」을 누릅니다. 나중에 물건 화면의 「지출로 남기기」를 누르면 구매 가격 · 구매일로 지출 기록 창이 채워집니다.' }
      ] },
      { id: 'inst', lv: 2, title: '카드 할부 기록하기', sub: '회차 · 무이자 · 유이자', pre: ledgerHome, steps: [
        { s: '[data-form="book:expense"]', t: '할부로 결제', d: '카드 할부로 샀다면 「지출 기록」 창에서 결제 수단을 「카드」로 고르고 「할부로 결제」를 켠 뒤 몇 개월 · 결제일 · 무이자 / 유이자를 정합니다. 유이자는 수수료율을 넣으면 달마다 나갈 금액을 계산해 드립니다. 아직 결제일이 오지 않은 회차는 그날 장부에 기록됩니다. 잘못 넣었으면 대시보드 「할부 결제」의 「회차 모두 보기」에서 한꺼번에 삭제합니다.' },
        { t: '회차 보기', d: '저장하면 달마다 나갈 금액이 장부에 한 줄씩 들어가고, 대시보드의 「할부 결제」에서 몇 회차까지 결제했는지와 남은 금액을 봅니다.' }
      ] },
      { id: 'give', lv: 2, title: '빌려준 돈 · 받을 돈 챙기기', sub: '주고받은 돈 · 함께 보기', pre: ledgerHome, steps: [
        { s: '[data-give]', t: '빌려준 돈 기록', d: '친구에게 50,000원을 빌려줬다면 「주고받은 돈」을 누르고 「빌려준 돈」으로 기록합니다.' },
        { t: '돌려받았을 때', d: '돈을 돌려받으면 같은 사람으로 「돌려받음」을 한 번 더 기록합니다. 남은 금액을 사람마다 계산해 보여 드립니다.' },
        { t: '몇 달에 나눠 갚기', d: '8개월에 나눠 갚기로 했다면 기록할 때 「몇 달에 나눠서 갚기」를 켜고 횟수와 매달 며칠을 입력합니다. 회차마다 갚았는지와 다음 갚을 날을 보여 드리고, 갚을 날은 「다가오는 일」에도 나옵니다.' },
        { t: '상대와 함께 보기', d: '상대가 가록에서 연결된 가족 · 사업 · 돌봄 계정이면 「누구와」 목록 맨 위에 보입니다. 저장하면 상대에게 알림이 가고, 승인하면 함께 봅니다. 수정 · 삭제는 기록한 사람만 할 수 있습니다.' }
      ] },
      { id: 'space', lv: 2, title: '목적별 공간 만들기', sub: '가족 살림 · 가게를 따로', pre: ledgerHome, steps: [
        { s: '[data-spmanage]', t: '공간 만들기', d: '가족 살림이나 가게처럼 목적이 다르면 공간을 따로 만듭니다. 「＋ 공간」을 누르고 형태를 선택한 뒤 이름을 입력합니다.' },
        { t: '공간마다 따로 쓰는 장부', d: '가족 · 사업 공간은 따로 쓰는 장부입니다. 그 공간에서 기록한 건은 그 공간에만 남고, 초대받은 사람이 「수락」을 누르면 함께 씁니다. 공간마다 함께 쓰는 사람은 그 공간의 「설정」에서 봅니다. 내 장부의 기록은 「내 장부에서 공유」로 고른 건만 올라갑니다.' },
        { t: '목표부터 정하기', d: '공간 대시보드 맨 위 「목표 정하기」에서 내 집 마련 · 여행 같은 목표(사업은 이익 키우기 · 지점 늘리기 등)와 금액 · 기간을 넣으면, 지난 세 달 기록으로 달마다 모을 돈과 줄이면 좋을 지출을 계산해 드립니다.' },
        { t: '공간마다 한 달 예산', d: '「전체」에서 공간 카드 아래 「+ 한 달 예산 정하기」로 예산을 정하면, 이번 달 지출이 예산의 50 · 80 · 100%에 이를 때 알림으로 알려 드립니다.' },
        { t: '일정 · 물건도 공간으로', d: '일정은 캘린더에서 그 줄을 누르고 「어느 공간의 일정입니까?」에서, 물건은 수정 창에서 공간을 고르면 그 공간 화면에 보입니다. 장부를 만든 공간이면 함께 쓰는 사람에게도 보입니다.' },
        { s: '[data-spmanage]', t: '순서 바꾸기', d: '같은 창에서 화살표를 누르면 공간 순서를 바꿀 수 있습니다. 공간은 5개까지 만들 수 있습니다.' }
      ] },
      { id: 'note', lv: 2, title: '기록에 말풍선 남기기', sub: '나만 보는 메모 · @부르기 · 답글', pre: ledgerHome, steps: [
        { t: '언제 쓰나요', d: '기록에 「왜 샀는지」 「누구와 이야기했는지」를 남겨 두면 나중에 그때 상황을 다시 보기 쉽습니다.' },
        { s: '.nbub', t: '말풍선 누르기', d: '기록 줄 끝의 말풍선을 누르고 짧게 입력합니다. 장부를 함께 보는 가족은 @이름으로 불러 알림을 보낼 수 있습니다.',
          altD: '기록을 남기면 줄 끝에 말풍선 단추가 생깁니다. 누르고 짧게 입력하면 됩니다.' }
      ] },
      { id: 'plan', lv: 2, title: '계획 세우고 지출로 옮기기', sub: '가족 여행 · 이사 같은 큰일', pre: ledgerHome, steps: [
        { s: '[data-newplan]', t: '새 계획', d: '가족 여행처럼 돈이 드는 일은 「새 계획」에 예산과 할 일을 정리해 둡니다.' },
        { t: '결제하면 지출로', d: '계획 지출을 열어 「결제 완료」에 체크하면 장부 지출에도 함께 들어갑니다.' },
        { t: '이미 쓴 돈 불러오기', d: '이미 장부에 기록한 지출은 계획 화면의 「내 지출에서 불러오기」로 골라 이 계획에 잇습니다. 장부에 다시 기록하지 않아 두 번 세지 않고, 장부에서 고치면 계획에도 함께 바뀝니다.' },
        { t: '함께 준비하기', d: '계획 화면의 「함께하는 사람」에서 「+ 함께할 사람」을 누르면 연결된 계정이나 메일로 가족을 부를 수 있습니다. 받은 사람이 「함께하기」를 누르면 할 일과 지출을 같이 봅니다.' },
        { t: '할 일마다 말풍선', d: '할 일 · 지출 줄 오른쪽 말풍선으로 @부르기 · 답글 · 해결을 남깁니다. 그 계획을 함께하는 사람만 봅니다.' }
      ] },
      { id: 'detail', lv: 2, title: '지출을 걸러 보기', sub: '분류 · 사람 · 검색', pre: ledgerHome, steps: [
        { s: '[data-sd]', t: '지출 카드 누르기', d: '이번 달 지출 카드를 누르면 분류 · 사람 · 결제 수단별로 골라 보고, 메모를 검색하고, 금액 큰 순으로 볼 수 있습니다. 달도 앞뒤로 넘길 수 있습니다.' }
      ] },
      { id: 'report', lv: 2, title: '달마다 흐름 보기', sub: '보고서', pre: ledgerHome, steps: [
        { s: '[data-tab=report]', t: '보고서', d: '「보고서」에서 달마다 지출 · 수입과 분류별 비중을 봅니다. 많이 쓴 분류부터 보여 드립니다.' }
      ] },
      { id: 'bulk', lv: 3, title: 'AI로 한꺼번에 입력', sub: '카드 내역 · 엑셀 정리', pre: ledgerHome, steps: [
        { s: '[data-bulk]', t: '한꺼번에 넣기', d: '카드 내역이나 엑셀을 AI에 정리하게 한 뒤 결과를 붙여 넣으면 여러 줄을 한 번에 넣습니다. 넣기 전에 미리 보여 드리고, 「넣기」를 눌러야 저장됩니다.' }
      ] },
      { id: 'backup', lv: 3, title: '백업 받아 두기', sub: '기기를 바꿀 때를 대비', steps: [
        { s: '#acBtn', t: '백업', d: '오른쪽 위 동그라미를 누르고 「계정 설정」에서 내 기록을 파일로 받아 둘 수 있습니다.' }
      ] }
    ],
    care: [
      { id: 'start', lv: 1, title: '돌봄 처음 쓰는 법', sub: '기록 · 수정 · 삭제 · 아이 바꾸기 · 메뉴', pre: careHome, steps: [
        { t: '돌봄은 이렇게 씁니다', d: '아이와 지낸 하루를 그때그때 남겨 두는 곳입니다. 쌓인 기록으로 건강 흐름과 알러지 영향을 함께 보여 드립니다.' },
        { s: '#ds-qa', t: '한 줄로 바로 기록', d: '밥을 줬다면 「밥 40g」, 산책을 다녀왔다면 「산책 30분」처럼 입력하고 「기록」을 누릅니다.' },
        { s: '.sf-big[data-act=walk-start]', t: '단추로 기록', d: '산책을 나갈 때 「산책 시작」을 누르면 시간을 잽니다. 이 줄을 옆으로 밀면 밥 · 물 · 대변 · 약 기록 단추가 있습니다. 많이 누른 단추가 앞으로 옵니다.' },
        { s: '[data-act=edit-log],[data-act=walk-note],[data-act=h-poop-edit],[data-act=h-pee-edit]', t: '수정 · 삭제', d: '남긴 기록은 「최근 3일 기록」에서 「수정」 · 「삭제」를 누릅니다. 삭제는 한 번 더 확인한 뒤 삭제됩니다.',
          altD: '기록을 남기면 대시보드의 「최근 3일 기록」에 보이고, 거기서 수정 · 삭제할 수 있습니다.' },
        { s: '.sf-pc', box: 'parent', t: '아이 바꾸기', d: '아이가 여럿이면 맨 위 이름표를 눌러 바꿉니다. 「＋ 프로필」로 아이를 추가합니다.' },
        { s: '[data-t=dash]', box: 'parent', t: '메뉴', d: '관리에는 한꺼번에 넣기 · 함께 관리 · 성분 분석이, 보고서에는 건강 흐름이, 설정에는 아이 프로필이 있습니다.' },
        { s: '#ds-cbar a.cb-ic[href$="/account.html"]', t: '다시 보기', d: '이 안내와 다른 사용법은 오른쪽 위 동그라미를 누르고 「사용법」에서 언제든 다시 볼 수 있습니다.' }
      ] },
      { id: 'family', lv: 2, title: '가족과 함께 돌보기', sub: '함께 관리 · 사람마다 권한', pre: function () { click('[data-t=manage]'); return wait(500).then(function () { click('[data-chip=share]'); }); }, steps: [
        { t: '왜 함께 보나요', d: '「오늘 약 먹였어?」라고 물어볼 필요 없이, 가족이 남긴 기록을 바로 확인할 수 있습니다.' },
        { s: '[data-chip=share]', t: '가족 초대', d: '「관리」의 「함께 관리」에서 가족을 초대하면 같은 아이 기록을 함께 봅니다.' },
        { t: '사람마다 권한', d: '내 계정의 「계정 설정」 → 함께 쓰기에서 사람마다 보기 · 추가 · 수정 · 삭제를 정할 수 있습니다. 같은 곳의 「산책 코스 그림 자동으로 함께 보기」를 켜면 산책 코스 그림이 모두 함께 보입니다.' }
      ] },
      { id: 'scan', lv: 2, title: '사료 성분 확인하기', sub: 'AI 문구 복사 → 붙여 넣기', pre: function () { click('[data-act=route][data-v=scan]'); }, steps: [
        { s: '#scanAiPrompt', box: 'parent', t: '문구 복사', d: '사료 봉투의 원재료 목록을 사진으로 찍고, 「문구 복사」를 눌러 사진과 함께 AI에 보냅니다.' },
        { s: '#ingText', t: '붙여 넣고 분석', d: 'AI가 돌려준 한 줄을 이 칸에 붙여 넣고 「분석하기」를 누르면 아이의 알러지 기준으로 읽어 드립니다. 참고용입니다.' }
      ] },
      { id: 'meds', lv: 2, title: '약 챙기기', sub: '투약 시각 · 투약 완료', pre: careHome, steps: [
        { s: '.sf-big[data-v=meds]', t: '약 등록', d: '「약 기록」에서 약 이름과 투약 시각을 등록해 두면, 먹인 뒤 「투약 완료」만 누르면 됩니다.' },
        { t: '가족과 함께', d: '함께 관리하는 가족도 같은 기록을 보므로, 두 번 먹이는 일을 줄이는 데 도움이 됩니다.' }
      ] },
      { id: 'insight', lv: 2, title: '기록 분석 보기', sub: '알러지 영향 · 건강 흐름', pre: careHome, steps: [
        { s: '[data-dsf-go]', t: '펼쳐 보기', d: '기록이 쌓이면 알러지 영향 · 투약 · 건강 흐름을 여기서 펼쳐 봅니다. 기록에서 함께 나타난 것을 보여 드리는 참고용이며 진단이 아닙니다.' }
      ] },
      { id: 'bulk', lv: 3, title: '가진 기록 한꺼번에 넣기', sub: '엑셀 · 메모 · 사진', pre: function () { click('[data-t=manage]'); return wait(500).then(function () { click('[data-chip=bulk]'); }); }, steps: [
        { s: '[data-act=b-copy-all]', t: '명령어 복사', d: '쓰던 엑셀 · 메모 · 사진이 있으면 「명령어 복사」를 누르고 파일과 함께 AI에 올립니다.' },
        { s: '#bAll', t: '결과 붙여 넣기', d: 'AI가 돌려준 결과를 여기에 붙여 넣고 「확인하고 넣기」를 누릅니다. 넣기 전에 미리 보여 드립니다.' }
      ] },
      { id: 'backup', lv: 3, title: '백업 받아 두기', sub: '기기를 바꿀 때를 대비', steps: [
        { s: '#ds-cbar a.cb-ic[href$="/account.html"]', t: '백업', d: '오른쪽 위 동그라미를 누르고 「계정 설정」에서 내 기록을 파일로 받아 둘 수 있습니다.' }
      ] }
    ]
  };
  var LIST = TOURS[SVC];
  var LV = { 1: '처음 쓰는 법', 2: '더 잘 쓰는 법', 3: '깊게 쓰는 법' };

  /* ---------- 모양 ---------- */
  function css() {
    if (q('#ds-gd-css')) return;
    var s = document.createElement('style'); s.id = 'ds-gd-css';
    s.textContent =
      '#ds-gd{position:fixed;inset:0;z-index:2147483600}' +
      '#ds-gd .hole{position:fixed;border-radius:16px;box-shadow:0 0 0 9999px rgba(20,16,12,.62);border:2px solid var(--u-acc,#A8432F);transition:all .22s;pointer-events:none}' +
      '#ds-gd .hole.none{border:0;width:0!important;height:0!important;left:50%!important;top:50%!important}' +
      '#ds-gd .cd{position:fixed;box-sizing:border-box;width:min(360px,calc(100vw - 32px));background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:22px;padding:20px 20px 14px;box-shadow:0 18px 50px rgba(0,0,0,.25)}' +
      '#ds-gd .k{font-size:13px;font-weight:700;color:var(--u-acc,#A8432F);margin-bottom:6px}' +
      '#ds-gd h3{margin:0 0 8px;font-size:18px;font-weight:800;line-height:1.4;word-break:keep-all}' +
      '#ds-gd p{margin:0;font-size:15.5px;line-height:1.7;color:var(--u-ink2,#3D362E);word-break:keep-all}' +
      '#ds-gd .br{display:flex;align-items:center;gap:6px;margin-top:16px}#ds-gd .dt{display:flex;gap:5px;flex:1}' +
      '#ds-gd .dt i{width:7px;height:7px;border-radius:50%;background:var(--u-hair2,#CFC6B8)}#ds-gd .dt i.on{background:var(--u-acc,#A8432F)}' +
      '#ds-gd button,#ds-gdm button{font:inherit;cursor:pointer}' +
      '#ds-gd .br button{min-height:44px;padding:0 12px;border:0;background:none;color:var(--u-mid,#6B6359);font-size:15px;border-radius:999px}' +
      '#ds-gd .br button.p{background:var(--u-acc,#A8432F);color:var(--u-on,#fff);font-weight:700;padding:0 20px}' +
      '#ds-gd button:focus-visible,#ds-gdm button:focus-visible{outline:2px solid var(--u-ink,#1F1B16);outline-offset:2px}' +
      '#ds-gdm{position:fixed;inset:0;z-index:2147483590;background:rgba(20,16,12,.45);display:flex;align-items:flex-end;justify-content:center}' +
      '#ds-gdm .sh{width:min(560px,100%);max-height:86vh;overflow:auto;box-sizing:border-box;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:24px 24px 0 0;padding:18px 18px calc(22px + env(safe-area-inset-bottom))}' +
      '@media (min-width:700px){#ds-gdm{align-items:center}#ds-gdm .sh{border-radius:24px}}' +
      '#ds-gdm .hd{display:flex;align-items:center;gap:10px;margin-bottom:6px}#ds-gdm .hd b{flex:1;font-size:19px;font-weight:800}' +
      '#ds-gdm .x{width:44px;height:44px;border-radius:50%;border:1.5px solid var(--u-hair2,#CFC6B8);background:none;color:var(--u-ink,#1F1B16);display:grid;place-items:center}' +
      '#ds-gdm h4{margin:16px 0 6px;font-size:14px;color:var(--u-mid,#6B6359);font-weight:700}' +
      '#ds-gdm .it{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:10px 4px;border:0;border-top:1px solid var(--u-hair,#E4DCCF);background:none;color:inherit;text-align:left}' +
      '#ds-gdm .it .n{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:800;background:var(--u-soft,#F1E4DF);color:var(--u-acc,#A8432F)}' +
      '#ds-gdm .it .t{flex:1;display:flex;flex-direction:column;gap:2px}#ds-gdm .it .t b{font-size:16px}#ds-gdm .it .t small{font-size:13.5px;color:var(--u-mid,#6B6359)}' +
      '@media (prefers-reduced-motion:reduce){#ds-gd .hole{transition:none}}';
    document.head.appendChild(s);
  }

  /* ---------- 안내 진행 ---------- */
  var st = null;
  function pick(x) {
    if (!x.s) return null;
    var list = []; try { list = document.querySelectorAll(x.s); } catch (e) {}
    for (var i = 0; i < list.length; i++) if (seen(list[i])) return x.box === 'parent' ? list[i].parentElement : list[i];
    if (x.alt) { var a = q(x.alt); if (seen(a)) return a; }
    return null;
  }
  function usable(x) { return !x.s || pick(x) || x.altD; }
  function place() {
    if (!st) return;
    var x = st.list[st.i], el = pick(x), hole = st.hole, cd = st.cd, vw = innerWidth, vh = innerHeight, M = 14;
    if (el) {
      var r = el.getBoundingClientRect(), p = 6;
      hole.className = 'hole';
      hole.style.cssText = 'left:' + (r.left - p) + 'px;top:' + (r.top - p) + 'px;width:' + (r.width + p * 2) + 'px;height:' + (r.height + p * 2) + 'px';
      var ch = cd.offsetHeight, cw = cd.offsetWidth, top;
      if (vh - r.bottom - p >= ch + M + 12) top = r.bottom + p + 12;
      else if (r.top - p >= ch + M + 12) top = r.top - p - 12 - ch;
      else top = vh - ch - M;
      cd.style.top = Math.max(M, Math.min(top, vh - ch - M)) + 'px';
      cd.style.left = Math.min(Math.max(M, r.left + r.width / 2 - cw / 2), vw - cw - M) + 'px';
    } else {
      hole.className = 'hole none'; hole.style.cssText = '';
      cd.style.left = Math.max(M, (vw - cd.offsetWidth) / 2) + 'px';
      cd.style.top = Math.max(M, (vh - cd.offsetHeight) / 2) + 'px';
    }
  }
  function draw() {
    var x = st.list[st.i], n = st.list.length, last = st.i === n - 1, el = pick(x);
    if (el) { try { el.scrollIntoView({ block: 'center', behavior: 'instant' }); } catch (e) { el.scrollIntoView(); } }
    var dots = ''; for (var k = 0; k < n; k++) dots += '<i' + (k === st.i ? ' class="on"' : '') + '></i>';
    st.cd.innerHTML = '<div class="k"></div><h3></h3><p></p><div class="br"><div class="dt">' + dots + '</div>'
      + (last ? '' : '<button type="button" data-g="end">닫기</button>')
      + (st.i > 0 ? '<button type="button" data-g="prev">이전</button>' : '')
      + '<button type="button" class="p" data-g="next">' + (last ? '마치기' : '다음') + '</button></div>';
    st.cd.querySelector('.k').textContent = st.tour.title + ' · ' + (st.i + 1) + '/' + n;
    st.cd.querySelector('h3').textContent = x.t;
    st.cd.querySelector('p').textContent = (!el && x.s && x.altD) ? x.altD : x.d;
    place();
    var b = st.cd.querySelector('[data-g=next]'); if (b) try { b.focus({ preventScroll: true }); } catch (e) {}
  }
  function end() {
    if (!st) return;
    document.removeEventListener('keydown', st.key, true);
    removeEventListener('resize', st.rs); removeEventListener('scroll', st.rs, true);
    st.root.remove(); st = null; window.__dsGuideBusy = 0;
  }
  function run(id) {
    var tour = null; LIST.forEach(function (t) { if (t.id === id) tour = t; });
    if (!tour || st) return;
    window.__dsGuideBusy = 1;   /* 안내를 준비하는 동안 즐겨찾기 안내(install-prompt.js)가 겹쳐 뜨지 않게(2026-11-20 QA) */
    css(); closeMenu();
    Promise.resolve(tour.pre ? tour.pre() : 0).then(function () { return wait(tour.pre ? 600 : 0); }).then(function () {
      var list = tour.steps.filter(usable); if (!list.length || st) { if (!st) window.__dsGuideBusy = 0; return; }
      var root = document.createElement('div'); root.id = 'ds-gd';
      root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', tour.title);
      root.innerHTML = '<div class="hole none"></div><div class="cd" aria-live="polite"></div>';
      document.body.appendChild(root);
      st = { tour: tour, list: list, i: 0, root: root, hole: root.firstChild, cd: root.lastChild };
      st.rs = function () { place(); };
      st.key = function (e) {
        if (e.key === 'Escape') { e.preventDefault(); end(); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      };
      document.addEventListener('keydown', st.key, true);
      addEventListener('resize', st.rs); addEventListener('scroll', st.rs, true);
      root.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('button[data-g]'); if (!b) return;
        var g = b.getAttribute('data-g');
        if (g === 'end') end(); else if (g === 'prev') step(-1); else step(1);
      });
      draw();
    });
  }
  function step(d) {
    var j = st.i + d;
    if (j >= st.list.length) return end();
    if (j < 0) return;
    st.i = j; draw();
  }

  /* ---------- 사용법 목록(내 계정 창의 「사용법」) ---------- */
  function closeMenu() { var m = q('#ds-gdm'); if (m) m.remove(); }
  function menu() {
    css(); closeMenu();
    var name = SVC === 'ledger' ? '장부' : '돌봄';
    var h = '<div class="sh"><div class="hd"><b>' + name + ' 사용법</b><button type="button" class="x" data-m="x" aria-label="닫기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
    [1, 2, 3].forEach(function (lv) {
      var items = LIST.filter(function (t) { return t.lv === lv; }); if (!items.length) return;
      h += '<h4>' + lv + '단계 · ' + LV[lv] + '</h4>';
      items.forEach(function (t, i) { h += '<button type="button" class="it" data-run="' + t.id + '"><span class="n">' + (i + 1) + '</span><span class="t"><b></b><small></small></span><span aria-hidden="true">›</span></button>'; });
    });
    var w = document.createElement('div'); w.id = 'ds-gdm'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', name + ' 사용법');
    w.innerHTML = h + '</div>';
    [].forEach.call(w.querySelectorAll('[data-run]'), function (b) {
      LIST.forEach(function (t) { if (t.id === b.getAttribute('data-run')) { b.querySelector('b').textContent = t.title; b.querySelector('small').textContent = t.sub; } });
    });
    w.addEventListener('click', function (e) {
      var t = e.target; if (t === w || (t.closest && t.closest('[data-m=x]'))) return closeMenu();
      var r = t.closest && t.closest('[data-run]'); if (r) run(r.getAttribute('data-run'));
    });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { closeMenu(); document.removeEventListener('keydown', k); } });
    document.body.appendChild(w);
    var x = w.querySelector('.x'); if (x) try { x.focus(); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href="#ds-guide"]') : null; if (!a) return;
    e.preventDefault();
    try { if (typeof window.DS_GUIDE_CLOSE === 'function') window.DS_GUIDE_CLOSE(); } catch (x) {}
    setTimeout(menu, 60);
  });

  /* ---------- 처음 한 번 저절로 ---------- */
  var KEY = 'ds.guide.' + SVC + '.start';
  function busy() {
    var sel = ['#ds-cs', '#ds-acsh', '#ds-gdm', '#ds-gd', '.lvi-wrap', '#ds-ending', '#ds-intro', '#modal.on', '#sheet.on', '#sheetWrap.on', '#sheetWrap:not([hidden])', '.sheet-wrap.on', '[data-act=onb-next]', '#onb.on', '#ds-hp', '#ds-hret'];
    try { if (sessionStorage.getItem('ds.help.ret')) return true; } catch (e) {}   /* 기능 도움말에서 바로가기로 온 중이면 처음 안내를 띄우지 않음 */
    for (var i = 0; i < sel.length; i++) if (seen(q(sel[i]))) return true;
    return window.__dsNotice === 'shown' || window.__dsNotice === 'pending';
  }
  function ready() {
    if (SVC === 'ledger') return seen(q('#ds-qa')) && seen(q('.spmode'));
    return seen(q('#ds-qa')) && seen(q('.sf-big'));
  }
  try { if (localStorage.getItem(KEY)) return expose(); } catch (e) { return expose(); }
  var tries = 0, iv = setInterval(function () {
    if (++tries > 120) return clearInterval(iv);
    if (!ready() || busy()) return;
    clearInterval(iv);
    setTimeout(function () {
      if (busy() || !ready()) { try { localStorage.removeItem(KEY); } catch (e) {} return; }
      try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
      run('start');
    }, 900);
  }, 500);
  /* 2026-11-20 대표 「분홍 바탕」: 계정 기록을 받아 온 뒤 늦게 열리는 첫 등록 화면(#onb) 위에서 안내가 돌면,
     안내의 강조 테두리가 등록 화면 글자 위에 겹쳐 보였습니다. 첫 등록 화면이 열리면 처음 안내는 조용히 닫고 다음에 다시 띄웁니다. */
  var onbIv = setInterval(function () {
    if (++onbTick > 240) return clearInterval(onbIv);
    if (!st || st.tour.id !== 'start') return;
    if (seen(q('#onb.on')) || seen(q('[data-act=onb-next]'))) { end(); try { localStorage.removeItem(KEY); } catch (e) {} }
  }, 400), onbTick = 0;
  expose();
  function expose() { window.DS_GUIDE = { run: run, menu: menu, tours: LIST, svc: SVC }; }
})();
