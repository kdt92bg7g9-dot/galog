/* 진료비 함께 나누기(2026-11-28 대표 「가족들이 함께 진료비를 대는 경우가 많아 매번 청구하는 게 번거로우니 해소해 주는 느낌으로 · 가족들의 결정을 참고용으로 돕는다」)
   공통 부품 — 어르신 병원 일정(senior/app.js)에서 씁니다. 다른 다이어리 화면도 같은 칸 · 같은 카드를 씁니다.
   · 돈을 대신 보내거나 받지 않습니다. 몫을 나눠 적고 「낸 몫」을 체크하는 기록입니다.
   · 「몫 알려 주기」는 이용자 휴대폰의 공유 창(또는 복사)으로 글만 만들어 드립니다 — 가록이 누구에게도 보내지 않습니다.
   · 기록 값: e.split = { ppl: [{ n: '나', amt: 140000, paid: true, at: '2026-11-20' }, …] } (금액은 원, 이름은 이용자가 적은 호칭) */
(function () {
  'use strict';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var $ = function (id) { return document.getElementById(id); };
  var won = function (n) { return Math.round(+n || 0).toLocaleString('ko-KR'); };
  var num = function (v) { var n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, '')); return isFinite(n) ? n : 0; };
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  var today = function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  var MEM = 'ds.split.names';

  function lastNames() { try { var a = JSON.parse(localStorage.getItem(MEM) || '[]'); return Array.isArray(a) ? a.slice(0, 6) : []; } catch (e) { return []; } }
  function remember(names) { try { localStorage.setItem(MEM, JSON.stringify(names.filter(function (n) { return n && n !== '나'; }).slice(0, 6))); } catch (e) {} }

  function rowHTML(p, i) {
    return '<div class="ds-sp-r" data-sp-i="' + i + '"><input class="ds-sp-n" maxlength="12" aria-label="나눌 사람 호칭" value="' + esc(p.n || '') + '" placeholder="(예시) 동생"' + (p.n === '나' && i === 0 ? ' readonly' : '') + '>'
      + '<span class="ds-sp-w"><input class="ds-sp-a" inputmode="numeric" aria-label="몫" value="' + (p.amt ? won(p.amt) : '') + '" placeholder="0"><small>원</small></span>'
      + '<label class="ds-sp-p"><input type="checkbox"' + (p.paid ? ' checked' : '') + '><span>냄</span></label>'
      + (i > 0 ? '<button type="button" class="ds-sp-x" data-sp-del="' + i + '" aria-label="이 사람 빼기">×</button>' : '<i class="ds-sp-x" aria-hidden="true"></i>') + '</div>';
  }
  /* 기록 창 칸 — split: 저장된 값(없으면 지난번 이름으로 미리 채움) */
  function formHTML(split) {
    var on = !!(split && split.ppl && split.ppl.length);
    var P = on ? split.ppl : [{ n: '나', paid: true }].concat(lastNames().map(function (n) { return { n: n }; }));
    if (P.length < 2) P.push({ n: '' });
    return '<div class="fld ds-sp" id="spBox"><label class="ds-sp-on"><input type="checkbox" id="spOn"' + (on ? ' checked' : '') + '><span><b>가족과 나누기</b><small>몫을 나눠 적고, 낸 몫을 체크합니다</small></span></label>'
      + '<div id="spMore"' + (on ? '' : ' hidden') + '><div id="spRows">' + P.map(rowHTML).join('') + '</div>'
      + '<div class="ds-sp-btns"><button type="button" data-sp-add="1">+ 사람 추가</button><button type="button" data-sp-even="1">똑같이 나누기</button></div>'
      + '<span class="bb-note" id="spSum"></span></div></div>';
  }
  function rows() { return [].map.call(document.querySelectorAll('#spRows .ds-sp-r'), function (r) { return { n: (r.querySelector('.ds-sp-n').value || '').trim(), amt: num(r.querySelector('.ds-sp-a').value), paid: r.querySelector('.ds-sp-p input').checked }; }); }
  function paint(L) { var b = $('spRows'); if (b) b.innerHTML = L.map(rowHTML).join(''); sum(); }
  function even(total) { var L = rows(), n = L.length; if (!n || !(total > 0)) return; var each = Math.floor(total / n / 10) * 10, rest = total - each * n; L.forEach(function (p, i) { p.amt = each + (i === 0 ? rest : 0); }); paint(L); }
  function sum(total) {
    var el = $('spSum'); if (!el) return; total = total != null ? total : num(($('fCost') || {}).value);
    var L = rows(), s = L.reduce(function (a, p) { return a + p.amt; }, 0), paid = L.filter(function (p) { return p.paid; }).reduce(function (a, p) { return a + p.amt; }, 0);
    el.textContent = '나눈 합계 ₩' + won(s) + (total ? ' / 진료비 ₩' + won(total) : '') + ' · 낸 몫 ₩' + won(paid) + ' · 남은 몫 ₩' + won(s - paid);
  }
  /* 누르기 · 바꾸기 · 입력 — 처리했으면 true */
  function click(b) {
    if (!b || !b.getAttribute) return false;
    if (b.getAttribute('data-sp-add')) { var L = rows(); if (L.length >= 8) return true; L.push({ n: '' }); paint(L); var ins = document.querySelectorAll('#spRows .ds-sp-n'); if (ins.length) ins[ins.length - 1].focus(); return true; }
    if (b.getAttribute('data-sp-even')) { even(num(($('fCost') || {}).value)); return true; }
    if (b.getAttribute('data-sp-del')) { var i = +b.getAttribute('data-sp-del'), L2 = rows(); L2.splice(i, 1); paint(L2); return true; }
    return false;
  }
  function change(t) {
    if (!t) return false;
    if (t.id === 'spOn') { var m = $('spMore'); if (m) m.hidden = !t.checked; if (t.checked && !rows().some(function (p) { return p.amt; })) even(num(($('fCost') || {}).value)); sum(); return true; }
    if (t.closest && t.closest('#spRows')) { sum(); return true; }
    return false;
  }
  function input(t) {
    if (!t || !t.classList) return false;
    if (t.classList.contains('ds-sp-a')) { var c = String(t.value || '').replace(/[^0-9]/g, ''); t.value = c ? won(+c) : ''; sum(); return true; }
    if (t.id === 'fCost' && $('spOn') && $('spOn').checked) { sum(); return false; }
    return false;
  }
  /* 저장할 값 — 끄면 null, 잘못되면 { err } */
  function read(total) {
    if (!$('spOn') || !$('spOn').checked) return null;
    var prev = {}; (read.prev || []).forEach(function (p) { prev[p.n] = p; });
    var L = rows().filter(function (p) { return p.n || p.amt; });
    if (L.length < 2) return { err: '함께 나눌 사람을 한 명 이상 더 적어 주시길 바랍니다.' };
    if (L.some(function (p) { return !p.n; })) return { err: '나눌 사람의 호칭을 적어 주시길 바랍니다.' };
    var s = L.reduce(function (a, p) { return a + p.amt; }, 0);
    if (total > 0 && s !== total) return { err: '나눈 합계(₩' + won(s) + ')가 진료비(₩' + won(total) + ')와 다릅니다. 「똑같이 나누기」를 누르거나 몫을 고쳐 주시길 바랍니다.' };
    remember(L.map(function (p) { return p.n; }));
    return { ppl: L.map(function (p) { var o = { n: p.n.slice(0, 12), amt: Math.round(p.amt), paid: !!p.paid }; if (p.paid) o.at = (prev[p.n] && prev[p.n].paid && prev[p.n].at) || today(); return o; }) };
  }
  function line(e) { var s = e && e.split; if (!s || !s.ppl) return ''; var left = s.ppl.filter(function (p) { return !p.paid; }).length; return s.ppl.length + '명이 나눔' + (left ? ' · 남은 몫 ' + left + '명' : ' · 모두 냄'); }

  /* 「함께 낸 진료비」 카드 — list: [{ t, cost, split }] (그 사람의 병원 일정), who: 이름 */
  function card(list, who) {
    var now = new Date(), ym = now.getFullYear() + '-' + pad(now.getMonth() + 1);
    var mon = function (t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
    var S = list.filter(function (e) { return e.split && e.split.ppl && e.split.ppl.length; });
    if (!S.length) return '';
    var cur = S.filter(function (e) { return mon(e.t) === ym; }), pool = cur.length ? cur : S.filter(function (e) { return mon(e.t) === mon(S[0].t); });
    var label = cur.length ? (now.getMonth() + 1) + '월' : (new Date(pool[0].t).getMonth() + 1) + '월';
    var tot = 0, paid = 0, by = {}, ord = [];
    pool.forEach(function (e) { e.split.ppl.forEach(function (p) { tot += p.amt; if (p.paid) paid += p.amt; if (!by[p.n]) { by[p.n] = { n: p.n, amt: 0, paid: 0, at: '' }; ord.push(p.n); } by[p.n].amt += p.amt; if (p.paid) { by[p.n].paid += p.amt; if (p.at > by[p.n].at) by[p.n].at = p.at; } }); });
    var three = [2, 1, 0].map(function (k) { var d = new Date(now.getFullYear(), now.getMonth() - k, 1), key = d.getFullYear() + '-' + pad(d.getMonth() + 1); return { m: (d.getMonth() + 1) + '월', v: list.filter(function (e) { return mon(e.t) === key; }).reduce(function (a, e) { return a + (+e.cost || 0); }, 0), cur: k === 0 }; });
    var mx = Math.max.apply(null, three.map(function (x) { return x.v; }).concat([1]));
    var pct = tot ? Math.round(paid / tot * 100) : 0;
    return '<div class="card ds-spc" data-ds-new="2026-11-28"><div class="gr-sec"><b>' + esc(who || '') + ' 진료비 · ' + label + '</b><span>' + ord.length + '명이 나눔</span></div>'
      + '<b class="ds-spc-v">₩' + won(tot) + '</b>'
      + '<div class="ds-spc-bar" role="img" aria-label="낸 몫 ' + pct + '%"><i style="width:' + pct + '%"></i></div>'
      + '<div class="ds-spc-lg"><span>낸 몫 ₩' + won(paid) + '</span><span>남은 몫 ₩' + won(tot - paid) + '</span></div>'
      + ord.map(function (n) { var p = by[n], done = p.paid >= p.amt; return '<div class="ds-spc-p"><span class="ds-spc-av">' + esc(n.replace(/^\(예시\)\s*/, '').slice(0, 1)) + '</span><span class="ds-spc-n"><b>' + esc(n) + '</b><small>' + (done ? (p.at ? p.at.slice(5).replace('-', '월 ') + '일 냄' : '냄') : '아직 내지 않음') + '</small></span><b class="ds-spc-a">₩' + won(p.amt) + '</b><span class="ds-spc-t' + (done ? ' ok' : '') + '">' + (done ? '낸 몫' : '남은 몫') + '</span></div>'; }).join('')
      + '<div class="ds-spc-3"><span class="ds-spc-3h">함께 정할 때 참고 · 최근 3개월 진료비</span><div class="ds-spc-3b">' + three.map(function (x) { return '<div><i style="height:' + Math.max(6, Math.round(x.v / mx * 44)) + 'px' + (x.cur ? '' : ';opacity:.45') + '"></i><small>' + x.m + '</small><small>₩' + won(x.v) + '</small></div>'; }).join('') + '</div></div>'
      + '<div class="grid2"><button type="button" class="btn sp" data-sp-share="1">몫 알려 주기</button><button type="button" class="btn ghost" data-f="clinic">진료 기록 보기</button></div>'
      + '<span class="bb-note">몫을 정리해 보여 드립니다. 돈을 대신 보내거나 결정을 대신하지는 않습니다.</span></div>';
  }
  /* 「몫 알려 주기」 — 휴대폰 공유 창(없으면 복사)으로 글만 */
  function share(list, who, toast) {
    var left = [], tot = 0;
    list.forEach(function (e) { if (!e.split) return; e.split.ppl.forEach(function (p) { tot += p.amt; if (!p.paid) left.push(p.n + ' ₩' + won(p.amt)); }); });
    var txt = (who ? who + ' ' : '') + '진료비를 가족과 나눴습니다. 합계 ₩' + won(tot) + '.' + (left.length ? ' 남은 몫: ' + left.join(', ') + '.' : ' 모두 냈습니다.');
    if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); return; }
    try { navigator.clipboard.writeText(txt).then(function () { if (toast) toast('글을 복사했습니다. 메신저에 붙여 넣으시길 바랍니다'); }); } catch (e) { if (toast) toast(txt); }
  }
  /* 계정 저장 사본에서 빼기(시행일 전) */
  function strip(ev, ok) { if (ok) return ev; return (ev || []).map(function (e) { if (!e || !e.split) return e; var c = {}; Object.keys(e).forEach(function (k) { if (k !== 'split') c[k] = e[k]; }); return c; }); }

  try {
    if (!document.getElementById('ds-sp-css')) {
      var st = document.createElement('style'); st.id = 'ds-sp-css';
      st.textContent = '.ds-sp-on{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:16px;border:1px solid var(--u-hair,rgba(31,27,22,.10));background:var(--u-surf,#FBF8F2);cursor:pointer}.ds-sp-on input{flex:none;width:22px;height:22px;margin:0;accent-color:var(--u-acc,#5E7A4C)}.ds-sp-on span{display:flex;flex-direction:column;gap:2px}.ds-sp-on b{font-size:15px}.ds-sp-on small{font-size:12.5px;color:var(--u-mid,#685F56)}'
        + '#spRows{display:flex;flex-direction:column;gap:8px;margin-top:10px}.ds-sp-r{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.1fr) auto 28px;gap:6px;align-items:center}.ds-sp-r input{min-width:0;width:100%}.ds-sp-w{display:flex;align-items:center;gap:4px;min-width:0}.ds-sp-w small{flex:none;color:var(--u-mid,#685F56)}.ds-sp-a{text-align:right}'
        + '.ds-sp-p{display:flex;align-items:center;gap:4px;font-size:13px;white-space:nowrap}.ds-sp-p input{width:20px;height:20px;margin:0;accent-color:var(--u-acc,#5E7A4C)}.ds-sp-x{all:unset;box-sizing:border-box;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:var(--u-mid,#685F56);cursor:pointer;font-size:18px}'
        + '.ds-sp-btns{display:flex;gap:8px;margin:10px 0 6px}.ds-sp-btns button{all:unset;box-sizing:border-box;min-height:38px;padding:0 14px;border-radius:999px;border:1px solid var(--u-hair2,rgba(31,27,22,.18));font-size:13.5px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center}'
        + '.ds-spc{gap:10px}.ds-spc-v{font-size:30px;letter-spacing:-.03em;line-height:1.1}.ds-spc-bar{height:12px;border-radius:6px;background:var(--u-hair,rgba(31,27,22,.10));overflow:hidden}.ds-spc-bar i{display:block;height:100%;background:var(--u-acc,#5E7A4C);border-radius:6px}.ds-spc-lg{display:flex;justify-content:space-between;font-size:12.5px;color:var(--u-mid,#685F56)}'
        + '.ds-spc-p{display:flex;align-items:center;gap:10px;padding:4px 0}.ds-spc-av{flex:none;width:34px;height:34px;border-radius:50%;background:var(--u-soft,rgba(94,122,76,.14));display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px}.ds-spc-n{flex:1;min-width:0;display:flex;flex-direction:column}.ds-spc-n b{font-size:14.5px}.ds-spc-n small{font-size:12px;color:var(--u-mid,#685F56)}.ds-spc-a{flex:none;font-size:14.5px}'
        + '.ds-spc-t{flex:none;font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:999px;background:var(--u-soft2,rgba(168,67,47,.12));color:var(--u-err,#A8432F)}.ds-spc-t.ok{background:var(--u-soft,rgba(94,122,76,.14));color:var(--u-acc,#4E6840)}'
        + '.ds-spc-3{border-top:1px solid var(--u-hair,rgba(31,27,22,.10));padding-top:10px}.ds-spc-3h{font-size:12.5px;color:var(--u-mid,#685F56)}.ds-spc-3b{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:end;margin-top:8px}.ds-spc-3b div{display:flex;flex-direction:column;align-items:stretch;gap:2px;text-align:center}.ds-spc-3b i{display:block;border-radius:6px;background:var(--u-acc,#5E7A4C)}.ds-spc-3b small{font-size:11px;color:var(--u-mid,#685F56)}';
      (document.head || document.documentElement).appendChild(st);
    }
  } catch (e) {}
  window.DS_SPLIT = { formHTML: formHTML, read: read, click: click, change: change, input: input, line: line, card: card, share: share, strip: strip };
})();
