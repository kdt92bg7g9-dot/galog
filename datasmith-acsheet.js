/* 내 계정 창 — 공통(2026-11-27 시안 「내 계정 창」): 가계부 · 육아 · 부모님처럼 공통 머리줄(global-nav)이 없는 화면에서도 같은 창을 씁니다.
   global-nav.js 의 같은 묶음과 같은 내용(먼저 읽힌 쪽이 씀). 로그아웃은 화면의 DS_SIGNOUT(있으면) → 없으면 이 기기의 로그인 정보를 지우고 로그인 화면으로. */
(function () {
  'use strict';
  if (window.DS_ACCOUNT_SHEET) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function me() {
    var o = { name: '', email: '' };
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i); if (!/^sb-.*-auth-token$/.test(k)) continue;
        var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user));
        if (u) { o.email = u.email || ''; var m = u.user_metadata || {}; o.name = m.display_name || m.name || m.full_name || ''; break; }
      }
    } catch (e) {}
    return o;
  }
  function isSuper() { try { var v = JSON.parse(sessionStorage.getItem('ds-is-super') || 'null'); return !!(v && v.ok); } catch (e) { return false; } }
  function css() {
    if (document.getElementById('ds-acsh-css')) return;
    var st = document.createElement('style'); st.id = 'ds-acsh-css';
    st.textContent = '#ds-acsh{position:fixed;inset:0;z-index:2147483200;background:rgba(10,10,11,.45);display:flex;align-items:flex-end;justify-content:center}'
      + '#ds-acsh .sh{width:100%;max-width:480px;max-height:90vh;max-height:90dvh;overflow:auto;background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);border-radius:24px 24px 0 0;padding:0 20px calc(22px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;animation:dsAcUp .25s ease-out both}'
      + '@keyframes dsAcUp{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}@media (prefers-reduced-motion:reduce){#ds-acsh .sh{animation:none}}'
      + '#ds-acsh .hd{position:sticky;top:0;display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:22px 0 16px;background:var(--u-surf,#fff)}'
      + '#ds-acsh .who{display:flex;gap:14px;align-items:center;min-width:0}#ds-acsh .av{flex:none;width:56px;height:56px;border-radius:50%;background:var(--u-ink,#1A1A1D);color:var(--u-surf,#fff);display:grid;place-items:center;font-size:22px;font-weight:800}'
      + '#ds-acsh .nm{display:flex;flex-direction:column;gap:3px;min-width:0}#ds-acsh .nm b{font-size:18px;font-weight:800}#ds-acsh .nm span{font-size:14px;color:var(--u-mid,#6B6B6E);overflow-wrap:anywhere}'
      + '#ds-acsh .tag{align-self:flex-start;font-size:12.5px;font-weight:700;border-radius:8px;padding:3px 9px;color:var(--u-acc,#A8432F)!important;background:var(--u-soft,#F3E6E1)}'
      + '#ds-acsh .x svg{width:20px!important;height:20px!important}#ds-acsh .x{flex:none;width:44px;height:44px;border:0;background:none;color:inherit;display:grid;place-items:center;cursor:pointer}'
      + '#ds-acsh .row{display:flex;align-items:center;gap:12px;min-height:56px;padding:12px 4px;border-top:1px solid var(--u-hair,rgba(10,10,11,.1));color:var(--u-ink,#1A1A1D);text-decoration:none;font-size:15.5px}'
      + '#ds-acsh .row .t{flex:1;display:flex;flex-direction:column;min-width:0}#ds-acsh .row b{font-weight:700}#ds-acsh .row small{font-size:13px;color:var(--u-mid,#6B6B6E)}'
      + '#ds-acsh .out{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;margin-top:14px;border-radius:12px;border:1.5px solid rgba(10,10,11,.22);background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);font:inherit;font-size:16px;font-weight:700;cursor:pointer}'
      + '#ds-acsh :is(a,button):focus-visible{outline:2px solid var(--u-ink,#1A1A1D);outline-offset:2px}'
      /* 시안 「내 계정 창」(2026-11-27): 제목 줄 · 프로필 칸 · 아이콘 칸 · 아래 손잡이 */
      + '#ds-acsh .grab{display:block;width:44px;height:5px;border-radius:3px;background:var(--u-hair2,rgba(10,10,11,.18));margin:10px auto 0}#ds-acsh .hd{align-items:center;padding:12px 0 12px}#ds-acsh .hd > b{font-size:19px;font-weight:800}'
      + '#ds-acsh .who{padding:14px;border-radius:18px;background:var(--u-bg,#F3EEE3);margin-bottom:8px}#ds-acsh .x{border:1px solid var(--u-hair2,rgba(10,10,11,.18));border-radius:50%}'
      + '#ds-acsh .row > svg{flex:none;box-sizing:content-box;padding:8px;border-radius:10px;background:var(--u-bg,#F3EEE3)}#ds-acsh .row:first-of-type{border-top:0}#ds-acsh .grp{font-size:12px;font-weight:800;color:var(--u-mid,#6B6B6E);margin:14px 4px 2px}'
      + '#ds-acsh{padding-top:env(safe-area-inset-top,0px)}#ds-acsh .info{margin-top:18px;padding:14px 4px 0;border-top:1px solid var(--u-hair,rgba(10,10,11,.1));font-size:12.5px;line-height:1.7;color:var(--u-mid,#6B6B6E);word-break:keep-all}#ds-acsh .info b{color:var(--u-ink2,#3A3632);font-weight:700}#ds-acsh .info p{margin:0 0 6px}';
    document.head.appendChild(st);
  }
  var IC = { phone: 'M7 2h10v20H7zM11 18h2', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', card: 'M3 6h18v12H3zM3 10h18', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0', help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01', doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10', share: 'M6 12a2.5 2.5 0 1 0 0 .01M18 6a2.5 2.5 0 1 0 0 .01M18 18a2.5 2.5 0 1 0 0 .01M8.2 10.8l7.6-3.6M8.2 13.2l7.6 3.6', down: 'M12 4v11M7 10l5 5 5-5M5 20h14', gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z' };
  function ic(k) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + IC[k] + '"/></svg>'; }
  function row(href, k, t, sub) { return '<a class="row" href="' + href + '">' + ic(k) + '<span class="t"><b>' + t + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><span aria-hidden="true">›</span></a>'; }
  function close() { var w = document.getElementById('ds-acsh'); if (w) w.remove(); }
  function open() {
    if (document.getElementById('ds-acsh')) return;
    css();
    var u = me(), ini = (u.name || u.email || '나').trim().charAt(0).toUpperCase(), mph = '';
    try { var mi = window.DS_FAMILY && DS_FAMILY.meInfo && DS_FAMILY.meInfo(); if (mi) { mph = mi.ph || ''; if (mi.name && mi.name !== '나') u.name = mi.name; var rl = DS_FAMILY.meRole && DS_FAMILY.meRole(); if (rl) u.name = (u.name || '나') + ' · ' + rl; } } catch (eI) {}
    var w = document.createElement('div'); w.id = 'ds-acsh'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '내 계정');
    w.innerHTML = '<div class="sh"><span class="grab" aria-hidden="true"></span><div class="hd"><b>내 계정</b>'
      + '<button type="button" class="x" data-x="1" aria-label="닫기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
      + '<a class="who" href="/account.html" style="text-decoration:none;color:inherit"><span class="av" aria-hidden="true"' + (mph ? ' style="overflow:hidden;padding:0"' : '') + '>' + (mph ? '<img src="' + esc(mph) + '" alt="" style="width:100%;height:100%;object-fit:cover;display:block">' : esc(ini)) + '</span><span class="nm"><b>' + esc(u.name || '이름 없음') + '</b><span>' + esc(u.email) + '</span>' + (isSuper() ? '<span class="tag">최고관리자</span>' : '') + '</span></a>'
      + (window.DS_FAMILY && DS_FAMILY.meSheet ? '<a class="row" href="#" data-me-open="1" data-ds-new="2026-12-03">' + ic('user') + '<span class="t"><b>내 프로필</b><small>이름 · 사진</small></span><span aria-hidden="true">›</span></a>' : '')
      + row('/account.html', 'gear', '계정 설정', '이메일 · 글자 크기')
      + row('/account.html#share', 'share', '함께 쓰기', '연결한 가족 · 초대')
      + (window.GS && GS.on ? row('/ledger/#manage-targets', 'user', '프로필 관리', '순서 · 보관함') : '')   /* 2026-11-29 검수: 「오늘」 새 틀이 꺼져 있으면 열리는 화면이 없어 줄을 감춤(죽은 링크) */
      + row('/account.html#backup-card', 'down', '통합 백업', '전체 기록 내려받기')
      + (window.DS_WHO && DS_WHO.salimHidden() ? row('/ledger/?go=salim', 'card', '가계부 전체 보기', '수입 · 지출 · 고정비 · 자산') : '')   /* 가계부를 서비스 바꾸기 창에서 뺀 회원(2026-11-28 — /datasmith-who.js) */
      + (false && window.DS_HOMEPROF ? '<a class="row" href="#" data-hp-open="1">' + ic('user') + '<span class="t"><b>우리 가족 구성</b><small>「오늘」에 크게 보일 서비스 고르기</small></span><span aria-hidden="true">›</span></a>' : '')
      + (window.DS_TOUR1 ? '<a class="row" href="#" data-t1-open="1" data-ds-new="2026-11-29">' + ic('help') + '<span class="t"><b>1분 둘러보기</b><small>예시 기록으로 사용법 익히기</small></span><span aria-hidden="true">›</span></a>' : '')
      + '<a class="row" href="#" data-rp-open="1" data-ds-new="2026-11-28">' + ic('help') + '<span class="t"><b>의견 · 오류 보내기</b><small>지금 보던 화면을 함께 보냄</small></span><span aria-hidden="true">›</span></a>'
      + (window.DS_GUIDE ? row('#ds-guide', 'help', '사용법', '처음 쓰는 법부터 단계별 안내') : '')
      /* Android 비공개 테스트 줄은 2026-11-23 대표 「이거 이제 없애야겠다」로 뺌 — 신청 화면(/closed-test/)과 받은 신청은 그대로 둠 */
      + row('/account.html#pw-card', 'user', '비밀번호 변경', '가록 로그인 비밀번호')
      + row('/account.html#notif', 'bell', '알림 설정', '받을 알림 선택')
      + (window.DS_EN_OPEN ? (function () { var en = window.DS_LANG === 'en'; return '<a class="row" href="#" data-ds-lang-to="' + (en ? 'kr' : 'en') + '" data-ds-new="2026-11-25">' + ic('gear') + '<span class="t"><b>Language \u00b7 \uc5b8\uc5b4</b><small>' + (en ? 'English \u2192 \ud55c\uad6d\uc5b4' : '\ud55c\uad6d\uc5b4 \u2192 English') + '</small></span><span aria-hidden="true">›</span></a>'; })() : '')   /* 2026-11-25 언어 바꾸기 */
      + row('/support.html', 'help', '문의하기', 'hello@galog.kr')
      + row('/policies/terms.html', 'doc', '이용약관')
      + row('/policies/privacy.html', 'doc', '개인정보 처리방침')
      + row('/account.html#wd-box', 'doc', '회원 탈퇴', '절차를 확인한 뒤 계정과 기록을 삭제합니다')
      + '<button type="button" class="out" data-out="1">' + ic('out') + '로그아웃</button>'
      /* 2026-11-23 대표 「개인이 출시한 앱이라 신뢰가 떨어질 수 있다」: 운영 정보 · 기록 보호 원칙을 계정 창 맨 아래에 늘 보이게(약관 · 처리방침과 같은 내용만) */
      + '<div class="info"><p><b>가록 운영 정보</b><br>대표자 현기범 · 문의 hello@galog.kr</p><p><b>기록 보호</b><br>기록은 암호화된 연결로 주고받으며, 내가 허락한 사람만 볼 수 있게 제한합니다. 가록은 이용자 기록을 AI 학습에 쓰지 않습니다. 언제든 기록을 파일로 내려받거나 회원 탈퇴로 삭제할 수 있습니다.</p></div></div>';
    w.addEventListener('click', function (e) {
      var t = e.target;
      if (t === w || (t.closest && t.closest('[data-x]'))) return close();
      if (t.closest && t.closest('[data-hp-open]')) { e.preventDefault(); close(); return; }
      if (t.closest && t.closest('[data-me-open]')) { e.preventDefault(); close(); try { window.DS_FAMILY.meSheet(); } catch (eM) {} return; }
      if (t.closest && t.closest('[data-t1-open]')) { e.preventDefault(); close(); try { window.DS_TOUR1.open(); } catch (eT) {} return; }
      if (t.closest && t.closest('[data-rp-open]')) { e.preventDefault(); close(); var go = function () { try { window.DS_REPORT.open(''); } catch (eR) {} }; if (window.DS_REPORT) go(); else { var sc = document.createElement('script'); sc.src = '/datasmith-report.js'; sc.onload = go; document.head.appendChild(sc); } return; }
      var a = t.closest && t.closest('a.row');
      if (a) {
        /* 지금 화면이 내 계정이면: 주소 뒤 자리 이름만 바꾸고 다시 읽어, 그 화면이 원래 하던 대로 그 자리를 엽니다 */
        var h = a.getAttribute('href'), hp = h.split('#');
        if (hp[1] && /\/account\.html$/.test(location.pathname) && /\/account\.html$/.test(hp[0])) { e.preventDefault(); close(); location.hash = '#' + hp[1]; location.reload(); return; }
        setTimeout(close, 0); return;
      }
      if (t.closest && t.closest('[data-out]')) {
        var b = document.getElementById('cb-out') || document.getElementById('os-logout');
        close(); if (b) b.click(); else if (window.DS_SIGNOUT) window.DS_SIGNOUT(); else { try { Object.keys(localStorage).forEach(function (k) { if (/^sb-.*-auth-token$/.test(k)) localStorage.removeItem(k); }); } catch (eO) {} location.replace('/login.html'); }
      }
    });
    document.addEventListener('keydown', function k(e) { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', k); } });
    document.body.appendChild(w);
    var x = w.querySelector('.x'); if (x) try { x.focus(); } catch (e) {}
  }
  window.DS_ACCOUNT_SHEET = open;
})();
