/* DATASMITH 서비스 튜토리얼 — Asset · Pet · CV · Business · Workout 공통. 핵심 기능 위주의 짧은 안내.
   · 처음 들어왔을 때 1회 자동 표시(건너뛰기 가능), 이후에는 왼쪽 아래 「?」 버튼과 내 계정 > 튜토리얼에서 다시 볼 수 있습니다.
   · 마지막 장에서 컨설팅 문의(/consulting.html)로 바로 갈 수 있습니다.
   · 봤는지 여부는 이 기기 브라우저(localStorage 'ds.tour.<서비스>.v1')에만 저장하며 서버로 보내지 않습니다. */
(function () {
  'use strict';
  if (window.DS_SVCTOUR) return;
  var P = location.pathname;
  var T = {
    asset: { name: 'DATASMITH Asset', steps: [
      ['내 자산을 한곳에 모아요', '자산을 등록하면 지금 가치와 처분했을 때의 손익을 자동으로 계산해 리포트로 보여 드려요.'],
      ['자산 등록하기', '이름·구입가·구입일 같은 정보를 입력하고, 사진이나 영수증도 붙일 수 있어요. 영수증 글자 읽기는 보조 기능이라 입력된 값이 맞는지 꼭 확인해 주세요.'],
      ['가치와 비용 보기', '감가상각, 하루 사용 비용, 처분 손익이 자동으로 계산돼요. 중고 시세 참고 링크와 구독·고정비 금액이 바뀐 이력도 볼 수 있어요.'],
      ['많은 자료는 한 번에', '여러 자산은 일괄 등록·수정으로 한꺼번에 정리하고, 데이터 내보내기로 백업해 둘 수 있어요. 필요하면 백업 파일로 복원해요.'],
      ['함께 쓰기', '가족·워크스페이스와 함께 관리하고 자산을 공유할 수 있어요. 공유 범위는 내가 정합니다.']
    ] },
    pet: { name: 'DATASMITH Pet', steps: [
      ['반려동물의 하루를 기록해요', '접종·건강·식사·산책 기록을 쌓아 일정과 변화를 놓치지 않게 도와드려요. 진단이 아닌 참고 정보이며, 건강 문제는 수의사와 상담해 주세요.'],
      ['반려동물 등록하기', '이름·종·성별·체중 같은 기본 정보를 등록하면 모든 기록이 그 아이 기준으로 모여요.'],
      ['건강·활동 기록', '예방접종, 체중, 건강 기록과 산책(거리·시간), 배변·음수량을 남겨요. 산책 위치(GPS)는 허용했을 때만 사용돼요.'],
      ['급여와 알러지 참고 분석', '급여한 사료·간식의 성분과 행동 기록을 함께 보고 알러지 의심도를 참고용으로 알려 드려요. 사료 칼로리도 기록할 수 있어요.'],
      ['함께 쓰기와 통계', '공동 보호자와 함께 기록하고, 산책 파티·사진 게시판을 이용할 수 있어요. 통계·리포트에서 변화를 한눈에 확인하세요.']
    ] },
    cv: { name: 'DATASMITH CV', steps: [
      ['경력을 쌓아 두고 문서로 만들어요', '경력·경험·성과를 기록해 두었다가 필요할 때 목적에 맞는 이력서·포트폴리오 문서로 정리해요.'],
      ['문서 등록·수정', '경력·프로젝트·기술 등을 섹션별로 입력하고 언제든 고칠 수 있어요.'],
      ['PDF 저장·번역', 'PDF로 저장하거나 인쇄할 수 있고, 영문 자동 번역은 참고용이에요. 공유하기 전에 번역 내용을 직접 확인해 주세요.'],
      ['공유와 접근 관리', '문서마다 고유 ID로 공유하고, 초대·열람 코드를 발급하거나 만료·회수할 수 있어요. 누가 볼 수 있는지는 내가 정합니다.'],
      ['열람 요청', '열람자가 추가 정보를 요청하면 안내 메일로 알려 드려요. 요청에 맞춰 내용을 보완하세요.']
    ] },
    business: { name: 'DATASMITH Business', steps: [
      ['매출과 비용을 기록하면 손익이 보여요', '원가와 영업이익을 자동으로 계산해 대시보드로 보여 드려요. 세무·회계 자문이 아닌 참고 자료예요.'],
      ['업종 고르고 항목 정하기', '카페·식당·프리랜서·1인 사업자 템플릿으로 시작하고, 항목은 직접 추가·수정할 수 있어요.'],
      ['매출·원가·운영비 입력', '날짜와 금액을 입력하면 영업이익(손실)과 원가율, 손익분기점, 월별 추이가 자동으로 계산돼요.'],
      ['재고·고정비·감가상각', '재고 회전율과 유통기한·안전재고 알림, 매달 나가는 고정비 한 번에 기록, 자산 감가상각 계산을 지원해요.'],
      ['세금 계산기와 보고서', '3.3%·부가세·종합소득세·법인세 계산에는 출처 링크가 함께 나와요(참고용, 중요한 신고는 세무 전문가와 상담). 월간·연간 보고서는 PDF·엑셀로 내보내요.'],
      ['거래처·목표·멤버 공유', '미수금/미지급금과 기한 알림, 월 목표 달성률을 보고, 초대 코드로 멤버를 초대해 메뉴별 권한을 정할 수 있어요.']
    ] },
    workout: { name: 'DATASMITH Workout', steps: [
      ['종합 운동 기록 관리', '헬스·골프·러닝 등 어떤 운동이든 기록하고, 보고서로 돌아볼 수 있어요. 의학·건강 상담이 아닌 기록 도구예요.'],
      ['입력 탭: 운동 기록하기', '종목을 고르고 스톱워치를 켜 기록해요. 헬스는 몸 그림에서 부위를 누르고 운동·무게·횟수를 정하면 세트·휴식을 안내해 드려요. ▶ 버튼으로 동작 그림도 볼 수 있어요.'],
      ['관리 탭: 요일과 기록 방식', '운동하는 요일을 고르고, 종목을 추가하세요. 골프 18홀처럼 내 종목의 기록 방식(구간·항목)을 직접 만들 수 있고, 튜토리얼과 미리보기로 먼저 체험해요.'],
      ['보고서 탭', '월별 운동 시간·횟수와 종목별 평균·최소·최대를 보고, 「내 보고서 항목」으로 보고 싶은 값과 계산 방식을 직접 정해요.'],
      ['설정 탭: 몸 정보 (선택)', '동의하고 키·몸무게를 입력하면 예상 소모 칼로리를, 인바디 JSON을 올리면 참고용 분석을 보여 드려요. 언제든 삭제할 수 있어요.'],
      ['커뮤니티 (선택)', '켜면 공개로 정한 운동과 내가 만든 기록 방식을 공유하고 다른 사람의 방식을 불러올 수 있어요. 기본은 꺼짐이에요.']
    ] }
  };
  function svcKey() {
    var m = P.match(/^\/datasmith-(asset|pet|cv|business|workout)(\/|$)/); return m ? m[1] : null;
  }
  function colors(key) {
    var a = window.DS_SERVICES || [], x = a.filter(function (s) { return s.key === key; })[0] || {}, dk = document.documentElement.getAttribute('data-ds-theme') !== 'light';
    return dk ? (x.dark || '#E3C98F') : (x.light || '#8A5F10');
  }
  function css() {
    if (document.getElementById('ds-st-css')) return;
    var s = document.createElement('style'); s.id = 'ds-st-css';
    s.textContent = '#ds-st{position:fixed;inset:0;z-index:2147483600;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(8,8,10,.72)}'
      + '#ds-st .c{width:min(380px,100%);box-sizing:border-box;background:#141417;color:#F4F3EF;border:1px solid rgba(244,243,239,.2);border-radius:16px;padding:20px 20px 16px;box-shadow:0 16px 48px rgba(0,0,0,.4);font-family:"Pretendard Variable",Pretendard,system-ui,sans-serif}'
      + 'html[data-ds-theme=light] #ds-st .c{background:#fff;color:#1A1A1D;border-color:rgba(10,10,11,.14)}'
      + '#ds-st .k{font-size:10.5px;letter-spacing:.14em;margin-bottom:10px;display:flex;justify-content:space-between;color:var(--a)}'
      + '#ds-st .n{width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px;background:var(--a);color:#111;margin-bottom:10px}'
      + '#ds-st h3{margin:0 0 8px;font-size:17px;line-height:1.4;word-break:keep-all}'
      + '#ds-st p{margin:0;font-size:13.5px;line-height:1.8;opacity:.78;word-break:keep-all}'
      + '#ds-st .bar{display:flex;align-items:center;gap:8px;margin-top:18px}#ds-st .dots{display:flex;gap:5px;flex:1;flex-wrap:wrap}'
      + '#ds-st .dots i{width:6px;height:6px;border-radius:50%;background:rgba(127,127,127,.4)}#ds-st .dots i.on{background:var(--a);width:16px;border-radius:3px}'
      + '#ds-st button{font:inherit;font-size:13px;min-height:42px;padding:0 16px;border-radius:10px;cursor:pointer;border:1px solid rgba(127,127,127,.45);background:none;color:inherit}'
      + '#ds-st button.pri{background:var(--a);border-color:var(--a);color:#111;font-weight:700}#ds-st button.skip{border-color:transparent;opacity:.65;padding:0 8px}'
      + '#ds-st .cs{margin-top:14px;padding:12px;border:1px dashed var(--a);border-radius:12px;font-size:12.5px;line-height:1.7}'
      + '#ds-st .cs button{width:100%;margin-top:8px}'
      + '#ds-st button:focus-visible{outline:2px solid var(--a);outline-offset:2px}'
      + '#ds-help{position:fixed;left:66px;bottom:calc(14px + env(safe-area-inset-bottom));width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;z-index:90;font:700 18px/1 system-ui,sans-serif;background:#18181B;color:var(--a,#E3C98F);border:1.5px solid var(--a,#E3C98F);box-shadow:0 2px 10px rgba(0,0,0,.18);-webkit-tap-highlight-color:transparent}'
      + 'html[data-ds-theme=light] #ds-help{background:#fff}@media print{#ds-help{display:none}}';
    document.head.appendChild(s);
  }
  var st = null;
  function K(k) { return 'ds.tour.' + k + '.v1'; }
  function get(k) { try { return localStorage.getItem(K(k)); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(K(k), v); } catch (e) {} }
  function end(why) {
    if (!st) return; document.removeEventListener('keydown', st.key, true); st.root.remove(); set(st.k, why); var h = document.getElementById('ds-help'); st = null; if (h) h.focus();
  }
  function render() {
    var t = T[st.k], n = t.steps.length + 1, i = st.i, last = i === n - 1, c = st.root.querySelector('.c'), dots = '';
    for (var j = 0; j < n; j++) dots += '<i' + (j === i ? ' class="on"' : '') + '></i>';
    var h;
    if (!last) { var s = t.steps[i]; h = '<div class="k"><span>' + t.name.toUpperCase() + '</span><span>' + (i + 1) + ' / ' + n + '</span></div><div class="n">' + (i + 1) + '</div><h3></h3><p></p>'; c.innerHTML = h + '<div class="bar"><div class="dots">' + dots + '</div>' + '<button type="button" class="skip" data-a="skip">건너뛰기</button>' + (i > 0 ? '<button type="button" data-a="prev">이전</button>' : '') + '<button type="button" class="pri" data-a="next">다음</button></div>'; c.querySelector('h3').textContent = s[0]; c.querySelector('p').textContent = s[1]; }
    else {
      c.innerHTML = '<div class="k"><span>' + t.name.toUpperCase() + '</span><span>' + n + ' / ' + n + '</span></div><div class="n">✓</div><h3>이제 시작해 보세요</h3><p>핵심 기능을 둘러봤어요. 언제든 왼쪽 아래 「?」 버튼이나 내 계정 &gt; 튜토리얼에서 다시 볼 수 있어요.</p>'
        + '<div class="cs"><b>어렵거나 이해가 안 되시나요?</b><br>전문 컨설턴트가 1:1로 도와드리는 컨설팅 서비스(맞춤형 도입·데이터 이전)가 있어요. 편하게 문의해 주세요.<button type="button" class="pri" data-a="consult">컨설팅 문의 바로가기</button></div>'
        + '<div class="bar"><div class="dots">' + dots + '</div><button type="button" data-a="prev">이전</button><button type="button" data-a="done">시작하기</button></div>';
    }
    var f = c.querySelector('.pri,[data-a=done]'); if (f) f.focus({ preventScroll: true });
  }
  function start(k, auto) {
    k = k || svcKey(); if (!k || !T[k] || st) return; css();
    var root = document.createElement('div'); root.id = 'ds-st'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T[k].name + ' 튜토리얼');
    root.style.setProperty('--a', colors(k)); root.innerHTML = '<div class="c"></div>'; document.body.appendChild(root);
    st = { k: k, i: 0, root: root, key: function (e) { if (e.key === 'Escape') { e.stopPropagation(); end('skipped'); } } };
    document.addEventListener('keydown', st.key, true);
    root.addEventListener('click', function (e) {
      if (e.target === root) return;
      var b = e.target.closest && e.target.closest('button[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), n = T[st.k].steps.length + 1;
      if (a === 'next') { st.i = Math.min(n - 1, st.i + 1); render(); } else if (a === 'prev') { st.i = Math.max(0, st.i - 1); render(); }
      else if (a === 'skip') end('skipped'); else if (a === 'done') end('done'); else if (a === 'consult') { set(st.k, 'done'); location.href = '/consulting.html'; }
    });
    render();
  }
  function loggedIn() { try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k) || k === 'moapet.session.v2') return true; } } catch (e) {} return false; }
  function eligible(k) { if (!k || !T[k] || !loggedIn()) return false; if (k === 'cv' && !/^#\/admin/.test(location.hash)) return false; return true; }
  function init() {
    var k = svcKey(); if (!eligible(k)) return;
    css();
    if (!document.getElementById('ds-help')) {
      var b = document.createElement('button'); b.type = 'button'; b.id = 'ds-help'; b.setAttribute('aria-label', '사용법 튜토리얼 보기'); b.textContent = '?'; b.style.setProperty('--a', colors(k));
      b.addEventListener('click', function () { start(k); }); document.body.appendChild(b);
    }
    if (!get(k)) setTimeout(function () { if (!get(k) && !st && !document.getElementById('ds-intro') && !document.querySelector('.ov,[role=dialog]')) start(k, true); }, 2500);
  }
  window.DS_SVCTOUR = { start: start, list: function () { return Object.keys(T).map(function (k) { return { key: k, name: T[k].name }; }); }, reset: function () { Object.keys(T).forEach(function (k) { try { localStorage.removeItem(K(k)); } catch (e) {} }); } };
  if (document.readyState === 'complete') setTimeout(init, 600); else window.addEventListener('load', function () { setTimeout(init, 600); });
})();
