/* 알림 센터 창 — 공통 머리줄(global-nav.js)을 쓰지 않는 화면(가계부 /ledger/ · 육아 /baby/)의 종(#bellBtn)용
   (2026-11-23 대표 지시 「누르면 홈으로 가는 거 X, 현재 페이지에서 여는 거임」)
   · 모양 · 동작은 global-nav.js 의 알림 창(#ds-cnpop)을 그대로 옮긴 것 — 한쪽을 고치면 다른 쪽도 함께 고친다.
   · 종 링크(/?panel=notif)는 이 파일이 못 뜰 때의 대비로 그대로 둠. 창은 종 바로 아래에 열림.
   · 읽음 · 지우기 뒤에는 종의 빨간 점(#bellDot)을 다시 셈. */
(function () {
  if (window.DS_NOTIF || document.getElementById('ds-cbar')) return;   /* 공통 머리줄이 있는 화면은 그쪽 창을 씀 */
  var FIX = function (t) { try { return window.DS_NAME_FIX ? window.DS_NAME_FIX(t) : String(t == null ? '' : t); } catch (e) { return String(t == null ? '' : t); } };
  var sb2 = null;
  function client() {
    if (sb2) return sb2;
    if (!window.supabase || !window.supabase.createClient) return null;
    try { sb2 = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-'); } catch (e) { sb2 = null; }
    return sb2;
  }
  /* 종의 빨간 점 다시 세기 — 화면에 보이는 안 읽은 알림 + 이 기기 안 기록 신호 */
  function poll() {
    var c = client(); if (!c) return;
    var dot = document.getElementById('bellDot');
    c.rpc('my_notifications').then(function (r) {
      var n = ((r && !r.error && r.data) || []).filter(function (x) { return !x.read_at && !POP_OLD.test(String(x.title || '')) && !/^\/(workshop|community)(\/|$)/.test(String(x.href || '')); }).length;
      try { if (window.DS_SIGNALS) n += window.DS_SIGNALS.unread(); } catch (e) {}
      if (dot) dot.hidden = !n;
    }, function () {});
  }
  function place() {
    if (!pop) return;
    var b = document.getElementById('bellBtn'), r = b && b.getBoundingClientRect();
    pop.style.top = (r ? Math.max(8, Math.round(r.bottom + 8)) : 64) + 'px';
  }
  var pop = null, popOpen = false, popItems = null, popLoaded = false;
  function popSvc(s) { return ({ asset: '가계부', pet: '다이어리', cv: '이력서', workout: '스포츠', business: '매출·손익 (Business)', envelope: '경조사 (Envelope)', os: '가록' })[s] || '가록'; }
  function popEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function popAgo(iso) {
    try {
      var d = new Date(iso), s = (Date.now() - d.getTime()) / 1000;
      if (!(s >= 0)) return '';
      if (s < 60) return '방금';
      if (s < 3600) return Math.floor(s / 60) + '분 전';
      if (s < 86400) return Math.floor(s / 3600) + '시간 전';
      if (s < 86400 * 7) return Math.floor(s / 86400) + '일 전';
      return d.toISOString().slice(0, 10);
    } catch (e) { return ''; }
  }
  function closePop() { popOpen = false; if (pop && pop.parentNode) pop.parentNode.removeChild(pop); var b = document.getElementById('bellBtn'); if (b) b.setAttribute('aria-expanded', 'false'); }
  /* 서비스 화면의 알림창 = 홈 「알림 센터」와 같은 모양(2026-11-12 대표 지시): 서비스 마크로 고르기 · 첫 문장 + 더 보기 · 마크+한글 이름 · 지우기 */
  var popFilter = 'all', popOpenBody = {};
  /* 알림 묶음은 새 틀에 맞춰 「살펴볼 것 · 다가오는 일 · 가족 · 가록 소식」(2026-11-28 대표 「알림센터 이 명칭이 맞나」 — 예전 공통 · 가계부 · 다이어리). 저장된 알림은 그대로, 묶음만 글로 가름 */
  var POP_KO = { watch: '살펴볼 것', up: '다가오는 일', fam: '가족', os: '가록 소식' };
  var POP_C = { watch: '#B5652E', up: '#3C5A73', fam: '#5E7A4C', os: '#1F1B16' };
  /* 2026-11-19 대표 지적(알림 센터가 다른 화면과 다름): 밝은 바탕 · 서비스는 「이름 + 색 점」으로 고르기. 주고받은 돈 · 매출 · 계획 알림은 가계부로 묶어 보여 줍니다(저장된 알림은 그대로) */
  var POP_OLD = /칭호|크레딧|공방|챌린지|이용 권한이 추가됐습니다|무료 체험|체험이 (시작|끝)|DATASMITH에 오신 것을 환영|플랜/;   /* datasmith-os.js N_OLD 와 같게 */
  var POP_IN = { envelope: 'asset', business: 'asset', project: 'asset', ledger: 'asset', baby: 'pet' };   /* 2026-11-25: 기기 안 신호(가계부 · 육아)가 「공통」으로 묶이던 것 바로잡음 */
  function popKey(n) { var t = String(n.title || '') + ' ' + String(n.body || '');
    if (/가족|함께 쓰기|함께 기록|초대|연결|보호자|말풍선|댓글|답글/.test(t)) return 'fam';
    if (/일정|D-\d|D-DAY|예정|접종|검진|진료|복약|투약|결제일|상환일|마감/.test(t)) return 'up';
    if (n.local) return 'watch';
    return 'os'; }
  function popCol(k) { return POP_C[k] || '#1F1B16'; }
  var POP_TRASH = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
  function popMark(k) { return '<span class="cnp-dot" style="background:' + popCol(k) + '" aria-hidden="true"></span>'; }
  function popFirst(t) { t = String(t || '').replace(/\s+/g, ' ').trim(); var m = /^.{6,}?(?:[.!?。](?=\s|$))/.exec(t); var o = m ? m[0] : t; return o.length > 70 ? o.slice(0, 68).trim() + '…' : o; }
  function popWhen(iso) { try { var d = new Date(iso), z = function (n) { return (n < 10 ? '0' : '') + n; }; return (d.getMonth() + 1) + '.' + d.getDate() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); } catch (e) { return ''; } }
  function popShort(t) { return String(t || '').replace(/^(가계부|장부|살림|다이어리|돌봄|반려동물|펫케어|태아 · 영유아|육아)\s*·\s*/, '').replace(/\s*이 나갈 예정입니다\.?$/, ' 나갈 예정').replace(/\s*가 나갈 예정입니다\.?$/, ' 나갈 예정'); }
  function popMatch(n, k) { return k === 'all' || popKey(n) === k; }
  function renderPop() {
    if (!pop) return;
    var box = pop.querySelector('.cnp-box'), fl = pop.querySelector('.cnp-filter'); if (!box) return;
    if (fl) fl.innerHTML = (popItems && popItems.length) ? ['all', 'watch', 'up', 'fam', 'os'].filter(function (k) { return k === 'all' || popItems.some(function (n) { return popMatch(n, k); }); }).map(function (k) {
      var cnt = popItems.filter(function (n) { return !n.read_at && popMatch(n, k); }).length;
      return '<button type="button" class="cnp-f' + (popFilter === k ? ' on' : '') + '" data-pf="' + k + '"' + '>' + (k === 'all' ? '전체' : popMark(k) + POP_KO[k]) + (cnt > 0 ? '<i>' + cnt + '</i>' : '') + '</button>';
    }).join('') : '';
    if (popItems === null) box.innerHTML = '<p class="cnp-empty">알림을 불러오는 중입니다…</p>';
    else {
      var list = popItems.filter(function (n) { return popMatch(n, popFilter); });
      if (!list.length) { box.innerHTML = '<p class="cnp-empty">' + (popItems.length ? '이 서비스의 알림은 없습니다.' : '아직 알림이 없습니다.') + '</p>'; return; }
      /* 시안 「알림 센터」(2026-11-27): 오늘 · 어제 · 이번 주 · 이전으로 묶고, 줄마다 서비스 색 그림 칸 · 안 읽은 줄은 왼쪽 띠 */
      var POPIC = { card: 'M3 6h18v12H3zM3 10h18', paw: 'M7 9a2 2 0 1 0 0 .01M17 9a2 2 0 1 0 0 .01M10 5a1.7 1.7 0 1 0 0 .01M14 5a1.7 1.7 0 1 0 0 .01M8 16c0-2.5 1.8-4 4-4s4 1.5 4 4-1.8 3-4 3-4-.5-4-3z', pill: 'M5 15l10-10a3.5 3.5 0 0 1 5 5L10 20a3.5 3.5 0 0 1-5-5zM9 11l4 4', hosp: 'M4 5h16v15H4zM12 9v7M8.5 12.5h7', chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', heart: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z' };
      var popIco = function (n, k) { var t = String(n.title || '') + ' ' + String(n.body || ''); var i = /가족 이야기|댓글|말풍선/.test(t) ? 'chat' : /복약|투약|약 시간/.test(t) ? 'pill' : /병원|진료|접종|검진/.test(t) ? 'hosp' : /요약|흐름|평균/.test(t) ? 'chart' : /부모님/.test(t) ? 'heart' : k === 'asset' ? 'card' : k === 'pet' ? 'paw' : 'bell';
        return '<span class="cnp-ic" style="--c:' + popCol(k) + '" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + POPIC[i] + '"/></svg></span>'; };
      var d0 = new Date(); d0.setHours(0, 0, 0, 0); var T0 = d0.getTime(), gLast = '';
      var popGrp = function (iso) { var t = new Date(iso).getTime(); return t >= T0 ? '오늘' : t >= T0 - 864e5 ? '어제' : t >= T0 - 6 * 864e5 ? '이번 주' : '이전'; };
      box.innerHTML = '<ul class="cnp-list">' + list.map(function (n) {
        var unread = !n.read_at, k = popKey(n), full = String(FIX(n.body || '')), one = popFirst(full), more = one.length < full.trim().length, op = !!popOpenBody[n.id];
        var g = popGrp(n.created_at), gh = g !== gLast ? '<li class="cnp-gh">' + g + '</li>' : ''; gLast = g;
        return gh + '<li class="cnp-li' + (unread ? ' un' : '') + '" style="--c:' + popCol(k) + '">' + popIco(n, k) + '<button type="button" class="cnp-item" data-nid="' + popEsc(n.id) + '" data-href="' + popEsc(n.href || '/') + '">'
          /* 간소화(2026-12-03 대표 「알림 간소화 — 읽기 어려움」): 제목 한 줄(서비스 이름 머리말 뺌) + 지난 시간, 본문은 한 줄(누르면 펼침). 묶음 이름 · 날짜 시각은 줄마다 되풀이하지 않음(위 거르기 칩 · 「오늘 · 어제」 묶음에 이미 있음) */
          + '<span class="cnp-row"><span class="cnp-title' + (unread ? ' unread' : '') + (op ? ' op' : '') + '">' + popEsc(popShort(FIX(n.title))) + '</span><span class="cnp-time" title="' + popEsc(popWhen(n.created_at)) + '">' + popAgo(n.created_at) + '</span></span>'
          + (full ? '<span class="cnp-body' + (op ? ' op' : '') + '"' + (more || full.length > 24 ? ' data-more="' + popEsc(n.id) + '"' : '') + '>' + popEsc(op ? full : one) + '</span>' : '') + '</button>'
          + '<button type="button" class="cnp-del" data-ndel="' + popEsc(n.id) + '" aria-label="이 알림 삭제" title="삭제">' + POP_TRASH + '</button></li>';
      }).join('') + '</ul>';
    }
  }
  function popLoad() {
    client();
    if (!sb2) { popItems = []; renderPop(); return; }
    sb2.auth.getSession().then(function (r) {
      var sess = r && r.data && r.data.session;
      if (!sess) { popItems = []; renderPop(); pop && (pop.querySelector('.cnp-box').innerHTML = '<p class="cnp-empty">로그인하면 볼 수 있습니다.</p>'); return; }
      return sb2.rpc('my_notifications').then(function (rr) { popItems = ((rr && rr.data) || []).filter(function (n) { return !POP_OLD.test(String(n.title || '')) && !/^\/(workshop|community)(\/|$)/.test(String(n.href || '')); }); try { if (window.DS_SIGNALS) popItems = window.DS_SIGNALS.inbox().concat(popItems).sort(function (x, y) { return String(y.created_at).localeCompare(String(x.created_at)); }); } catch (eL) {} renderPop(); });   /* 2026-11-19 대표 지시: 걷어낸 기능(칭호 · 크레딧 · 공방 · 챌린지 · 커뮤니티)의 옛 알림은 화면에서만 감춤 — 저장된 알림은 그대로 */
    }).catch(function () { popItems = []; renderPop(); });
  }
  function openPop() {
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'ds-cnpop';
      pop.innerHTML = '<div class="cnp-head"><b>알림 센터</b>'
        + '<a class="cnp-all cnp-set" href="/account.html#notif" data-ds-new="2026-11-15" style="text-decoration:none">알림 설정</a>'
        + '<button type="button" class="cnp-all">전체 읽음</button>'
        + '<button type="button" class="cnp-x" aria-label="알림 닫기"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
        + '<div class="cnp-filter" role="group" aria-label="서비스별로 보기"></div>'
        + '<div class="cnp-box"><p class="cnp-empty">알림을 불러오는 중입니다…</p></div>'
        + '<a class="cnp-foot" href="/?panel=notif">알림 전체 보기</a>';
      document.body.appendChild(pop);
      pop.querySelector('.cnp-x').addEventListener('click', closePop);
      /* 「전체 읽음」이 서비스 안에서 안 듣던 문제(2026-11-17 고침): 11-15 에 같은 모양의 「알림 설정」 링크가 앞에 생기면서, 누르기 처리가 그 링크에 붙어 있었습니다 → 단추만 고릅니다. 누르면 화면에서 먼저 읽음으로 바꾸고 서버에 반영 */
      pop.querySelector('button.cnp-all').addEventListener('click', function (e) {
        e.stopPropagation();
        if (!sb2) return;
        var nowIso = new Date().toISOString(); (popItems || []).forEach(function (n) { if (!n.read_at) n.read_at = nowIso; }); try { renderPop(); } catch (x) {}
        try { if (window.DS_SIGNALS) window.DS_SIGNALS.readAll(); } catch (x) {}
        sb2.rpc('mark_all_notifications_read').then(function (r) {
          try { document.dispatchEvent(new CustomEvent('datasmith:notif-changed')); } catch (x) {}
          if (r && r.error) return sb2.from('datasmith_notifications').update({ read_at: new Date().toISOString() }).is('read_at', null).then(function () { popItems = null; popLoad(); poll(); });
          popItems = null; popLoad(); poll();
        });
      });
      pop.addEventListener('click', function (e) {
        var pf = e.target.closest('[data-pf]'); if (pf) { e.stopPropagation(); popFilter = pf.getAttribute('data-pf'); renderPop(); return; }
        var mo = e.target.closest('[data-more]'); if (mo) { e.preventDefault(); e.stopPropagation(); var mid = mo.getAttribute('data-more'); popOpenBody[mid] = !popOpenBody[mid]; renderPop(); return; }
        var dl = e.target.closest('[data-ndel]');
        if (dl) {
          e.preventDefault(); e.stopPropagation(); var did = dl.getAttribute('data-ndel');
          if (did.indexOf('local:') === 0) { try { window.DS_SIGNALS.remove(did); } catch (x) {} popItems = (popItems || []).filter(function (n) { return String(n.id) !== String(did); }); renderPop(); poll(); return; }
          if (sb2) sb2.rpc('delete_notification', { p_id: did }).then(function (r) { if (r && r.error) return; popItems = (popItems || []).filter(function (n) { return String(n.id) !== String(did); }); renderPop(); poll(); });
          return;
        }
        var it = e.target.closest('[data-nid]'); if (!it) return;
        /* 알림 누르기(2026-11-13 고침): 한 번만 처리 · 읽음은 바로 표시 · 읽음 저장이 끝난 뒤(늦어도 0.7초) 이동.
           연결 요청(ds-link:)은 수락·거절 단추가 있는 홈 알림 센터로, 지금 화면과 같은 주소면 이동하지 않고 내용을 펼칩니다. */
        e.preventDefault(); e.stopPropagation();
        if (it.getAttribute('data-busy')) return; it.setAttribute('data-busy', '1');
        var nid = it.getAttribute('data-nid'), href = it.getAttribute('data-href') || '/';
        if (nid.indexOf('local:') === 0) { try { window.DS_SIGNALS.read(nid); } catch (x) {} closePop(); poll(); var lp = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, ''); if (href.replace(/[?#].*$/, '') === lp) { it.removeAttribute('data-busy'); return; } location.href = href; return; }
        if (href.indexOf('ds-link:') === 0) href = '/?panel=notif';
        (popItems || []).forEach(function (n) { if (String(n.id) === String(nid) && !n.read_at) n.read_at = new Date().toISOString(); });
        var here = false; try { var u = new URL(href, location.href); here = u.origin === location.origin && u.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '') === location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '') && u.search === location.search; } catch (x) {}
        if (here) { popOpenBody[nid] = true; renderPop(); }
        var rp = sb2 ? Promise.resolve(sb2.rpc('mark_notification_read', { p_id: nid })).catch(function () {}) : Promise.resolve();
        rp.then(function () { poll(); });
        if (here) return;
        var left = false, leave = function () { if (left) return; left = true; closePop(); location.href = href; };
        rp.then(leave); setTimeout(leave, 700);
      });
    }
    /* 2026-11-18 고침(대표: 「알림 버튼을 눌러도 안 켜짐」): 닫을 때 창을 화면에서 떼어 내는데 다시 열 때 붙이지 않아, 한 번 닫은 뒤로는 눌러도 보이지 않았습니다 → 열 때마다 화면에 붙어 있는지 확인 */
    if (!pop.isConnected) document.body.appendChild(pop);
    popOpen = true;
    var b = document.getElementById('bellBtn'); if (b) b.setAttribute('aria-expanded', 'true'); place();
    popItems = null; renderPop(); popLoad(); poll();
    pop.style.display = 'block';
  }
  document.addEventListener('click', function (e) {
    var bb = e.target && e.target.closest && e.target.closest('#bellBtn'); if (!bb) return;
    e.preventDefault(); e.stopPropagation();
    if (popOpen) closePop(); else openPop();
  }, true);
  document.addEventListener('click', function (e) {
    if (!popOpen) return;
    if (e.isTrusted === false) return;   /* 화면 안내 등이 대신 누른 누름으로는 알림 창을 닫지 않습니다(사람이 바깥을 눌렀을 때만) */
    var t = e.target;
    if (t && typeof t.closest === 'function' && (t.closest('#ds-cnpop') || t.closest('#bellBtn'))) return;
    closePop();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && popOpen) closePop(); });
  window.addEventListener('datasmith:signedout', function () { closePop(); popLoaded = false; });
  var popCss = document.createElement('style');
  popCss.textContent = [
    '#ds-cnpop{display:none;position:fixed;z-index:1001;right:8px;top:calc(var(--ds-cbar-h,44px) + var(--ds-banner-h,0px) + env(safe-area-inset-top) + 8px);width:min(420px,calc(100vw - 16px));max-height:min(74dvh,620px);display:flex;flex-direction:column;background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);border:1px solid var(--u-hair,rgba(10,10,11,.12));border-radius:22px;box-shadow:0 24px 60px -24px rgba(10,10,11,.35);overflow:hidden;font-family:inherit}',
    '#ds-cnpop .cnp-head{display:flex;align-items:center;gap:8px;padding:16px 16px 10px;flex:0 0 auto}',
    '#ds-cnpop .cnp-head b{flex:1 1 auto;font-size:17px;font-weight:800}',
    '#ds-cnpop .cnp-all{display:inline-flex;align-items:center;border:1px solid var(--u-hair,rgba(10,10,11,.14));background:none;color:var(--u-ink,#1A1A1D);font:inherit;font-size:12.5px;font-weight:600;min-height:36px;padding:0 14px;border-radius:999px;cursor:pointer;white-space:nowrap}',
    '#ds-cnpop .cnp-x{display:grid;place-items:center;border:1px solid var(--u-hair,rgba(10,10,11,.14));background:none;color:var(--u-ink,#1A1A1D);width:36px;height:36px;border-radius:50%;cursor:pointer;flex:0 0 auto}',
    '#ds-cnpop .cnp-filter{display:flex;gap:6px;padding:4px 14px 10px;overflow-x:auto;flex:0 0 auto;scrollbar-width:none}#ds-cnpop .cnp-filter:empty{display:none}#ds-cnpop .cnp-filter::-webkit-scrollbar{display:none}',
    '#ds-cnpop .cnp-f{flex:0 0 auto;display:inline-flex;align-items:center;gap:6px;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair,rgba(10,10,11,.14));background:var(--u-surf,#fff);color:var(--u-ink,#1A1A1D);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer;white-space:nowrap}',
    '#ds-cnpop .cnp-f.on{border-color:var(--u-ink,#1A1A1D);box-shadow:inset 0 0 0 1px var(--u-ink,#1A1A1D);font-weight:800}',
    '#ds-cnpop .cnp-dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex:0 0 auto}',
    '#ds-cnpop .cnp-f i{font-style:normal;font-size:10px;font-weight:700;min-width:16px;height:16px;padding:0 4px;border-radius:8px;background:var(--u-ink,#1A1A1D);color:var(--u-surf,#fff);display:grid;place-items:center}',
    '#ds-cnpop .cnp-box{overflow-y:auto;flex:1 1 auto;-webkit-overflow-scrolling:touch;padding:0 16px}',
    '#ds-cnpop .cnp-empty{padding:30px 16px;text-align:center;font-size:13px;color:var(--u-mid,#6B6B6E)}',
    '#ds-cnpop .cnp-list{list-style:none;margin:0;padding:0}',
    '#ds-cnpop .cnp-li{display:flex;align-items:flex-start;gap:8px;border-bottom:1px solid var(--u-hair,rgba(10,10,11,.1))}#ds-cnpop .cnp-li:last-child{border-bottom:0}',
    '#ds-cnpop .cnp-item{flex:1 1 auto;min-width:0;display:block;padding:13px 0;border:none;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}',
    '#ds-cnpop .cnp-title{display:block;font-size:14.5px;line-height:1.5;color:var(--u-ink2,#3A3A3E);word-break:keep-all}',
    '#ds-cnpop .cnp-title.unread{font-weight:800;color:var(--u-ink,#1A1A1D)}#ds-cnpop .cnp-title.unread::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:#C8442B;margin-right:7px;vertical-align:2px}',
    '#ds-cnpop .cnp-body{display:block;margin-top:3px;font-size:13px;line-height:1.65;color:var(--u-mid,#6B6B6E);word-break:keep-all}',
    '#ds-cnpop .cnp-more{color:var(--u-ink,#1A1A1D);font-weight:700;text-decoration:underline;white-space:nowrap}',
    '#ds-cnpop .cnp-meta{display:flex;align-items:center;gap:6px;margin-top:6px;font-size:12px;color:var(--u-mid,#6B6B6E)}',
    '#ds-cnpop .cnp-time{margin-left:6px}',
    '#ds-cnpop .cnp-del{flex:0 0 auto;display:grid;place-items:center;width:36px;height:36px;margin-top:9px;border-radius:50%;border:0;background:rgba(127,127,127,.12);color:var(--u-mid,#6B6B6E);cursor:pointer}',
    '#ds-cnpop .cnp-del:hover{background:rgba(200,68,43,.14);color:#C8442B}',
    '#ds-cnpop .cnp-gh{font-size:12px;font-weight:700;color:var(--u-mid,#6B6B6E);padding:12px 2px 2px;border:0}',
    '#ds-cnpop .cnp-row{display:flex;align-items:baseline;gap:8px;min-width:0}#ds-cnpop .cnp-row .cnp-title{flex:1;min-width:0;font-size:14px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ds-cnpop .cnp-row .cnp-title.op{white-space:normal}#ds-cnpop .cnp-row .cnp-title.unread{font-weight:700}',
    '#ds-cnpop .cnp-row .cnp-time{flex:none;margin:0;font-size:12px;color:var(--u-mid,#6B6B6E)}',
    '#ds-cnpop .cnp-body{margin-top:1px;font-size:12.5px;line-height:1.5;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ds-cnpop .cnp-body.op{white-space:normal}',
    '#ds-cnpop .cnp-item{min-width:0;flex:1}#ds-cnpop .cnp-ic{transform:scale(.86);transform-origin:top left;margin-right:-4px}',
    '#ds-cnpop .cnp-del{width:32px;height:32px;margin-top:6px;background:transparent;opacity:.55}#ds-cnpop .cnp-del:hover,#ds-cnpop .cnp-del:focus-visible{opacity:1}',
    '#ds-cnpop .cnp-li{position:relative;gap:12px}#ds-cnpop .cnp-li.un::before{content:"";position:absolute;left:-16px;top:10px;bottom:10px;width:3px;border-radius:2px;background:var(--c)}',
    '#ds-cnpop .cnp-ic{flex:0 0 auto;width:38px;height:38px;margin-top:12px;border-radius:12px;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 12%,var(--u-surf,#fff))}',
    '#ds-cnpop .cnp-foot{flex:0 0 auto;display:flex;align-items:center;justify-content:center;min-height:46px;border-top:1px solid var(--u-hair,rgba(10,10,11,.12));color:var(--u-ink,#1A1A1D);font-size:13px;font-weight:700;text-decoration:none}',
    '@media (max-width:560px){#ds-cnpop{left:8px;right:8px;width:auto;top:calc(var(--ds-cbar-h,40px) + var(--ds-banner-h,0px) + env(safe-area-inset-top) + 6px);max-height:74dvh}}'
  ].join('\n');
  popCss.textContent += '\n#ds-cnpop{z-index:1200}';
  document.head.appendChild(popCss);
  window.DS_NOTIF = { open: openPop, close: closePop, refresh: poll };
  document.addEventListener('datasmith:notif-changed', function () { setTimeout(poll, 400); });
})();
