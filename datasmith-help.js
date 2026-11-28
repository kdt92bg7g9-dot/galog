/* 가록 설명 줄이기 · 그림으로 보여 주기 (v3.10.0) — 모든 서비스 공통
   철학(OPERATING_RULES 16): 설명은 친절하되 글이 길면 안 된다. 그래서
   · 긴 안내 문단(100자 넘음)은 첫 문장만 보이고, 「자세히」를 누르면 그 자리(같은 카드·창 안)에서 펼쳐집니다.
   · 「① … ② … ③ …」처럼 순서가 있는 설명은 번호 단계 그림으로 바꿔 보여 줍니다.
   · 「A → B → C」처럼 짧은 흐름은 칩 흐름도로 바꿔 보여 줍니다.
   겉모습 전용 — 문구·데이터·기능은 바꾸지 않아요(원래 글은 그대로 두고 감싸기만 함).
   빼고 싶은 문단은 data-nohelp 를 붙이면 됩니다. */
(function () {
  'use strict';
  if (window.__dsHelp) return; window.__dsHelp = 1;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  if (/^\/(admin-|policies\/|login|dormant|404|version)/.test(P)) return;

  /* 움직이는 그림(datasmith-anim.js): 긴 설명을 펼치거나 ⓘ 를 열 때, 글 내용에 맞는 짧은 그림을 맨 위에 보여 줍니다(대표 지시 2026-11-12).
     글에서 낱말을 찾아 고르며, 맞는 그림이 없으면 글만 보입니다. */
  var ANIM_RULES = [[/함께|공유|초대|연결된|공동/, 'share'], [/보기 코드|열람 코드|초대 코드|이용 코드/, 'lock'], [/알림/, 'bell'], [/PDF|내보내|백업|내려받/, 'pdf'], [/산책|경로|위치|GPS/, 'route'],
    [/요일|일정|캘린더|날짜|매달|매주/, 'calendar'], [/비중|비율/, 'donut'], [/그래프|보고서|통계|추이|분석|손익/, 'chart'], [/한꺼번에|일괄|붙여넣|목록/, 'list'], [/탭|메뉴/, 'tabs'], [/입력|등록|기록|저장|적어|적으면/, 'form']];
  function animFor(text) {
    try {
      if (!window.DS_ANIM) return '';
      var t = String(text || ''), nm = '';
      for (var i = 0; i < ANIM_RULES.length; i++) if (ANIM_RULES[i][0].test(t)) { nm = ANIM_RULES[i][1]; break; }
      if (!nm) return '';
      var m = /^\/(asset|pet|cv|workout|envelope|business)(\/|$)/.exec(P), sv = m && (window.DS_SERVICES || []).filter(function (x) { return x.key === m[1]; })[0];
      return '<span class="dsh-anim">' + window.DS_ANIM(nm, (sv && sv.dark) || '#C3B4F2') + '</span>';
    } catch (e) { return ''; }
  }
  var MIN = 100;          /* 이 글자 수보다 길면 접기 (휴대폰 약 3줄) */
  var SEL = '.sub,.note,.hint,.desc,.card>p,.m-body>p,.panel>p,.sheet p,.modal p,p.tiny,.muted,.panel__note,.pagehead p';
  var SKIP = '.warn,.err,.ds-help-skip,[data-nohelp],.toast,.kpi,.tabs,.ds-tabs,nav,header,footer,.dsh,#ds-tour,#os-onb,#dsi-pop,#ds-te,#ds-rs,.foot,.ds-foot,label,button,a,table,.policy';

  var css = '.dsh-lead{display:inline}.dsh-lead[hidden],.dsh-more[hidden]{display:none!important}'
    + '.dsh-btn{display:inline-flex;align-items:center;gap:4px;margin-left:6px;padding:0 8px;min-height:24px;border:1px solid var(--u-hair2,var(--hair2,rgba(127,127,127,.35)));border-radius:999px;background:none;color:var(--u-acc,var(--gold,inherit));font:inherit;font-size:11.5px;font-weight:600;cursor:pointer;vertical-align:baseline;white-space:nowrap}'
    + '.dsh-btn:focus-visible{outline:2px solid var(--u-acc,var(--gold));outline-offset:2px}'
    + '.dsh-btn i{font-style:normal;display:inline-block;transition:transform .15s}.dsh-btn[aria-expanded=true] i{transform:rotate(180deg)}'
    + '.dsh-more{display:block;margin-top:6px}.dsh-anim{display:block;margin:6px 0 10px}.dsh-anim .dsan{max-width:180px;margin:0}#dsi-pop .dsh-anim .dsan{max-width:100%}'
    + '.dsh-steps{list-style:none;margin:8px 0 2px;padding:0;display:grid;gap:6px}'
    + '.dsh-steps li{display:grid;grid-template-columns:22px 1fr;gap:8px;align-items:start;line-height:1.55}'
    + '.dsh-steps b.n{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:var(--u-acc,var(--gold,#E8B04B));color:var(--u-on,var(--goldink,#111));font-size:11.5px;font-weight:800}'
    + '.dsh-flow{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin:4px 0}'
    + '.dsh-flow span{padding:3px 10px;border-radius:999px;background:color-mix(in srgb,var(--u-acc,var(--gold,#E8B04B)) 14%,transparent);color:var(--u-ink,var(--ink,inherit));font-size:12px;font-weight:600}'
    + '.dsh-flow i{font-style:normal;opacity:.55;font-size:12px}';
  /* 작은 ⓘ 는 모양은 그대로, 누르는 범위만 넓힘(2026-11-15 점검) */
  css += '.dsi::before{content:"";position:absolute;inset:-12px}';
  css += '.dsi{display:inline-flex!important;align-items:center;justify-content:center;flex:none!important;box-sizing:border-box!important;width:16px!important;height:16px!important;min-width:16px!important;min-height:16px!important;max-width:16px!important;max-height:16px!important;aspect-ratio:1;line-height:1!important;margin-left:5px;padding:0!important;border-radius:50%;border:1.2px solid currentColor;background:none;color:var(--u-mid,var(--mid,#8E8D8A));font:italic 700 10px/1 Georgia,"Times New Roman",serif;cursor:pointer;vertical-align:middle;opacity:.75;position:relative;transition:opacity .15s,transform .2s cubic-bezier(.2,1.4,.4,1),color .15s}'
    + '.dsi:hover,.dsi[aria-expanded=true]{opacity:1;color:var(--u-acc,var(--gold,#C3B4F2));transform:scale(1.12)}'
    + '.dsi:focus-visible{outline:2px solid var(--u-acc,var(--gold,#C3B4F2));outline-offset:2px}'
    + '#dsi-pop{position:fixed;z-index:2147482500;box-sizing:border-box;max-width:min(320px,calc(100vw - 24px));padding:12px 14px;border-radius:14px;background:#22222B;color:#F4F3EF;border:1px solid rgba(244,243,239,.16);box-shadow:0 18px 40px -16px rgba(0,0,0,.7);font:400 13px/1.65 "Pretendard Variable",Pretendard,system-ui,sans-serif;word-break:keep-all;animation:dsiIn .18s cubic-bezier(.2,1.2,.3,1)}'
    + '#dsi-pop a{color:#C3B4F2}#dsi-pop b,#dsi-pop strong{color:#fff}'
    + '@keyframes dsiIn{from{opacity:0;transform:translateY(4px) scale(.96)}to{opacity:1;transform:none}}'
    + '.dsh-chips{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0}'
    + '.dsh-chips span{display:inline-flex;align-items:center;min-height:26px;padding:0 10px;border-radius:999px;background:color-mix(in srgb,var(--u-acc,var(--gold,#C3B4F2)) 14%,transparent);color:var(--u-ink,var(--ink,inherit));font-size:12.5px;font-weight:600;white-space:nowrap}'
    + '.dsi{position:relative!important}.dsi::after{content:"";position:absolute;inset:-12px}.dsh-btn{position:relative}.dsh-btn::after{content:"";position:absolute;left:-6px;right:-6px;top:-10px;bottom:-10px}'   /* 2026-11-29 검수: 16px 동그라미 · 「자세히」의 누르는 영역을 넓힘(모양 그대로) */
    + '@media (prefers-reduced-motion:reduce){#dsi-pop{animation:none}.dsi{transition:none}}';
  css += '.dsx-del{display:inline-flex!important;align-items:center;justify-content:center;flex:none!important;width:38px!important;min-width:38px!important;height:38px!important;min-height:38px!important;padding:0!important;border-radius:50%!important;border:0!important;background:rgba(229,115,115,.12)!important;color:#E57373!important;cursor:pointer;transition:background-color .15s,transform .15s}'
    + '.dsx-del:hover{background:rgba(229,115,115,.22)!important}.dsx-del:active{transform:scale(.92)}.dsx-del svg{display:block}'
    + 'html[data-ds-theme=light] .dsx-del{color:#B3261E!important;background:rgba(179,38,30,.08)!important}';
  css += '.panel__title,.pagehead h1{display:flex;align-items:center}';
  var st = document.createElement('style'); st.id = 'ds-help-css'; st.textContent = css; (document.head || document.documentElement).appendChild(st);

  var CIRC = '①②③④⑤⑥⑦⑧⑨⑩';
  function txt(el) { return (el.textContent || '').replace(/\s+/g, ' ').trim(); }

  /* 첫 문장: 「요.」「다.」「요 」 등 문장 끝에서 자름 */
  function firstSentence(t) {
    var m = t.match(/^(.{12,110}?(?:요|다|죠|니다|시길 바랍니다)[.。]?)(?=\s|$)/);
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

  /* ── ⓘ 설명 숨기기(v3.13.2 시안): 제목 바로 아래 설명 글과 이름 뒤 괄호 풀이는 ⓘ 뒤로 감추고, 누르거나 올리면 말풍선으로 보여 줍니다.
        꼭 보여야 하는 글(참고용·자문 아님·되돌릴 수 없음·동의 등 주의 문구)은 감추지 않습니다. ── */
  var KEEP = /참고용|자문|진단|수의사|의사와|법률|세무사|책임|동의|되돌릴 수 없|복구할 수 없|주의|개인정보|삭제돼|삭제해요|삭제됩니다|삭제합니다|유료|결제|환불/;
  var pop = null, popBtn = null;
  function hidePop() { if (pop) { pop.remove(); pop = null; } if (popBtn) { popBtn.setAttribute('aria-expanded', 'false'); popBtn = null; } }
  function showPop(btn) {
    if (popBtn === btn) return; hidePop();
    pop = el('div'); pop.id = 'dsi-pop'; pop.setAttribute('role', 'tooltip'); pop.innerHTML = animFor(String(btn.__tip || '').replace(/<[^>]+>/g, ' ')) + (btn.__tip || '');
    document.body.appendChild(pop); popBtn = btn; btn.setAttribute('aria-expanded', 'true');
    var r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    var left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), vw - w - 12), top = r.bottom + 8;
    if (top + h > vh - 12 && r.top - 8 - h > 12) top = r.top - 8 - h;
    pop.style.left = left + 'px'; pop.style.top = top + 'px';
  }
  function infoBtn(html, label) {
    var b = el('button', 'dsi', 'i'); b.type = 'button'; b.setAttribute('aria-label', (label ? label + ' ' : '') + '설명 보기'); b.setAttribute('aria-expanded', 'false'); b.__tip = html;
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); if (popBtn === b) hidePop(); else showPop(b); });
    b.addEventListener('mouseenter', function () { showPop(b); });
    b.addEventListener('mouseleave', function () { setTimeout(function () { if (popBtn === b && !(pop && pop.matches(':hover'))) hidePop(); }, 180); });
    return b;
  }
  document.addEventListener('click', function (e) { if (pop && !(e.target.closest && e.target.closest('#dsi-pop,.dsi'))) hidePop(); }, true);
  /* 화면 코드가 직접 넣는 ⓘ: <button class="dsi" data-tip="설명(HTML)">i</button> — 누르면 같은 말풍선(2026-11-20) */
  document.addEventListener('click', function (e) { var b = e.target && e.target.closest ? e.target.closest('.dsi[data-tip]') : null; if (!b) return; e.preventDefault(); e.stopPropagation(); b.__tip = b.getAttribute('data-tip'); if (popBtn === b) hidePop(); else showPop(b); }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hidePop(); }, true);
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-glv-go]') : null; if (!b) return;
    var bs = document.querySelectorAll('.tabs button,.ds-tabs button');
    for (var i = 0; i < bs.length; i++) { var lb = (bs[i].getAttribute('aria-label') || bs[i].title || bs[i].textContent || '').trim(); if (lb === '보고서' || lb === '통계') { bs[i].click(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (x) { window.scrollTo(0, 0); } return; } }
  });
  /* Asset 「오늘의 할 일」 버튼: 누르면 목록을 펼치고 접어요(모양만, 기록은 건드리지 않습니다) */
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('main>section.card.card-pad>div.mt-3') : null;
    if (t && /오늘의 할 일/.test(t.textContent || '') && t.parentNode.querySelector('ul.grid.grid-cols-3')) t.parentNode.classList.toggle('dsx-todo');
  });
  window.addEventListener('scroll', function () { hidePop(); }, { passive: true, capture: true });
  /* 제목 바로 뒤 설명 문단 → 제목 옆 ⓘ */
  function toInfo(p, t) {
    var h = p.previousElementSibling; if (!h || !(/^H[1-4]$/.test(h.tagName) || h.matches('.panel__title,.card-title,.sec-title'))) return false;
    if (t.length < 14 || KEEP.test(t) || p.closest('.sheet,.modal,[role=dialog],#ds-intro,#os-onb,.empty')) return false;
    var old = h.querySelector('.dsi'); if (old) old.remove();
    h.appendChild(infoBtn(p.innerHTML, txt(h).replace(/\s*i$/, '')));
    p.hidden = true; p.__dsh = t; return true;
  }
  /* 이름 뒤 괄호 풀이: 「영업이익(손실) (매출 − 원가 − 운영비)」 → 「영업이익(손실) ⓘ」 */
  var LSEL = '.kpi .l,.card h2,.card h3,th,.dh b,.fl-h b';
  function labelInfo(l) {
    if (!l || l.nodeType !== 1 || l.children.length || l.__dsl) return;
    var t = txt(l), m = /^(.*\S)\s+\(([^()]{6,90})\)$/.exec(t); l.__dsl = 1;
    if (!m || !/[\s−\-+×÷=·,]/.test(m[2]) || KEEP.test(m[2])) return;
    l.textContent = m[1]; l.appendChild(infoBtn(esc(m[2]), m[1]));
  }
  /* 「A · B · C」 짧은 나열 → 칩 */
  function chipsOf(t) {
    var segs = t.split(/\s+·\s+/); if (segs.length < 3 || segs.length > 12) return null;
    if (segs.some(function (x) { return !x || x.length > 18 || /[.。]$/.test(x); })) return null;
    return segs;
  }

  /* 「삭제」 글자 버튼 → 휴지통 아이콘(이름은 화면 읽기 프로그램·툴팁에 그대로 남깁니다). 확인 창의 주 버튼은 글자 그대로 둡니다. */
  var TRASH = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
  function delIcon(b) {
    if (b.__dsd || b.children.length || txt(b) !== '삭제') return; b.__dsd = 1;
    if (b.classList.contains('pri') || b.closest('#ds-tour,[role=alertdialog],.confirm,#ds-cbar,#os-bar')) return;
    b.setAttribute('aria-label', '삭제'); b.title = '삭제'; b.classList.add('dsx-del'); b.innerHTML = TRASH;
  }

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
    var ch = !p.children.length && chipsOf(t);
    if (ch) { p.innerHTML = '<span class="dsh-chips" role="list" aria-label="' + esc(t) + '">' + ch.map(function (x) { return '<span role="listitem">' + esc(x) + '</span>'; }).join('') + '</span>'; p.__dsh = txt(p); return; }
    if (!stepsOf(t) && toInfo(p, t)) return;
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
      if (open && !more.__anim) { more.__anim = 1; var ah = animFor(t); if (ah) more.insertAdjacentHTML('afterbegin', ah); }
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
    if (root.matches && root.matches(LSEL)) labelInfo(root);
    /* Asset 「나의 목표」: 점수 기준·안내 글은 화면에서 감추고(datasmith-unify-asset.css) ⓘ 로 보여 줍니다 */
    try {
      var gp = document.querySelector('main>section.card.card-pad:has(ul.grid.grid-cols-3)'), cap = gp && gp.querySelector('.h-cap');
      if (cap && !cap.querySelector('.dsi')) {
        var tip = ''; Array.prototype.forEach.call(gp.children, function (n) { if (n.tagName === 'P' || (n.tagName === 'UL' && !n.classList.contains('grid') && !n.classList.contains('mt-1'))) tip += '<div style="margin:0 0 6px">' + (n.tagName === 'UL' ? Array.prototype.map.call(n.children, function (li) { return esc(txt(li)); }).join('<br>') : esc(txt(n))) + '</div>'; });
        if (tip) cap.appendChild(infoBtn(tip, '나의 목표'));
      }
    } catch (e) {}
    /* 한 줄 요약 속 값(숫자 + 단위)을 색 상자로 강조하고, 누르면 「보고서」로 갑니다. Asset 은 화면 코드가 직접 처리(값마다 상세 목록으로). */
    try {
      if (document.documentElement.getAttribute('data-ds-brand') !== 'asset') {
        var gl = document.querySelectorAll('[data-glance]:not(.dsgv):not([data-glv])');
        for (var g0 = 0; g0 < gl.length; g0++) {
          var ge = gl[g0]; ge.setAttribute('data-glv', '1'); if (ge.children.length) continue;
          var gt = ge.textContent || '', gh = esc(gt).replace(/([+−-]?\d[\d,.]*\s?(?:만\s?원|억\s?원|천\s?원|원|개|건|회|명|마리|끼|kg|km|ml|kcal|분|시간|일째|일|주|개월|%))/g, '<button type="button" class="glv" data-glv-go="1">$1</button>');
          if (gh !== esc(gt)) { ge.setAttribute('aria-label', gt); ge.innerHTML = gh; }
        }
      }
    } catch (e) {}
    if (root.tagName === 'BUTTON') delIcon(root);
    var bb = root.querySelectorAll ? root.querySelectorAll('button') : []; for (var b2 = 0; b2 < bb.length; b2++) delIcon(bb[b2]);
    var ll = root.querySelectorAll ? root.querySelectorAll(LSEL) : []; for (var j = 0; j < ll.length; j++) labelInfo(ll[j]);
  }
  var q = [], tm = 0;
  function flush() { tm = 0; var a = q; q = []; for (var i = 0; i < a.length; i++) if (a[i].isConnected) scan(a[i]); }
  function go() {
    scan(document.body);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var n = ms[i].target; if (n.nodeType !== 1) n = n.parentElement; if (n && !(n.closest && n.closest('.dsh-more,.dsh-btn,.dsi,#dsi-pop'))) q.push(n); }
      if (!tm && q.length) tm = setTimeout(flush, 120);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
