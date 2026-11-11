/* DATASMITH 서비스 둘러보기 — 로그인 전 방문자에게 서비스 목록·주요 기능·필요 멤버십·가입 유도를 보여줍니다.
   내용은 global-nav.js 의 window.DS_SERVICES(features·access·accessNote)에서 읽으므로, 기능이 추가되면 그 레지스트리만 고치면 됩니다. */
(function () {
  'use strict';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function css() {
    if (document.getElementById('ds-cat-css')) return;
    var s = document.createElement('style'); s.id = 'ds-cat-css';
    s.textContent =
      '#ds-cat{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.72);display:flex;align-items:flex-end;justify-content:center}' +
      '#ds-cat .sh{width:100%;max-width:720px;max-height:94vh;overflow:auto;-webkit-overflow-scrolling:touch;background:#0E0E10;color:#F4F3EF;border:1px solid rgba(244,243,239,.18);border-radius:18px 18px 0 0;padding:22px 18px calc(22px + env(safe-area-inset-bottom));font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;line-height:1.7;word-break:keep-all}' +
      '@media(min-width:760px){#ds-cat{align-items:center;padding:24px}#ds-cat .sh{border-radius:18px}}' +
      '#ds-cat .hd{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:4px}' +
      '#ds-cat h2{font-size:18px;font-weight:700;margin:0;line-height:1.45}#ds-cat .lead{font-size:13px;color:#A9A8A4;margin:6px 0 16px}' +
      '#ds-cat .x{flex:none;width:44px;height:44px;margin:-8px -8px 0 0;border:0;background:none;color:#F4F3EF;font-size:20px;cursor:pointer}' +
      '#ds-cat .sv{border:1px solid rgba(244,243,239,.16);border-left:3px solid var(--c,#C3B4F2);border-radius:14px;background:#161618;padding:16px 16px 14px;margin-bottom:12px}' +
      '#ds-cat .sv .lg{height:24px;display:flex;align-items:center;margin-bottom:8px}' +
      '#ds-cat .sv .ds{font-size:13px;color:#C9C8C3;margin:0 0 10px}' +
      '#ds-cat .sv h3{font-size:11px;letter-spacing:.16em;color:#8E8D8A;margin:12px 0 6px;font-weight:600}' +
      '#ds-cat ul{margin:0;padding:0;list-style:none;display:grid;gap:5px}#ds-cat li{position:relative;padding-left:16px;font-size:13px;color:#E4E3DE}' +
      '#ds-cat li::before{content:"/";position:absolute;left:0;color:var(--c,#C3B4F2);font-weight:700}' +
      '#ds-cat .ch{display:flex;flex-wrap:wrap;gap:6px}#ds-cat .ch span{font-size:12px;padding:3px 10px;border:1px solid rgba(244,243,239,.28);border-radius:999px;color:#F4F3EF}' +
      '#ds-cat .nt{font-size:12px;color:#A9A8A4;margin:8px 0 0}' +
      '#ds-cat .go{display:block;width:100%;min-height:46px;margin-top:14px;border:0;border-radius:12px;background:var(--c,#C3B4F2);color:#0A0A0B;font:inherit;font-size:14px;font-weight:700;cursor:pointer}' +
      '#ds-cat .go:focus-visible,#ds-cat .x:focus-visible{outline:2px solid #F4F3EF;outline-offset:2px}' +
      '#ds-cat .ft{font-size:11.5px;color:#8E8D8A;margin-top:6px;line-height:1.8}#ds-cat .ft a{color:inherit}';
    document.head.appendChild(s);
  }
  function open(opts) {
    opts = opts || {};
    if (document.getElementById('ds-cat')) return;
    css();
    var list = (window.DS_SERVICES || []).filter(function (x) { return x.svc && x.features; });
    var ov = document.createElement('div'); ov.id = 'ds-cat'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'ds-cat-t');
    var html = '<div class="sh"><div class="hd"><h2 id="ds-cat-t">DATASMITH 서비스 둘러보기</h2><button type="button" class="x" data-c="close" aria-label="닫기">✕</button></div>' +
      '<p class="lead">계정 하나로 ' + list.length + '개 서비스를 쓸 수 있어요. Wealth(자산) · Health(건강) · Social(사회생활) 세 묶음으로 나뉘어 있어요. 서비스별 주요 기능과 필요한 멤버십을 확인하고 가입해 보세요.</p>';
    var ordered = [], heads = {};
    (window.DS_GROUPS ? window.DS_GROUPS(list) : [{ cat: null, items: list }]).forEach(function (g) { g.items.forEach(function (x, n) { if (n === 0 && g.cat) heads[x.key] = g.cat; ordered.push(x); }); });
    ordered.forEach(function (x) {
      var c = x.dark || '#C3B4F2';
      if (heads[x.key]) html += '<h3 style="margin:18px 0 2px;font-size:15px;letter-spacing:.02em">' + esc(heads[x.key].name) + ' <span style="font-weight:500;opacity:.65;font-size:12.5px">' + esc(heads[x.key].ko) + ' · ' + esc(heads[x.key].desc) + '</span></h3>';
      html += '<section class="sv" style="--c:' + c + '"><div class="lg">' + (window.DS_LOGO ? window.DS_LOGO.html(x.logo || x.key, 'on-dark', 13) : '<b>' + esc(x.name) + '</b>') + '</div>' +
        '<p class="ds"><b>' + esc(x.desc) + '</b> — ' + esc(x.overview || '') + '</p>' +
        '<h3>주요 기능</h3><ul>' + x.features.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' +
        '<h3>필요 멤버십</h3><div class="ch">' + (x.access || []).map(function (a) { return '<span>' + esc(a) + '</span>'; }).join('') + '</div>' +
        (x.accessNote ? '<p class="nt">' + esc(x.accessNote) + '</p>' : '') +
        '<button type="button" class="go" data-c="signup">' + (x.tierOnly ? 'Business 코드로 가입하기' : '가입하고 시작하기') + '</button></section>';
    });
    html += '<p class="ft">가입 후 멤버십에 따라 쓸 수 있는 서비스가 달라져요. 내 계정에서 언제든 확인하고 바꿀 수 있어요. 이용 코드는 <a href="mailto:admin@datasmith.co.kr?subject=%5B%EC%9D%B4%EC%9A%A9%20%EC%BD%94%EB%93%9C%20%EB%AC%B8%EC%9D%98%5D&body=%EC%9D%B4%EC%9A%A9%20%EC%BD%94%EB%93%9C%28%EB%A9%A4%EB%B2%84%EC%8B%AD%29%20%EA%B4%80%EB%A0%A8%20%EB%AC%B8%EC%9D%98%EC%9E%85%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EC%9D%B4%EC%9A%A9%ED%95%98%EB%A0%A4%EB%8A%94%20%EC%84%9C%EB%B9%84%EC%8A%A4%C2%B7%EB%93%B1%EA%B8%89%3A%20%0A%E2%80%94%20%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%3A%20">관리팀</a>에 문의해 주세요.</p></div>';
    ov.innerHTML = html;
    var prev = document.activeElement;
    function close(act) { document.removeEventListener('keydown', key, true); ov.remove(); try { if (prev && prev.focus) prev.focus(); } catch (e) {} if (act === 'signup' && opts.onSignup) opts.onSignup(); }
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    ov.addEventListener('click', function (e) { if (e.target === ov) return close(); var b = e.target.closest && e.target.closest('[data-c]'); if (b) close(b.getAttribute('data-c')); });
    document.addEventListener('keydown', key, true);
    document.body.appendChild(ov);
    var f = ov.querySelector('.x'); if (f) f.focus();
  }
  window.DS_catalog = { open: open };
})();
