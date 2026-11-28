/* 가록 실시간 채팅 문의 (v3.03.0)
   · 오른쪽 아래 말풍선 → 1:1 문의. 로그인한 회원만 이용(로그아웃 상태면 로그인 안내).
   · 데이터: 자사 Supabase 의 ds_chat_* 표·함수(sql/1053)만 사용, 외부 채팅 서비스 없음.
   · 실시간: Supabase Realtime 으로 바로 받고, 안 되면 몇 초마다 다시 확인합니다.
   · 운영 시간(평일 09:00~18:00, 한국 시간) 밖에는 「다음 영업일 답변 · 답변이 오면 메일과 알림」 안내.
   · /#chat 또는 ?chat=1 로 들어오면 창이 열립니다(답변 알림·메일 링크).
   · SQL 1053 이 없으면 버튼을 표시하지 않습니다.
   · 되돌리기: global-nav.js 의 "v3.03.0 CHAT" 블록과 support.html 의 datasmith-chat.js 한 줄 삭제. */
(function () {
  'use strict';
  if (window.__DS_CHAT__) return; window.__DS_CHAT__ = true;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  if (/^\/(admin-|login|reset|auth)/.test(P)) return;
  var ON_SUPPORT = /^\/support(\.html)?$/.test(P);
  var SVC = (function () { var m = /^\/(asset|pet|cv|workout|business|envelope)(\/|$)/.exec(P); if (!m) return null;
    return m[1]; })();
  var TOPICS = [['howto', '이용 방법'], ['bug', '오류 신고'], ['billing', '결제'], ['account', '계정'], ['idea', '제안'], ['etc', '기타']];
  var TOPIC_KO = {}; TOPICS.forEach(function (t) { TOPIC_KO[t[0]] = t[1]; });
  var sb = null, me = null, ready = false, convs = [], cur = null, msgs = [], view = 'list', chan = null, pollT = null, badgeT = null, sending = false;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function kst() { var d = new Date(Date.now() + 9 * 3600 * 1000); return { dow: d.getUTCDay(), h: d.getUTCHours() }; }
  function openHours() { var k = kst(); return k.dow >= 1 && k.dow <= 5 && k.h >= 9 && k.h < 18; }
  function hhmm(iso) { try { var d = new Date(iso); var t = new Date(); var same = d.toDateString() === t.toDateString();
    return (same ? '' : (d.getMonth() + 1) + '.' + d.getDate() + ' ') + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); } catch (e) { return ''; } }
  function errKo(e) { var m = String((e && e.message) || e || '');
    if (/RATE_LIMIT/.test(m)) return '잠시 후 다시 보내 주세요(짧은 시간에 너무 많이 보냈습니다).';
    if (/TOO_LONG/.test(m)) return '2,000자까지 보낼 수 있습니다.';
    if (/EMPTY/.test(m)) return '내용을 입력해 주시길 바랍니다.';
    if (/not_authenticated|JWT/.test(m)) return '로그인이 필요합니다.';
    if (/PGRST20[25]|Could not find the (function|table)|schema cache/.test(m + ' ' + ((e && e.code) || ''))) return '실시간 문의를 준비하고 있습니다. 지금은 아래 이메일로 문의해 주시길 바랍니다.';
    return '보내지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.'; }

  /* ---------- 스타일 ---------- */
  function css() {
    if ($('ds-chat-css')) return;
    var s = document.createElement('style'); s.id = 'ds-chat-css';
    s.textContent = [
      '#ds-chat-btn{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom) + var(--ds-chat-lift,0px));z-index:2147482990;width:56px;height:56px;border-radius:50%;border:1px solid rgba(244,243,239,.22);background:#121214;color:#F4F3EF;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 12px 32px rgba(0,0,0,.45);transition:transform .18s ease}',
      '#ds-chat-btn:hover{transform:translateY(-2px)}#ds-chat-btn:focus-visible{outline:2px solid #C3B4F2;outline-offset:3px}',
      '#ds-chat-btn svg{width:26px!important;height:26px!important;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linejoin:round}',
      '#ds-chat-btn .dot{position:absolute;top:-2px;right:-2px;min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#C3B4F2;color:#0A0A0B;font:700 11px/20px system-ui,sans-serif;text-align:center;display:none}',
      '#ds-chat{position:fixed;right:18px;bottom:calc(86px + env(safe-area-inset-bottom) + var(--ds-chat-lift,0px));z-index:2147482991;width:min(380px,calc(100vw - 24px));height:min(600px,calc(100vh - 120px - var(--ds-chat-lift,0px)));height:min(600px,calc(100dvh - 120px - env(safe-area-inset-top,0px) - var(--ds-chat-lift,0px)));display:none;flex-direction:column;background:#121214;color:#F4F3EF;border:1px solid rgba(244,243,239,.18);border-radius:16px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.55);font-family:"Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;font-size:14px;line-height:1.6}',
      '#ds-chat.on{display:flex}',
      '#ds-chat .hd{display:flex;align-items:center;gap:10px;padding:14px 14px 12px;border-bottom:1px solid rgba(244,243,239,.12)}',
      '#ds-chat .hd b{font-size:15px;font-weight:700;flex:1}#ds-chat .hd button{background:none;border:0;color:inherit;cursor:pointer;min-width:36px;min-height:36px;border-radius:8px;font-size:18px;line-height:1}',
      '#ds-chat .hd button:hover{background:rgba(244,243,239,.08)}',
      '#ds-chat .st{font-size:12px;color:#A9A8A4;padding:8px 14px;border-bottom:1px solid rgba(244,243,239,.08);display:flex;gap:8px;align-items:flex-start}',
      '#ds-chat .st i{flex:0 0 8px;height:8px;border-radius:50%;margin-top:6px;background:#8FE3B0}#ds-chat .st.off i{background:#E3C98F}',
      '#ds-chat .bd{flex:1;overflow-y:auto;padding:12px 14px;-webkit-overflow-scrolling:touch}',
      '#ds-chat .ft{border-top:1px solid rgba(244,243,239,.12);padding:10px}',
      '#ds-chat textarea{width:100%;box-sizing:border-box;min-height:46px;max-height:140px;resize:none;background:#0A0A0B;color:#F4F3EF;border:1px solid rgba(244,243,239,.2);border-radius:12px;padding:11px 12px;font:inherit;font-size:15px}',
      '#ds-chat textarea:focus{outline:none;border-color:#C3B4F2}',
      '#ds-chat .row{display:flex;gap:8px;align-items:flex-end}#ds-chat .row textarea{flex:1}',
      '#ds-chat .pri{min-height:46px;padding:0 16px;border-radius:12px;border:0;background:#F4F3EF;color:#0A0A0B;font:inherit;font-weight:700;cursor:pointer}',
      '#ds-chat .pri:disabled{opacity:.5;cursor:default}',
      '#ds-chat .gh{min-height:40px;padding:0 14px;border-radius:10px;border:1px solid rgba(244,243,239,.22);background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer}',
      '#ds-chat .cv{display:block;width:100%;text-align:left;background:#17171A;border:1px solid rgba(244,243,239,.1);border-radius:12px;padding:12px;margin-bottom:8px;color:inherit;font:inherit;cursor:pointer}',
      '#ds-chat .cv:hover{border-color:rgba(244,243,239,.3)}#ds-chat .cv small{display:block;color:#8E8D8A;font-size:12px}',
      '#ds-chat .cv .pv{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px}',
      '#ds-chat .cv em{float:right;font-style:normal;font-size:11px;padding:1px 8px;border-radius:999px;border:1px solid rgba(244,243,239,.2);color:#C9C7C0}',
      '#ds-chat .cv em.n{background:#C3B4F2;color:#0A0A0B;border-color:#C3B4F2}',
      '#ds-chat .chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 12px}',
      '#ds-chat .chips button{min-height:36px;padding:0 12px;border-radius:999px;border:1px solid rgba(244,243,239,.22);background:transparent;color:inherit;font:inherit;font-size:13px;cursor:pointer}',
      '#ds-chat .chips button[aria-pressed=true]{background:#F4F3EF;color:#0A0A0B;border-color:#F4F3EF}',
      '#ds-chat .lb{font-size:12px;color:#A9A8A4;margin:4px 0}',
      '#ds-chat .m{display:flex;margin:6px 0}#ds-chat .m.me{justify-content:flex-end}',
      '#ds-chat .m .b{max-width:82%;padding:9px 12px;border-radius:14px;background:#1F1F23;white-space:pre-wrap;overflow-wrap:anywhere}',
      '#ds-chat .m.me .b{background:#F4F3EF;color:#0A0A0B;border-bottom-right-radius:4px}#ds-chat .m.op .b{border-bottom-left-radius:4px}',
      '#ds-chat .m .t{display:block;font-size:10.5px;opacity:.6;margin-top:3px}',
      '#ds-chat .m.sys{justify-content:center}#ds-chat .m.sys .b{background:none;color:#8E8D8A;font-size:12px;text-align:center}',
      '#ds-chat .who{font-size:11px;color:#C3B4F2;margin:8px 0 0}',
      '#ds-chat .note{font-size:11.5px;color:#8E8D8A;margin-top:6px}#ds-chat .err{font-size:12px;color:#FF9B8F;margin-top:6px;min-height:1em}',
      '#ds-chat .empty{color:#8E8D8A;font-size:13px;text-align:center;padding:24px 8px}',
      'html[data-ds-theme="light"] #ds-chat,html[data-ds-theme="light"] #ds-chat-btn{background:#FFFFFF;color:#1A1A1D;border-color:rgba(10,10,11,.16)}',
      'html[data-ds-theme="light"] #ds-chat textarea{background:#F7F7F5;color:#1A1A1D;border-color:rgba(10,10,11,.18)}',
      'html[data-ds-theme="light"] #ds-chat .cv,html[data-ds-theme="light"] #ds-chat .m .b{background:#F2F1EE}',
      'html[data-ds-theme="light"] #ds-chat .m.me .b,html[data-ds-theme="light"] #ds-chat .pri,html[data-ds-theme="light"] #ds-chat .chips button[aria-pressed=true]{background:#1A1A1D;color:#FFFFFF;border-color:#1A1A1D}',
      'html[data-ds-theme="light"] #ds-chat .who{color:#6E58B8}',
      '@media (max-width:520px){#ds-chat{right:8px;left:8px;width:auto;bottom:calc(80px + env(safe-area-inset-bottom) + var(--ds-chat-lift,0px));height:calc(100dvh - 96px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - var(--ds-chat-lift,0px))}#ds-chat-btn{right:14px;width:44px;height:44px;bottom:calc(14px + env(safe-area-inset-bottom) + var(--ds-chat-lift,0px))}#ds-chat{bottom:calc(66px + env(safe-area-inset-bottom) + var(--ds-chat-lift,0px))}}',
      '@media print{#ds-chat,#ds-chat-btn{display:none!important}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- 클라이언트 ---------- */
  function withSb(cb) {
    if (sb) return cb(sb);
    function mk() { try { sb = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-'); } catch (e) { return; } cb(sb); }
    if (window.supabase && window.supabase.createClient) return mk();
    var ex = document.querySelector('script[src*="supabase-js@2"]');
    if (ex) { ex.addEventListener('load', mk); setTimeout(function () { if (!sb && window.supabase) mk(); }, 1500); return; }
    var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.0/dist/umd/supabase.js'; s.onload = mk; document.head.appendChild(s);
  }

  /* ---------- 버튼 ---------- */
  function mountBtn() {
    if ($('ds-chat-btn')) return;
    css();
    var b = document.createElement('button'); b.id = 'ds-chat-btn'; b.type = 'button'; b.setAttribute('aria-label', '실시간 문의 열기'); b.setAttribute('aria-expanded', 'false');
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z"/></svg><span class="dot" aria-hidden="true"></span>';
    b.onclick = function () { toggle(undefined, undefined, true); };
    document.body.appendChild(b);
    var p = document.createElement('section'); p.id = 'ds-chat'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', '가록 실시간 문의');
    document.body.appendChild(p);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && p.classList.contains('on')) toggle(false); });
    lift(); setInterval(lift, 2000);
  }
  // 아래쪽에 고정된 띠(무료 체험 안내 등)가 있으면 그 위로 올림
  function lift() {
    var h = 0; var bn = document.getElementById('ds-freebn');
    if (bn && bn.getClientRects().length) { var r = bn.getBoundingClientRect(); if (r.bottom >= window.innerHeight - 2) h = Math.ceil(r.height); }
    var tb = document.querySelector('nav#tabs.tabs:not([hidden]), #ds-tabs.ds-tabs:not([hidden]), #gs-bar'); if (tb && tb.getClientRects().length && getComputedStyle(tb).display !== 'none') { var r2 = tb.getBoundingClientRect(); if (r2.bottom >= window.innerHeight - 2) h = Math.max(h, Math.ceil(r2.height) + 8); }   /* 하단바 위로(2026-11-29 대표 「메신저 단추 안 겹치게」) */
    document.documentElement.style.setProperty('--ds-chat-lift', h + 'px');
  }
  function badge(n) { var d = document.querySelector('#ds-chat-btn .dot'); if (!d) return; d.textContent = n > 9 ? '9+' : String(n); d.style.display = n > 0 ? 'block' : 'none';
    var b = $('ds-chat-btn'); if (b) b.setAttribute('aria-label', n > 0 ? '실시간 문의 열기 — 새 답변 ' + n + '개' : '실시간 문의 열기'); }

  function toggle(force, topic, ask) {
    var p = $('ds-chat'), b = $('ds-chat-btn'); if (!p) return;
    var on = force === undefined ? !p.classList.contains('on') : force;
    p.classList.toggle('on', on); b.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (on && ask && !cur) { stopLive(); pickView(); }   // 말풍선을 눌러 열면 먼저 「카카오톡 · 여기서」를 고르게 함(2026-11-20 대표 지시)
    else if (on && topic && TOPIC_KO[topic]) { stopLive(); cur = null; newView(false, topic); }   // 공지·안내에서 연 경우: 문의 유형을 미리 골라 둔 새 문의 화면
    else if (on) { if (cur) openConv(cur.id); else loadList(); }
    else { stopLive(); }
  }

  /* ---------- 화면 ---------- */
  /* 문의 방법 고르기: 카카오톡 오픈채팅(새 창) 또는 여기서 1:1 문의 */
  var KAKAO = 'https://open.kakao.com/o/gDLMkVXi', KAKAO_PW = '1118';
  function pickView() {
    shell('어디로 문의하시겠습니까?', false,
      '<p style="margin:2px 0 12px;line-height:1.6">편한 곳을 골라 주시길 바랍니다. 어느 쪽이든 같은 운영팀이 답변합니다.</p>'
      + '<a class="cv" href="' + KAKAO + '" target="_blank" rel="noopener noreferrer" data-a="kakao" style="display:block;box-sizing:border-box;text-decoration:none;color:inherit"><b>카카오톡 오픈채팅으로 문의</b><small>새 창에서 열립니다 · 입장 비밀번호 <b style="color:inherit">' + KAKAO_PW + '</b></small></a>'
      + '<button type="button" class="cv" data-a="here" style="width:100%;box-sizing:border-box;text-align:left;font:inherit;color:inherit;cursor:pointer"><b>여기서 1:1 문의</b><small>가록 안에서 바로 남기고, 답변이 오면 알림으로 알려 드립니다</small></button>'
      + '<a class="cv" href="mailto:hello@galog.kr?subject=' + encodeURIComponent('[가록 문의]') + '" style="display:block;box-sizing:border-box;text-decoration:none;color:inherit"><b>이메일로 문의</b><small>hello@galog.kr · 메일 앱이 열립니다. 화면 사진을 첨부하시면 더 빨리 도와드릴 수 있습니다</small></a>'
      + '<p class="note">카카오톡 오픈채팅에서는 카카오톡 프로필(닉네임)이 운영팀에 보입니다. 연락처 · 계좌번호 같은 개인정보는 적지 마시길 바랍니다.</p>');
  }
  function shell(title, back, body, foot) {
    var p = $('ds-chat');
    var oh = openHours();
    p.innerHTML = '<div class="hd">' + (back ? '<button type="button" data-a="back" aria-label="목록으로">‹</button>' : '') + '<b>' + esc(title) + '</b>'
      + '<button type="button" data-a="x" aria-label="닫기">×</button></div>'
      + '<div class="st' + (oh ? '' : ' off') + '"><i aria-hidden="true"></i><span>' + (oh ? '지금은 운영 시간이에요(평일 09:00~18:00). 보통 몇 시간 안에 답변드립니다.'
        : '지금은 운영 시간이 아니에요(평일 09:00~18:00). 남겨 주시면 다음 영업일에 답변드리고, 답변이 오면 알림과 메일로 알려 드립니다.') + '</span></div>'
      + '<div class="bd" id="ds-chat-bd">' + body + '</div>' + (foot ? '<div class="ft">' + foot + '</div>' : '');
    p.onclick = onClick;
  }
  function onClick(e) {
    var t = e.target.closest('[data-a]'); if (!t) return;
    var a = t.getAttribute('data-a');
    if (a === 'x') toggle(false);
    else if (a === 'back') { stopLive(); cur = null; loadList(); }
    else if (a === 'here') loadList();
    else if (a === 'kakao') { try { if (navigator.clipboard) navigator.clipboard.writeText(KAKAO_PW).catch(function () {}); } catch (x) {} }
    else if (a === 'new') newView();
    else if (a === 'open') openConv(t.getAttribute('data-id'));
    else if (a === 'topic') { document.querySelectorAll('#ds-chat .chips button').forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); }); }
    else if (a === 'start') start();
    else if (a === 'send') send();
    else if (a === 'close') closeConv();
    else if (a === 'login') location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search + (/^#chat/.test(location.hash) ? location.hash : '#chat'));
  }

  function loginView() {
    shell('실시간 문의', false, '<div class="empty">실시간 문의는 로그인한 회원만 이용할 수 있습니다.<br>로그인 없이 문의하려면 <a href="mailto:hello@galog.kr" style="color:inherit">hello@galog.kr</a> 로 메일을 보내 주시길 바랍니다.</div>',
      '<button type="button" class="pri" style="width:100%" data-a="login">로그인하고 문의하기</button>');
  }

  function loadList() {
    if (!me) return loginView();
    shell('실시간 문의', false, '<div class="empty">불러오는 중입니다</div>', '<button type="button" class="pri" style="width:100%" data-a="new">새 문의 남기기</button>');
    sb.from('ds_chat_conversations').select('id,topic,status,updated_at,user_unread').order('updated_at', { ascending: false }).limit(30).then(function (r) {
      if (r.error) { $('ds-chat-bd').innerHTML = '<div class="empty">문의 내역을 불러오지 못했습니다.</div>'; return; }
      convs = r.data || [];
      var total = convs.reduce(function (s, c) { return s + (c.user_unread || 0); }, 0); badge(total);
      if (!convs.length) return newView(true);
      $('ds-chat-bd').innerHTML = '<p class="lb">내 문의</p>' + convs.map(function (c) {
        var st = c.user_unread ? '<em class="n">새 답변</em>' : '<em>' + ({ open: '답변 대기', answered: '답변 완료', closed: '종료' })[c.status] + '</em>';
        return '<button type="button" class="cv" data-a="open" data-id="' + esc(c.id) + '">' + st + '<b>' + esc(TOPIC_KO[c.topic] || '문의') + '</b><small>' + esc(hhmm(c.updated_at)) + '</small></button>';
      }).join('');
    });
  }

  function newView(first, pick) {
    if (!me) return loginView();
    var sel = pick && TOPIC_KO[pick] ? pick : TOPICS[0][0];
    var chips = TOPICS.map(function (t) { return '<button type="button" data-a="topic" data-v="' + t[0] + '" aria-pressed="' + (t[0] === sel ? 'true' : 'false') + '">' + t[1] + '</button>'; }).join('');
    shell('새 문의', !first, '<p class="lb">어떤 문의입니까?</p><div class="chips" role="group" aria-label="문의 유형">' + chips + '</div>'
      + '<p class="lb">내용</p><textarea id="ds-chat-new" rows="6" maxlength="2000" placeholder="궁금한 점이나 불편한 점을 입력해 주시길 바랍니다. 어느 화면에서 어떤 일이 있었는지 입력해 주시면 더 빨리 도와드릴 수 있습니다."></textarea>'
      + '<p class="note">연락처·계좌번호·비밀번호는 적지 마시길 바랍니다. 대화 내용은 답변과 서비스 개선에만 쓰입니다.</p><p class="err" id="ds-chat-err" role="alert"></p>',
      '<button type="button" class="pri" style="width:100%" data-a="start">보내기</button>');
    setTimeout(function () { var t = $('ds-chat-new'); if (t) t.focus(); }, 30);
  }

  function start() {
    if (sending) return; var t = $('ds-chat-new'); var body = t ? t.value.trim() : '';
    if (!body) { $('ds-chat-err').textContent = '내용을 입력해 주시길 바랍니다.'; return; }
    var tp = document.querySelector('#ds-chat .chips button[aria-pressed=true]'); var topic = tp ? tp.getAttribute('data-v') : 'etc';
    sending = true; var btn = document.querySelector('#ds-chat [data-a=start]'); if (btn) btn.disabled = true;
    sb.rpc('ds_chat_start', { p_topic: topic, p_body: body, p_service: SVC, p_page: location.pathname }).then(function (r) {
      sending = false; if (btn) btn.disabled = false;
      if (r.error) { $('ds-chat-err').textContent = errKo(r.error); return; }
      openConv(r.data);
    });
  }

  function openConv(id) {
    cur = { id: id };
    shell('문의 대화', true, '<div class="empty">불러오는 중입니다</div>',
      '<div class="row"><textarea id="ds-chat-in" rows="1" maxlength="2000" placeholder="메시지 입력" aria-label="메시지"></textarea><button type="button" class="pri" data-a="send">보내기</button></div>'
      + '<p class="err" id="ds-chat-err" role="alert"></p>');
    var ta = $('ds-chat-in');
    ta.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } });
    ta.addEventListener('input', function () { ta.style.height = 'auto'; ta.style.height = Math.min(140, ta.scrollHeight) + 'px'; });
    Promise.all([
      sb.from('ds_chat_conversations').select('*').eq('id', id).maybeSingle(),
      sb.from('ds_chat_messages').select('id,sender,body,created_at').eq('conversation_id', id).order('created_at', { ascending: true }).limit(500)
    ]).then(function (rs) {
      if (rs[0].error || !rs[0].data) { $('ds-chat-bd').innerHTML = '<div class="empty">대화를 불러오지 못했습니다.</div>'; return; }
      cur = rs[0].data; msgs = rs[1].data || [];
      drawMsgs(); live(); sb.rpc('ds_chat_read', { p_conv: id }).then(function () { refreshBadge(); });
      setTimeout(function () { ta.focus(); }, 30);
    });
  }

  function drawMsgs() {
    var bd = $('ds-chat-bd'); if (!bd || !cur) return;
    var html = '<p class="lb">' + esc(TOPIC_KO[cur.topic] || '문의') + ' · ' + esc(hhmm(cur.created_at)) + ' 시작</p>', prev = null;
    msgs.forEach(function (m) {
      if (m.sender === 'system') { html += '<div class="m sys"><div class="b">' + esc(m.body) + '</div></div>'; prev = null; return; }
      var mine = m.sender === 'user';
      if (!mine && prev !== 'admin') html += '<p class="who">가록 운영팀</p>';
      html += '<div class="m ' + (mine ? 'me' : 'op') + '"><div class="b">' + esc(m.body) + '<span class="t">' + esc(hhmm(m.created_at)) + '</span></div></div>';
      prev = m.sender;
    });
    if (cur.status !== 'closed' && msgs.length && msgs[msgs.length - 1].sender === 'user') html += '<p class="note" style="text-align:center">' + (openHours() ? '확인 후 답변드리겠습니다.' : '다음 영업일에 답변드리고, 알림과 메일로 알려 드립니다.') + '</p>';
    if (cur.status !== 'closed') html += '<div style="text-align:center;margin-top:10px"><button type="button" class="gh" data-a="close">문의 종료하기</button></div>';
    bd.innerHTML = html; bd.scrollTop = bd.scrollHeight;
  }

  function send() {
    if (sending || !cur) return; var ta = $('ds-chat-in'); var body = ta ? ta.value.trim() : ''; if (!body) return;
    sending = true; var btn = document.querySelector('#ds-chat [data-a=send]'); if (btn) btn.disabled = true; $('ds-chat-err').textContent = '';
    sb.rpc('ds_chat_send', { p_conv: cur.id, p_body: body }).then(function (r) {
      sending = false; if (btn) btn.disabled = false;
      if (r.error) { $('ds-chat-err').textContent = errKo(r.error); return; }
      ta.value = ''; ta.style.height = 'auto'; cur.status = 'open'; pull();
    });
  }

  function closeConv() {
    if (!cur) return;
    if (!confirm('이 문의를 종료하시겠습니까? 종료한 뒤에도 메시지를 보내면 다시 열립니다.')) return;
    sb.rpc('ds_chat_close', { p_conv: cur.id }).then(function () { cur.status = 'closed'; pull(); });
  }

  /* ---------- 실시간 ---------- */
  function pull() {
    if (!cur) return;
    var last = msgs.length ? msgs[msgs.length - 1].created_at : '1970-01-01T00:00:00Z';
    sb.from('ds_chat_messages').select('id,sender,body,created_at').eq('conversation_id', cur.id).gt('created_at', last).order('created_at', { ascending: true }).then(function (r) {
      if (r.error || !r.data || !r.data.length) return;
      var seen = {}; msgs.forEach(function (m) { seen[m.id] = 1; });
      var add = r.data.filter(function (m) { return !seen[m.id]; }); if (!add.length) return;
      msgs = msgs.concat(add);
      sb.from('ds_chat_conversations').select('status').eq('id', cur.id).maybeSingle().then(function (c) { if (c && c.data) cur.status = c.data.status; drawMsgs(); });
      if (add.some(function (m) { return m.sender !== 'user'; })) sb.rpc('ds_chat_read', { p_conv: cur.id });
    });
  }
  function live() {
    stopLive();
    try {
      chan = sb.channel('ds-chat-' + cur.id).on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ds_chat_messages', filter: 'conversation_id=eq.' + cur.id }, function () { pull(); }).subscribe();
    } catch (e) { chan = null; }
    pollT = setInterval(function () { if (document.visibilityState === 'visible') pull(); }, 6000);   // 실시간이 막혀도 6초마다 확인
  }
  function stopLive() { if (pollT) { clearInterval(pollT); pollT = null; } if (chan) { try { sb.removeChannel(chan); } catch (e) {} chan = null; } }

  function refreshBadge() {
    if (!me) return badge(0);
    sb.from('ds_chat_conversations').select('user_unread').gt('user_unread', 0).then(function (r) {
      if (r.error) return; badge((r.data || []).reduce(function (s, c) { return s + (c.user_unread || 0); }, 0));
    });
  }

  /* ---------- 시작 ---------- */
  function boot() {
    withSb(function (c) {
      c.auth.getSession().then(function (r) {
        me = r && r.data && r.data.session ? r.data.session.user : null;
        if (!me && !ON_SUPPORT) return;            // 로그인한 회원에게만 버튼(고객 지원 페이지는 로그인 안내까지 표시)
        // SQL 1053 적용 여부 확인 — 표가 없으면 404(PGRST205). head 요청은 오류 메시지가 비어 있으므로 상태 코드로 판단
        var probe = c.from('ds_chat_conversations').select('id').limit(1);
        probe.then(function (x) {
          var e = x && x.error, t = e ? String((e.code || '') + ' ' + (e.message || '')) : '';
          if (e && (x.status === 404 || /PGRST205|PGRST202|ds_chat_conversations|relation|schema cache/i.test(t))) return;   // SQL 1053 미적용 → 표시 안 함
          ready = true; mountBtn(); refreshBadge();
          badgeT = setInterval(function () { if (document.visibilityState === 'visible' && !($('ds-chat') && $('ds-chat').classList.contains('on'))) refreshBadge(); }, 60000);
          if (/(^|[#&?])chat(=|$|&)/.test(location.hash + '&' + location.search)) toggle(true, hashTopic());
        });
      }).catch(function () {});
      try { c.auth.onAuthStateChange(function (_e, s) { var was = !!me; me = s ? s.user : null; if (was && !me) { var p = $('ds-chat'); if (p) p.classList.remove('on'); badge(0); } }); } catch (e) {}
    });
    window.addEventListener('hashchange', function () { if (ready && /(^|#)chat/.test(location.hash)) toggle(true, hashTopic()); });
  }
  // #chat=billing 처럼 주소에 문의 유형을 붙이면 그 유형을 미리 골라 둔 채로 열립니다
  function hashTopic() { var m = /(?:^|[#&?])chat=([a-z]+)/.exec(location.hash + '&' + location.search); return m && TOPIC_KO[m[1]] ? m[1] : null; }
  // DS_CHAT.open() 또는 DS_CHAT.open({ topic: 'billing' }) — 열었으면 true, 메신저를 쓸 수 없는 상태면 false
  window.DS_CHAT = { open: function (o) { if (!ready) return false; toggle(true, o && o.topic); return true; }, ready: function () { return ready; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
