/* 돌봄 기록 말풍선 — 메신저처럼(2026-11-28 대표 「말풍선 기능 반려동물 육아 어르신으로 확대 · 메신저처럼 · 입력하러 가기가 불편」)
   가계부의 기록 말풍선(서버 ds_note_* 함수, sql/1215 · 1262)을 반려동물 · 육아 · 어르신 기록에도 씁니다.
   · DS_CARENOTE.btn(scope, owner, rec, label): 기록 줄에 붙이는 작은 말풍선 단추(쓸 수 있을 때만 보임 — 서버가 허락한 범위 · 날짜)
   · 누르면 메신저 창: 시간순 말풍선 + 맨 아래 입력 줄 하나(엔터로 보내기, @로 함께 보는 사람 부르기). 해결 · 삭제 · 신고 · 차단.
   · 볼 수 있는 사람 · 쓸 수 있는 날(육아 12월 20일 · 어르신 12월 28일부터)은 서버(_rn_people)가 정합니다 — 화면은 서버 답만 따릅니다.
   · 글은 이용자가 「보내기」를 눌렀을 때만 저장합니다. */
(function () {
  'use strict';
  if (window.DS_CARENOTE) return;
  var URL0 = 'https://rnyfvhttbqkuaixotloc.supabase.co', KEY0 = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-', SB = null, OK = {}, ST = null;
  function sb() { if (SB) return SB; try { if (window.supabase && window.supabase.createClient) SB = window.supabase.createClient(URL0, KEY0); } catch (e) {} return SB; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toast(m) { if (window.DS_TOAST) return window.DS_TOAST(m); var t = document.getElementById('toast'); if (t) { t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { t.classList.remove('on'); }, 2200); } }
  var HOME = { pet: '/pet/', baby: '/baby/', parent: '/senior/' };
  /* 이 범위 · 주인으로 쓸 수 있는지(한 번 묻고 기억) */
  function can(scope, owner) {
    var k = scope + '|' + owner; if (OK[k] != null) return OK[k] === true;
    OK[k] = 'wait'; var c = sb(); if (!c || !owner) { OK[k] = false; return false; }
    c.rpc('ds_note_people', { p_scope: scope, p_owner: owner, p_profile: null }).then(function (r) {
      OK[k] = !r.error && Array.isArray(r.data) && r.data.some(function (p) { return p.me; });
      if (OK[k]) [].forEach.call(document.querySelectorAll('[data-cn][hidden]'), function (b) { if (b.getAttribute('data-cn').indexOf(k + '|') === 0) b.hidden = false; });
    }, function () { OK[k] = false; });
    return false;
  }
  var IC = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';
  function btn(scope, owner, rec, label, cls) {
    if (!owner || !rec) return '';
    var on = can(scope, owner);
    return '<button type="button" class="' + (cls || 'btn btn-line btn-sm') + ' cn-b" data-cn="' + esc(scope + '|' + owner + '|' + rec) + '" data-cnl="' + esc(label || '기록') + '"' + (on ? '' : ' hidden') + ' aria-label="' + esc((label || '기록') + ' 말풍선') + '">' + IC + '<span>말풍선</span></button>';
  }
  function css() {
    if (document.getElementById('cn-css')) return;
    var s = document.createElement('style'); s.id = 'cn-css';
    s.textContent = '.cn-b{display:inline-flex;align-items:center;gap:5px}'
      + '#cn-sh{position:fixed;inset:0;z-index:2147483100;display:flex;align-items:flex-end;justify-content:center;background:rgba(31,27,22,.38)}'
      + '#cn-sh .sh{width:100%;max-width:520px;max-height:88vh;display:flex;flex-direction:column;gap:10px;padding:16px 16px calc(14px + env(safe-area-inset-bottom));border-radius:24px 24px 0 0;background:var(--u-bg,#F3EEE3);color:var(--u-ink,#1F1B16);box-sizing:border-box}'
      + '#cn-sh .hd{display:flex;align-items:center;gap:8px}#cn-sh .hd b{flex:1;font-size:17px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'
      + '#cn-sh .x{width:42px;height:42px;border-radius:50%;border:1.5px solid var(--u-hair2,rgba(31,27,22,.2));background:var(--u-surf,#FBF8F2);color:var(--u-ink);display:grid;place-items:center;cursor:pointer}'
      + '#cn-sh .top{display:flex;align-items:center;justify-content:space-between;gap:8px}#cn-sh .tag{font-size:12.5px;font-weight:800;padding:4px 10px;border-radius:999px;color:var(--u-acc,#A8432F);background:var(--u-soft,#F1E6DF)}'
      + '#cn-sh .pill{min-height:36px;padding:0 14px;border-radius:999px;border:1.5px solid var(--u-hair2,rgba(31,27,22,.2));background:var(--u-surf,#FBF8F2);color:var(--u-ink);font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}'
      + '#cn-sh .chat{flex:1;min-height:120px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:4px 2px;overscroll-behavior:contain}'
      + '#cn-sh .day{align-self:center;font-size:12px;font-weight:700;color:var(--u-mid,#6B6359);padding:3px 10px;border-radius:999px;background:var(--u-surf,#FBF8F2)}'
      + '#cn-sh .bub{align-self:flex-start;max-width:82%;display:flex;flex-direction:column;gap:3px}#cn-sh .bub.me{align-self:flex-end;align-items:flex-end}'
      + '#cn-sh .who{font-size:12.5px;color:var(--u-mid,#6B6359);margin-left:6px}'
      + '#cn-sh .tx{padding:10px 14px;border-radius:18px 18px 18px 6px;background:var(--u-surf,#FBF8F2);border:1px solid var(--u-hair,rgba(31,27,22,.1));font-size:15px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}'
      + '#cn-sh .bub.me .tx{border-radius:18px 18px 6px 18px;background:var(--u-acc,#A8432F);border-color:transparent;color:#fff}'
      + '#cn-sh .meta{display:flex;align-items:center;gap:2px;font-size:11.5px;color:var(--u-mid,#6B6359);padding:0 6px}#cn-sh .meta button{border:0;background:none;color:inherit;font:inherit;font-size:11.5px;min-height:28px;padding:0 4px;cursor:pointer}'
      + '#cn-sh .empty{padding:22px 12px;text-align:center;font-size:13.5px;color:var(--u-mid,#6B6359);line-height:1.6}'
      + '#cn-sh .ppl{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none}#cn-sh .ppl button{flex:none;min-height:34px;padding:0 12px;border-radius:999px;border:1.5px solid var(--u-hair2,rgba(31,27,22,.2));background:var(--u-surf,#FBF8F2);color:var(--u-ink);font:inherit;font-size:13px;font-weight:700;cursor:pointer}'
      + '#cn-sh .bar{display:flex;align-items:flex-end;gap:8px;padding:8px;border-radius:24px;border:1.5px solid var(--u-hair2,rgba(31,27,22,.2));background:var(--u-surf,#FBF8F2)}#cn-sh .bar:focus-within{border-color:var(--u-acc,#A8432F)}'
      + '#cn-sh textarea{flex:1;min-width:0;min-height:40px;max-height:120px;resize:none;border:0;background:transparent;color:var(--u-ink);font:inherit;font-size:16px;line-height:1.45;padding:9px 6px;outline:0}'
      + '#cn-sh .send{flex:none;width:42px;height:42px;border-radius:50%;border:0;display:grid;place-items:center;background:var(--u-acc,#A8432F);color:#fff;cursor:pointer}';
    document.head.appendChild(s);
  }
  function close() { var w = document.getElementById('cn-sh'); if (w) w.remove(); ST = null; }
  function when(d) { try { var x = new Date(d); return pad(x.getHours()) + ':' + pad(x.getMinutes()); } catch (e) { return ''; } }
  function dkey(d) { try { var x = new Date(d); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); } catch (e) { return ''; } }
  function blocked() { try { var a = JSON.parse(localStorage.getItem('semteo.noteblock.v1') || '[]'); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; } }
  async function open(v, label) {
    var a = String(v || '').split('|'), t = { scope: a[0], owner: a[1], rec: a.slice(2).join('|') }, c = sb(); if (!c || !t.rec) return;
    css(); ST = { t: t, v: v, label: label || (ST && ST.label) || '기록' };
    var q = await Promise.all([c.rpc('ds_note_list', { p_scope: t.scope, p_owner: t.owner, p_profile: null, p_record: t.rec }), c.rpc('ds_note_people', { p_scope: t.scope, p_owner: t.owner, p_profile: null })]);
    if (q[0].error) { toast('말풍선을 불러오지 못했습니다'); return; }
    var blk = blocked(), L = (q[0].data || []).filter(function (n) { return n.mine || blk.indexOf(String(n.author)) < 0; }), ppl = (q[1].data || []).filter(function (p) { return !p.me; });
    ST.ppl = ppl; ST.list = L;
    var roots = L.filter(function (n) { return !n.parent; }).sort(function (x, y) { return x.created_at < y.created_at ? 1 : -1; }), op = roots.filter(function (r) { return !r.resolved_at; })[0] || null;
    var d0 = '', chat = L.slice().sort(function (x, y) { return x.created_at < y.created_at ? -1 : 1; }).map(function (n) {
      var d = dkey(n.created_at), hd = d !== d0 ? '<div class="day">' + (+d.slice(5, 7)) + '월 ' + (+d.slice(8, 10)) + '일</div>' : ''; d0 = d;
      var tx = esc(n.body); (q[1].data || []).forEach(function (p) { tx = tx.split('@' + esc(p.label)).join('<b>@' + esc(p.label) + '</b>'); });
      return hd + '<div class="bub' + (n.mine ? ' me' : '') + '">' + (n.mine ? '' : '<span class="who">' + esc(n.author_label || '') + '</span>') + '<div class="tx">' + tx + '</div><span class="meta">' + when(n.created_at)
        + (n.mine ? '<button type="button" data-cndel="' + esc(n.id) + '">삭제</button>' : '<button type="button" data-cnrep="' + esc(n.id) + '">신고</button><button type="button" data-cnblk="' + esc(String(n.author || '')) + '">차단</button>') + '</span></div>';
    }).join('');
    var w = document.getElementById('cn-sh'); if (!w) { w = document.createElement('div'); w.id = 'cn-sh'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); document.body.appendChild(w); }
    w.setAttribute('aria-label', ST.label + ' 말풍선');
    w.innerHTML = '<div class="sh"><div class="hd"><b>' + esc(ST.label) + '</b><button type="button" class="x" data-cnx="1" aria-label="닫기">✕</button></div>'
      + (L.length ? '<div class="top">' + (op ? '<span class="tag">대화 중</span><button type="button" class="pill" data-cnres="' + esc(op.id) + '" data-cndone="1">해결로 표시</button>' : '<span class="tag">해결됨</span>' + (roots[0] ? '<button type="button" class="pill" data-cnres="' + esc(roots[0].id) + '" data-cndone="0">다시 열기</button>' : '')) + '</div>' : '')
      + '<div class="chat" id="cnChat">' + (L.length ? chat : '<div class="empty">' + (ppl.length ? '이 기록을 함께 보는 가족과 이야기합니다. @로 부르면 알림이 갑니다.' : '나만 보는 메모로 남습니다. 함께 쓰기를 켠 가족이 있으면 그분도 봅니다.') + '</div>') + '</div>'
      + (ppl.length ? '<div class="ppl" role="group" aria-label="알릴 사람">' + ppl.map(function (p) { return '<button type="button" data-cnat="' + esc(p.label) + '">@' + esc(p.label) + '</button>'; }).join('') + '</div>' : '')
      + '<div class="bar"><textarea id="cnIn" maxlength="500" rows="1" placeholder="' + (ppl.length ? '메시지 · @로 부르기' : '메모 남기기') + '" aria-label="메시지"></textarea><button type="button" class="send" data-cnsend="' + (op ? esc(op.id) : 'new') + '" aria-label="보내기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button></div></div>';
    setTimeout(function () { var ch = document.getElementById('cnChat'); if (ch) ch.scrollTop = ch.scrollHeight; }, 30);
  }
  async function send(b) {
    if (!ST || b.disabled) return; var inp = document.getElementById('cnIn'), txt = String(inp && inp.value || '').trim(); if (!txt) { toast('내용을 입력하시길 바랍니다'); return; }
    var pid = b.getAttribute('data-cnsend'), men = (ST.ppl || []).filter(function (p) { return txt.indexOf('@' + p.label) >= 0; }).map(function (p) { return p.id; }), t = ST.t;
    b.disabled = true;
    var r = await sb().rpc('ds_note_add', { p_scope: t.scope, p_owner: t.owner, p_profile: null, p_record: t.rec, p_parent: pid === 'new' ? null : pid, p_body: txt, p_mentions: men, p_href: HOME[t.scope] + '?note=' + encodeURIComponent(ST.v) });
    b.disabled = false;
    if (r.error) { toast(/too_many/.test(r.error.message || '') ? '이 기록에는 더 남길 수 없습니다' : '남기지 못했습니다'); return; }
    if (men.length) toast(men.length + '명에게 알림을 보냈습니다'); open(ST.v, ST.label);
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-cn],[data-cnx],[data-cnsend],[data-cnres],[data-cndel],[data-cnrep],[data-cnblk],[data-cnat],#cn-sh'); if (!b) return;
    if (b.id === 'cn-sh') { if (e.target === b) close(); return; }
    e.preventDefault(); e.stopPropagation();
    if (b.hasAttribute('data-cn')) return open(b.getAttribute('data-cn'), b.getAttribute('data-cnl'));
    if (b.hasAttribute('data-cnx')) return close();
    if (b.hasAttribute('data-cnsend')) return send(b);
    if (b.hasAttribute('data-cnat')) { var ta = document.getElementById('cnIn'); if (ta) { var lb = '@' + b.getAttribute('data-cnat') + ' '; if (ta.value.indexOf(lb.trim()) < 0) ta.value = (ta.value ? ta.value.replace(/\s*$/, ' ') : '') + lb; ta.focus(); } return; }
    if (b.hasAttribute('data-cnres')) { b.disabled = true; sb().rpc('ds_note_resolve', { p_id: b.getAttribute('data-cnres'), p_done: b.getAttribute('data-cndone') === '1', p_href: HOME[ST.t.scope] + '?note=' + encodeURIComponent(ST.v) }).then(function (r) { if (r.error) toast('바꾸지 못했습니다'); open(ST.v, ST.label); }); return; }
    if (b.hasAttribute('data-cndel')) { if (b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 삭제'; return; } sb().rpc('ds_note_delete', { p_id: b.getAttribute('data-cndel') }).then(function (r) { if (r.error) toast('삭제하지 못했습니다'); open(ST.v, ST.label); }); return; }
    if (b.hasAttribute('data-cnrep')) { if (b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 신고'; return; } var n = (ST.list || []).filter(function (x) { return String(x.id) === b.getAttribute('data-cnrep'); })[0]; if (!n) return;
      sb().rpc('ds_error_report', { p_service: ST.t.scope, p_page: '말풍선 신고', p_version: '', p_message: ('[말풍선 신고] ' + (n.author_label || '') + ': ' + String(n.body || '')).slice(0, 300), p_code: JSON.stringify({ note: n.id, scope: ST.t.scope }).slice(0, 1800) }).then(function (r) { toast(r.error ? '신고하지 못했습니다. hello@galog.kr 로 알려 주시길 바랍니다' : '신고를 접수했습니다. 운영자가 확인한 뒤 조치합니다'); }); return; }
    if (b.hasAttribute('data-cnblk')) { if (b.getAttribute('data-sure') !== '1') { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 차단'; return; } try { var bl = blocked(); bl.push(b.getAttribute('data-cnblk')); localStorage.setItem('semteo.noteblock.v1', JSON.stringify(bl.slice(-200))); } catch (x) {} toast('이 기기에서 그 사람의 말풍선을 숨깁니다'); open(ST.v, ST.label); return; }
  }, true);
  document.addEventListener('keydown', function (e) { var t = e.target; if (e.key === 'Escape' && document.getElementById('cn-sh')) return close(); if (!t || t.id !== 'cnIn' || e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return; e.preventDefault(); var s0 = document.querySelector('#cn-sh [data-cnsend]'); if (s0) s0.click(); });
  document.addEventListener('input', function (e) { var t = e.target; if (t && t.id === 'cnIn') { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; } });
  /* 알림에서 열기: ?note=scope|owner|rec */
  function fromUrl() { try { var v = new URLSearchParams(location.search).get('note'); if (v && /^(pet|baby|parent)\|/.test(v)) { history.replaceState(null, '', location.pathname); setTimeout(function () { open(v, '기록'); }, 900); } } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fromUrl); else fromUrl();
  /* 화면의 칸에 남긴 댓글 수(datasmith-surface.js 「화면에 댓글 남기기」가 씀) — 같은 서버 함수, 기록 번호 자리에 'pin:<탭>:<칸 이름>' */
  function counts(scope, owner) { var c = sb(); if (!c || !owner) return Promise.resolve({}); return c.rpc('ds_note_counts', { p_scope: scope, p_owner: owner, p_profile: null }).then(function (r) { return (!r.error && r.data) || {}; }, function () { return {}; }); }
  window.DS_CARENOTE = { btn: btn, open: open, can: can, counts: counts };
})();
