/* DATASMITH 설명 줄이기 · 그림으로 보여 주기 (v3.10.0) — 모든 서비스 공통
   철학(OPERATING_RULES 16): 설명은 친절하되 글이 길면 안 된다. 그래서
   · 긴 안내 문단(100자 넘음)은 첫 문장만 보이고, 「자세히」를 누르면 그 자리(같은 카드·창 안)에서 펼쳐져요.
   · 「① … ② … ③ …」처럼 순서가 있는 설명은 번호 단계 그림으로 바꿔 보여 줘요.
   · 「A → B → C」처럼 짧은 흐름은 칩 흐름도로 바꿔 보여 줘요.
   겉모습 전용 — 문구·데이터·기능은 바꾸지 않아요(원래 글은 그대로 두고 감싸기만 함).
   빼고 싶은 문단은 data-nohelp 를 붙이면 돼요. */
(function () {
  'use strict';
  if (window.__dsHelp) return; window.__dsHelp = 1;
  var P = location.pathname;
  if (/^\/(admin-|policies\/|login|dormant|404|version)/.test(P)) return;

  var MIN = 100;          /* 이 글자 수보다 길면 접기 (휴대폰 약 3줄) */
  var SEL = '.sub,.note,.hint,.desc,.card>p,.m-body>p,.panel>p,.sheet p,.modal p,p.tiny,.muted';
  var SKIP = '.warn,.err,.ds-help-skip,[data-nohelp],.toast,.kpi,.tabs,.ds-tabs,nav,header,footer,.dsh,#ds-te,#ds-rs,.foot,.ds-foot,label,button,a,table,.policy';

  var css = '.dsh-lead{display:inline}.dsh-lead[hidden],.dsh-more[hidden]{display:none!important}'
    + '.dsh-btn{display:inline-flex;align-items:center;gap:4px;margin-left:6px;padding:0 8px;min-height:24px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));border-radius:999px;background:none;color:var(--u-acc,var(--gold,inherit));font:inherit;font-size:11.5px;font-weight:600;cursor:pointer;vertical-align:baseline;white-space:nowrap}'
    + '.dsh-btn:focus-visible{outline:2px solid var(--u-acc,var(--gold));outline-offset:2px}'
    + '.dsh-btn i{font-style:normal;display:inline-block;transition:transform .15s}.dsh-btn[aria-expanded=true] i{transform:rotate(180deg)}'
    + '.dsh-more{display:block;margin-top:6px}'
    + '.dsh-steps{list-style:none;margin:8px 0 2px;padding:0;display:grid;gap:6px}'
    + '.dsh-steps li{display:grid;grid-template-columns:22px 1fr;gap:8px;align-items:start;line-height:1.55}'
    + '.dsh-steps b.n{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--u-acc,var(--gold,#E8B04B));color:var(--u-on,var(--goldink,#111));font-size:11.5px;font-weight:800}'
    + '.dsh-flow{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin:4px 0}'
    + '.dsh-flow span{padding:3px 10px;border-radius:999px;background:color-mix(in srgb,var(--u-acc,var(--gold,#E8B04B)) 14%,transparent);color:var(--u-ink,var(--ink,inherit));font-size:12px;font-weight:600}'
    + '.dsh-flow i{font-style:normal;opacity:.55;font-size:12px}';
  var st = document.createElement('style'); st.id = 'ds-help-css'; st.textContent = css; (document.head || document.documentElement).appendChild(st);

  var CIRC = '①②③④⑤⑥⑦⑧⑨⑩';
  function txt(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); }

  /* 첫 문장: 「요.」「다.」「요 」 등 문장 끝에서 자름 */
  function firstSentence(t) {
    var m = t.match(/^(.{12,110}?(?:요|다|죠|니다|세요)[.。]?)(?=\s|$)/);
    if (m && m[1].length < t.length - 12) return m[1];
    if (t.length > 90) { var cut = t.slice(0, 80); var sp = cut.lastIndexOf(' '); return (sp > 40 ? cut.slice(0, sp) : cut) + '…'; }
    return null;
  }

  /* ① ② ③ 단계 → 번호 단계 그림 */
  function stepsOf(t) {
    var idx = [];
    for (var i = 0; i < t.length; i++) if (CIRC.indexOf(t[i]) >= 0) idx.push(i);
    if (idx.length < 2) return null;
    var head = t.slice(0, idx[0]).trim(), parts = [];
    for (var k = 0; k < idx.length; k++) parts.push(t.slice(idx[k] + 1, k + 1 < idx.length ? idx[k + 1] : t.length).trim().replace(/[·,]\s*$/, ''));
    if (parts.some(function (p) { return !p || p.length > 160; })) return null;
    return { head: head, parts: parts };
  }

  /* A → B → C (짧은 흐름) → 칩 흐름도 */
  function flowOf(t) {
    var segs = t.split(/\s*(?:→|->|›)\s*/);
    if (segs.length < 3 || segs.length > 7) return null;
    if (segs.some(function (s) { return !s || s.length > 22; })) return null;
    return segs;
  }

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var seq = 0;
  function apply(p) {
    if (!p || p.nodeType !== 1 || p.closest(SKIP) || p.querySelector('input,select,textarea,button,.dsh-btn')) return;
    var t = txt(p); if (!t) return;
    if (p.__dsh === t) return;               /* 이미 처리한 같은 글 */
    var fl = flowOf(t);
    if (fl && t.length <= 110 && !p.children.length) {
      p.innerHTML = '<span class="dsh-flow" role="img" aria-label="' + esc(t) + '">' + fl.map(function (s, i) { return (i ? '<i aria-hidden="true">→</i>' : '') + '<span>' + esc(s) + '</span>'; }).join('') + '</span>';
      p.__dsh = txt(p); return;
    }
    var stp = !p.querySelector('a,b,strong') && stepsOf(t);
    if (stp) {   /* 순서 설명은 길이와 상관없이 번호 단계 그림으로 바로 보여 줌 */
      var hh = stp.head ? '<span>' + esc(stp.head) + '</span>' : '';
      p.innerHTML = hh + '<ol class="dsh-steps">' + stp.parts.map(function (x, i) { return '<li><b class="n" aria-hidden="true">' + (i + 1) + '</b><span>' + esc(x) + '</span></li>'; }).join('') + '</ol>';
      p.__dsh = txt(p); return;
    }
    if (t.length < MIN) { p.__dsh = t; return; }
    var steps = null, lead = steps && steps.head ? (steps.head.length <= 110 ? steps.head : firstSentence(steps.head)) : firstSentence(t);
    if (!lead) { p.__dsh = t; return; }
    var id = 'dsh' + (++seq);
    var more = el('span', 'dsh-more'); more.id = id; more.hidden = true;
    if (steps) {
      var ol = el('ol', 'dsh-steps');
      steps.parts.forEach(function (s, i) { var li = el('li'); li.innerHTML = '<b class="n" aria-hidden="true">' + (i + 1) + '</b><span>' + esc(s) + '</span>'; ol.appendChild(li); });
      more.appendChild(ol);
      if (steps.head && steps.head !== lead) { var rest = el('span', null); rest.textContent = steps.head.slice(lead.replace(/…$/, '').length).trim(); if (rest.textContent) more.insertBefore(rest, ol); }
      while (p.firstChild) p.removeChild(p.firstChild);
    } else {
      while (p.firstChild) more.appendChild(p.firstChild);   /* 원래 글(링크·굵은 글씨 포함)을 그대로 옮김 */
    }
    var ld = el('span', 'dsh-lead'); ld.textContent = steps ? lead : lead;
    var b = el('button', 'dsh-btn', '자세히 <i aria-hidden="true">⌄</i>'); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', id);
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var open = more.hidden; more.hidden = !open; ld.hidden = open && !steps; b.setAttribute('aria-expanded', String(open));
      b.firstChild.nodeValue = open ? '접기 ' : '자세히 ';
      if (open) p.appendChild(b); else p.insertBefore(b, more);
    });
    p.appendChild(ld); p.appendChild(b); p.appendChild(more);
    p.classList.add('dsh');
    p.__dsh = txt(p);
  }

  function scan(root) {
    if (!root || root.nodeType !== 1) return;
    if (root.matches && root.matches(SEL)) apply(root);
    var list = root.querySelectorAll ? root.querySelectorAll(SEL) : [];
    for (var i = 0; i < list.length; i++) apply(list[i]);
  }
  var q = [], tm = 0;
  function flush() { tm = 0; var a = q; q = []; for (var i = 0; i < a.length; i++) if (a[i].isConnected) scan(a[i]); }
  function go() {
    scan(document.body);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var n = ms[i].target; if (n.nodeType !== 1) n = n.parentElement; if (n && !(n.closest && n.closest('.dsh-more,.dsh-btn'))) q.push(n); }
      if (!tm && q.length) tm = setTimeout(flush, 120);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
