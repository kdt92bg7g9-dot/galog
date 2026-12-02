/* 「자주 찾는」 단추 줄 — 가계부 · 다이어리(반려동물 · 육아) 공통(2026-11-23 대표 「가계부 · 다이어리 공통 기능 묶기」).
   이 기기에서 많이 누른 단추가 앞으로(같으면 원래 차례). 누른 횟수는 이 기기에만(서비스마다 저장 칸은 예전 그대로 — 바꾸면 쌓인 순서가 사라짐).
   쓰는 법: DS_QUICK.order('semteo.quick.use', list, function (x) { return x[0]; })  · 단추에 data-qu(또는 지정한 속성) 를 달고 DS_QUICK.bind(저장 칸, 속성, 안쪽 선택자) */
(function () {
  if (window.DS_QUICK) return;
  function get(store) { try { return JSON.parse(localStorage.getItem(store) || '{}') || {}; } catch (e) { return {}; } }
  function bump(store, key) { if (!key) return; try { var Q = get(store); Q[key] = (+Q[key] || 0) + 1; localStorage.setItem(store, JSON.stringify(Q)); } catch (e) {} try { learn(store, key); } catch (e) {} }
  /* ---------- 편의 장치(2026-11-27 대표 「AI 없이 · 사용자 편의를 촘촘하게」) — 모두 이 기기에만, 서버로 보내지 않음 ----------
     ① 시간대 기억: 누른 단추를 시간대(새벽 · 아침 · 낮 · 저녁 · 밤)별로 세어, 「지금 자주」 줄에 이 시간에 자주 누른 단추를 보여 줌(store + '.tb')
     ② 이어서 기록: 기록을 저장한 뒤 이어서 누른 단추를 세어(store + '.nx'), 다음에 같은 기록을 저장하면 이어 할 기록 단추를 아래에 잠깐 보여 줌.
        처음에는 서비스가 정한 기본 짝(NEXT_DEF)을 씀. 누르는 것은 언제나 이용자 — 창을 열기만 하고 저장하지 않음. 「그만 보기」면 그 서비스는 안 보임(store + '.nxoff') */
  var BUCKETS = [[0, 5, '새벽'], [6, 10, '아침'], [11, 16, '낮'], [17, 21, '저녁'], [22, 23, '밤']];
  function bucket(d) { var h = (d || new Date()).getHours(); for (var i = 0; i < BUCKETS.length; i++) if (h >= BUCKETS[i][0] && h <= BUCKETS[i][1]) return BUCKETS[i][2]; return '낮'; }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v && typeof v === 'object' ? v : d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var NEXT_DEF = {
    'care.quick.use': { 'data-act="quick-add"': ['data-iact="w-quick"', 'data-act="h-poop-add"'], 'data-act="walk-start"': ['data-act="h-poop-add"', 'data-iact="w-quick"'], 'data-act="h-poop-add"': ['data-act="h-pee-add"'], 'data-act="h-pee-add"': ['data-act="h-poop-add"'], 'data-iact="w-quick"': ['data-act="quick-add"'], 'data-act="route" data-v="groom"': ['data-act="add-weight"'] },
    'baby.quick.use': { feed: ['diaper'], diaper: ['feed'], sleep: ['diaper', 'feed'], solid: ['diaper'], pump: ['feed'], temp: ['med'] }
  };
  function regOf(store) { if (REG[store]) return { R: REG[store], st: store }; for (var k in REG) if (k.indexOf(store + '.') === 0) return { R: REG[k], st: k }; return null; }
  function bkOf(R, x) { return R.bk ? R.bk(x) : (R.keyOf ? R.keyOf(x) : x[0]); }
  function itemOf(R, key) { var keyOf = R.keyOf || function (x) { return x[0]; }, L = R.list() || []; for (var i = 0; i < L.length; i++) if (keyOf(L[i]) === key || bkOf(R, L[i]) === key || L[i][0] === key) return L[i]; return null; }
  function canon(store, key) { var o = regOf(store); if (!o) return key; var x = itemOf(o.R, key); return x ? (o.R.keyOf || function (y) { return y[0]; })(x) : key; }
  var SAVED = null;   /* 방금 저장한 기록 { store, key, t } */
  function learn(store, key) {
    var now = Date.now(), ck = canon(store, key);
    var T = jget(store + '.tb', {}), b = bucket(); T[b] = T[b] || {}; T[b][ck] = (+T[b][ck] || 0) + 1; jset(store + '.tb', T);
    if (SAVED && SAVED.store === store && now - SAVED.t < 3600000 && SAVED.key !== ck) { var N = jget(store + '.nx', {}); N[SAVED.key] = N[SAVED.key] || {}; N[SAVED.key][ck] = (+N[SAVED.key][ck] || 0) + 1; jset(store + '.nx', N); SAVED = null; }
    jset('ds.quick.last', { store: store, key: ck, t: now });
  }
  function labelOf(R, x) { return R.label ? R.label(x) : String(x[2] || '').replace(/<[^>]*>/g, ''); }
  function btnOf(st, R, x, cls) { return '<button type="button" class="' + cls + '" data-nxq="' + esc(st) + '|' + esc(bkOf(R, x)) + '" ' + attrsOf(R, x) + '>' + esc(labelOf(R, x)) + '</button>'; }
  /* 「지금 자주」 줄: 이 시간대에 3번 넘게 누른 단추 가운데 대표 4개에 없는 것 두 개까지 */
  function now(store, shownKeys) {
    var o = regOf(store); if (!o) return ''; var R = o.R, keyOf = R.keyOf || function (x) { return x[0]; };
    var T = jget(store.replace(/\.preg$/, '') + '.tb', {})[bucket()] || {}, out = [];
    Object.keys(T).filter(function (k) { return (+T[k] || 0) >= 3 && (shownKeys || []).indexOf(k) < 0; }).sort(function (a, b) { return T[b] - T[a]; }).forEach(function (k) { var x = itemOf(R, k); if (x && out.length < 2 && !out.some(function (y) { return keyOf(y) === keyOf(x); }) && (shownKeys || []).indexOf(keyOf(x)) < 0) out.push(x); });
    if (!out.length) return '';
    return '<div class="gq-now" data-ds-new="2026-11-27"><span>' + bucket() + '에 자주</span>' + out.map(function (x) { return btnOf(store.replace(/\.preg$/, ''), R, x, 'gq-nb'); }).join('') + '</div>';
  }
  function nextFor(store, key) {
    var o = regOf(store); if (!o) return []; var R = o.R, keyOf = R.keyOf || function (x) { return x[0]; };
    var N = (jget(store + '.nx', {})[key]) || {}, learned = Object.keys(N).filter(function (k) { return N[k] >= 2; }).sort(function (a, b) { return N[b] - N[a]; });
    var cand = learned.concat(((NEXT_DEF[store] || {})[key]) || []), out = [];
    cand.forEach(function (k) { if (out.length >= 2 || k === key) return; var x = itemOf(R, k); if (x && !out.some(function (y) { return keyOf(y) === keyOf(x); })) out.push(x); });
    return out;
  }
  function busy() { return !!document.querySelector('#sheetWrap:not([hidden]), #modal.on, #sheet.on, #dsq-all, #dsq-ed, .walk-live.on'); }
  function showNext(store, key, tries) {
    if (jget(store + '.nxoff', null)) return;
    if (busy()) { if ((tries || 0) < 40) setTimeout(function () { showNext(store, key, (tries || 0) + 1); }, 500); return; }
    var o = regOf(store); if (!o) return; var L = nextFor(store, key); if (!L.length) return;
    var old = document.getElementById('gq-next'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'gq-next'; w.setAttribute('role', 'status');
    w.innerHTML = '<span class="gq-nt">이어서 기록</span>' + L.map(function (x) { return btnOf(store, o.R, x, 'gq-nb'); }).join('') + '<button type="button" class="gq-nx" data-nxoff="' + esc(store) + '">그만 보기</button><button type="button" class="gq-nc" aria-label="닫기">✕</button>';
    document.body.appendChild(w);
    clearTimeout(showNext._t); showNext._t = setTimeout(function () { var n = document.getElementById('gq-next'); if (n) n.remove(); }, 15000);
  }
  /* 저장 알림(#toast)을 보고 「방금 저장함」을 알아챔 — 서비스 코드를 고치지 않고 가계부 · 반려동물 · 육아 모두 */
  var SAVE_RX = /(기록|저장|등록|추가)했습니다/, NOT_RX = /못했|삭제|해제|취소|복사/;
  function onToast(txt) {
    if (!SAVE_RX.test(txt) || NOT_RX.test(txt)) return;
    var L = jget('ds.quick.last', null); if (!L || !L.store || Date.now() - (+L.t || 0) > 3 * 3600000 || L.used || !regOf(L.store)) return;
    L.used = 1; jset('ds.quick.last', L);
    SAVED = { store: L.store, key: L.key, t: Date.now() };
    setTimeout(function () { showNext(L.store, L.key); }, 400);
  }
  function watchToast() {
    var t = document.getElementById('toast'); if (!t || t._dsq) return !!t; t._dsq = 1;
    try { new MutationObserver(function () { if (/\bon\b/.test(t.className) || t.textContent) onToast(t.textContent || ''); }).observe(t, { childList: true, characterData: true, subtree: true }); } catch (e) {}
    return true;
  }
  (function wt(n) { if (!watchToast() && n < 40) setTimeout(function () { wt(n + 1); }, 500); })(0);
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest; if (!t) return;
    var nb = e.target.closest('[data-nxq]');
    if (nb) { var p = nb.getAttribute('data-nxq').split('|'), st = p.shift(); bump(st, p.join('|')); var n0 = document.getElementById('gq-next'); if (n0 && n0.contains(nb)) setTimeout(function () { n0.remove(); }, 0); return; }
    var off = e.target.closest('[data-nxoff]'); if (off) { jset(off.getAttribute('data-nxoff') + '.nxoff', { t: Date.now() }); var n1 = document.getElementById('gq-next'); if (n1) n1.remove(); return; }
    if (e.target.closest('.gq-nc')) { var n2 = document.getElementById('gq-next'); if (n2) n2.remove(); }
  }, true);
  (function css() {
    var st = document.createElement('style'); st.id = 'gq-css';
    st.textContent = '.gq-now{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:8px 2px 0;font-size:13px;color:var(--u-mid,inherit)}.gq-now>span{font-weight:700;margin-right:2px}'
      + '.gq-nb{flex:0 0 auto;white-space:nowrap;min-height:36px;padding:0 14px;border-radius:999px;border:1.5px solid var(--u-hair2,var(--u-hair,rgba(0,0,0,.12)));background:var(--u-surf,transparent);color:var(--u-ink,inherit);font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}'
      + '#gq-next{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 150px);z-index:60;display:flex;flex-wrap:nowrap;overflow-x:auto;align-items:center;gap:6px;width:max-content;max-width:calc(100vw - 24px);white-space:nowrap;box-sizing:border-box;padding:10px 12px;border-radius:18px;background:var(--u-surf,#fff);color:var(--u-ink,inherit);border:1px solid var(--u-hair,rgba(0,0,0,.1));box-shadow:0 8px 28px rgba(0,0,0,.14);font-size:13px}'
      + '#gq-next .gq-nt{font-weight:800;margin-right:2px}#gq-next .gq-nx{border:0;background:none;color:var(--u-mid,inherit);font:inherit;font-size:12.5px;cursor:pointer;min-height:36px;padding:0 6px}#gq-next .gq-nc{border:0;background:none;color:var(--u-mid,inherit);font-size:15px;min-width:36px;min-height:36px;cursor:pointer}'
      + '@media (prefers-reduced-motion:no-preference){#gq-next{animation:gqUp .25s ease-out}@keyframes gqUp{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}}';
    (document.head || document.documentElement).appendChild(st);
  })();
  function order(store, list, keyOf) {
    var U = get(store); keyOf = keyOf || function (x) { return x[0]; };
    return (list || []).map(function (x, i) { return [x, i]; }).sort(function (a, b) { return ((+U[keyOf(b[0])] || 0) - (+U[keyOf(a[0])] || 0)) || (a[1] - b[1]); }).map(function (x) { return x[0]; });
  }
  var bound = {};
  function bind(store, attr, within) {
    var k = store + '|' + attr + '|' + (within || ''); if (bound[k]) return; bound[k] = 1;
    document.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('[' + attr + ']'); if (!b || (within && !b.closest(within))) return; bump(store, b.getAttribute(attr)); }, true);
  }
  /* 머리글 한 줄(같은 말 — 모양은 서비스마다 class 로) */
  function head(cls) { return cls ? '<div class="' + cls + '"><b>자주 찾는</b></div>' : '<div class="row" style="margin:2px 2px -2px"><b style="font-size:14px">자주 찾는</b></div>'; }
  /* 묶음(2026-11-23 대표 「카테고리별로 정리」 — 가계부 · 반려동물 · 육아 같이): G = [[묶음 이름, 색, [키, …]], …].
     묶음 차례와 묶음 안 단추는 고정 자리, 묶음 안에서만 자주 누른 순(list 는 order 를 거친 차례). 어느 묶음에도 없는 단추는 마지막 묶음에 붙임. 빈 묶음은 건너뜀. */
  function groups(list, G, keyOf) {
    keyOf = keyOf || function (x) { return x[0]; };
    var out = G.map(function (g) { return { name: g[0], color: g[1], items: [] }; });
    (list || []).forEach(function (x) { var k = keyOf(x), i = -1; G.forEach(function (g, j) { if (i < 0 && g[2].indexOf(k) >= 0) i = j; }); (out[i < 0 ? out.length - 1 : i]).items.push(x); });
    return out.filter(function (g) { return g.items.length; });
  }
  function gh(name, color, style) { return '<div class="qgh"' + (style ? ' style="' + style + '"' : '') + '><i style="background:' + color + '"></i>' + name + '</div>'; }
  /* 고르기(2026-11-23 대표 「저걸 기본값으로 · 묶음마다 4개까지 · 있는 기능을 묶음별로 고르게」):
     G 의 4번째 칸은 고를 수 있는 다른 기능 키. 고른 것은 이 기기에만(store + '.pick'). 묶음마다 최대 MAX 개, 0개면 그 묶음을 감춤. 고른 적 없으면 기본값(G 의 3번째 칸). */
  var MAX = 3, REG = {};   /* 2026-11-23 대표 정정 「한 줄당 3개」: 묶음마다 3개(한 줄) */
  function pickGet(store) { try { return JSON.parse(localStorage.getItem(store + '.pick') || 'null'); } catch (e) { return null; } }
  function pickSet(store, v) { try { if (v) localStorage.setItem(store + '.pick', JSON.stringify(v)); else localStorage.removeItem(store + '.pick'); } catch (e) {} }
  function chosen(store, G) {
    var P = pickGet(store);
    return G.map(function (g) { var all = g[2].concat(g[3] || []); var c = P && P[g[0]]; return (c ? c.filter(function (k) { return all.indexOf(k) >= 0; }) : g[2]).slice(0, MAX); });
  }
  /* 묶음 + 고른 것만: groups 와 같지만 각 묶음에서 고른 키만 남김 */
  function picked(store, list, G, keyOf) {
    keyOf = keyOf || function (x) { return x[0]; };
    var C = chosen(store, G), out = G.map(function (g) { return { name: g[0], color: g[1], items: [] }; });
    (list || []).forEach(function (x) { var k = keyOf(x); C.forEach(function (c, j) { if (c.indexOf(k) >= 0 && !out[j].items.some(function (y) { return keyOf(y) === k; })) out[j].items.push(x); }); });
    return out.filter(function (g) { return g.items.length; });
  }
  /* 대표 기능 4개(2026-11-24 대표 「편집 버튼으로 사용자마다 원하는 대표 기능 4가지」 — 리디자인 시안): 묶음 머리 없이 한 줄 4칸.
     고른 것은 이 기기에만(store + '.pick4' — 키 목록). 고른 적 없으면 서비스가 정한 기본 4개(D4). 반환: [{ x: 단추, color: 그 단추 묶음의 색 }] */
  var FOUR = 4;
  function pick4Get(store) { try { var v = JSON.parse(localStorage.getItem(store + '.pick4') || 'null'); return Array.isArray(v) ? v : null; } catch (e) { return null; } }
  function pick4Set(store, v) { try { if (v) localStorage.setItem(store + '.pick4', JSON.stringify(v)); else localStorage.removeItem(store + '.pick4'); } catch (e) {} }
  function four(store, list, G, keyOf, D4) {
    keyOf = keyOf || function (x) { return x[0]; };
    var byKey = {}; (list || []).forEach(function (x) { byKey[keyOf(x)] = x; });
    var colOf = function (k) { var c = ''; G.forEach(function (g) { if (!c && g[2].concat(g[3] || []).indexOf(k) >= 0) c = g[1]; }); return c || (G[0] && G[0][1]) || 'var(--u-acc)'; };
    var P = pick4Get(store), keys = (P || D4 || G.map(function (g) { return g[2][0]; })).filter(function (k) { return byKey[k]; });
    if (!keys.length) keys = (D4 || []).filter(function (k) { return byKey[k]; });
    return keys.slice(0, FOUR).map(function (k) { return { x: byKey[k], color: colOf(k), key: k }; });
  }
  function reg(store, o) { REG[store] = o; }
  /* 전체 기능(2026-11-25 리디자인): 대표 4개 밖의 기능도 늘 찾을 수 있게 「전체 기능 ›」 → 묶음별 목록 창. 단추는 서비스 단추와 같은 속성이라 누르면 같은 동작.
     hidden(): 4개 밖 단추를 감춘 채로 함께 두어, 도움말(?)의 바로가기가 그 단추를 눌러 열 수 있게 함 */
  function attrsOf(R, x) { return R.attrs ? R.attrs(x) : (/=/.test(x[0]) ? x[0] : 'data-q="' + esc(x[0]) + '"'); }
  function moreBtn(store) { return '<button type="button" class="gq-all" data-qall="' + esc(store) + '">기록 더 보기 <span aria-hidden="true">›</span></button>'; }
  function hidden(store, shownKeys) {
    var R = REG[store]; if (!R) return ''; var keyOf = R.keyOf || function (x) { return x[0]; };
    return '<div class="gq-hide" hidden aria-hidden="true">' + R.list().filter(function (x) { return shownKeys.indexOf(keyOf(x)) < 0; }).map(function (x) { return '<button type="button" tabindex="-1" ' + attrsOf(R, x) + '>' + esc(x[2]) + '</button>'; }).join('') + '</div>';
  }
  function all(store) {
    var R = REG[store]; if (!R) return; var G = R.G(), list = R.list(), keyOf = R.keyOf || function (x) { return x[0]; }, byKey = {};
    list.forEach(function (x) { byKey[keyOf(x)] = x; });
    var old = document.getElementById('dsq-all'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'dsq-all'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '기록 더 보기');
    w.innerHTML = '<div class="dsq-bg" data-qx="1"></div><div class="dsq-card"><div class="dsq-h"><b>기록 더 보기</b><button type="button" class="dsq-x" data-qx="1" aria-label="닫기">✕</button></div>'
      + G.map(function (g) { var ks = g[2].concat(g[3] || []).filter(function (k) { return byKey[k]; }); if (!ks.length) return '';
        return '<div class="dsq-g"><div class="dsq-gh"><i style="background:' + g[1] + '"></i>' + esc(g[0]) + '</div><div class="dsq-c">' + ks.map(function (k) { return '<button type="button" class="dsq-o" data-qgo="1" ' + attrsOf(R, byKey[k]) + '>' + esc(byKey[k][2]) + '</button>'; }).join('') + '</div></div>'; }).join('')
      + '<div class="dsq-f"><button type="button" class="dsq-r" data-qedit="' + esc(store) + '" data-qx="1">자주 찾는 기능 편집</button><button type="button" class="dsq-ok" data-qx="1">닫기</button></div></div>';
    w.addEventListener('click', function (e) { var t = e.target.closest ? e.target.closest('button,[data-qx]') : null; if (!t) return; if (t.hasAttribute('data-qgo') || t.hasAttribute('data-qx')) setTimeout(function () { w.remove(); }, 0); });
    document.body.appendChild(w);
  }
  document.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('[data-qall]'); if (!b) return; e.preventDefault(); all(b.getAttribute('data-qall')); }, true);
  function head2(store, cls) {
    var b = '<button type="button" class="qedit" data-qedit="' + store + '" aria-label="자주 찾는 기능 선택">편집</button>';
    return cls ? '<div class="' + cls + ' qhead"><b>자주 찾는</b>' + b + '</div>' : '<div class="row qhead" style="margin:2px 2px -2px"><b style="font-size:14px">자주 찾는</b>' + b + '</div>';
  }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function editor(store) {
    var R = REG[store]; if (!R) return;
    var G = R.G(), list = R.list(), keyOf = R.keyOf || function (x) { return x[0]; }, lab = R.label || function (x) { return x[2]; };
    var byKey = {}; list.forEach(function (x) { byKey[keyOf(x)] = x; });
    var F4 = !!R.four, P4 = F4 ? four(store, list, G, keyOf, R.D4).map(function (o) { return o.key; }) : null;
    var C = chosen(store, G).map(function (c) { return c.slice(); });
    var old = document.getElementById('dsq-ed'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'dsq-ed'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '자주 찾는 단추 고르기');
    function draw() {
      w.innerHTML = '<div class="dsq-bg" data-qx="1"></div><div class="dsq-card"><div class="dsq-h"><b>' + (F4 ? '자주 찾는 기능 선택' : '자주 찾는 단추 고르기') + '</b><button type="button" class="dsq-x" data-qx="1" aria-label="닫기">✕</button></div>'
        + (F4 ? '<p class="dsq-s">자주 찾는 기능을 ' + FOUR + '개까지 선택합니다(' + P4.length + ' / ' + FOUR + '). 선택한 차례대로 보이며, 이 기기에만 저장됩니다.</p>'
          + G.map(function (g) {
            var all = g[2].concat(g[3] || []).filter(function (k) { return byKey[k]; });
            if (!all.length) return '';
            return '<div class="dsq-g"><div class="dsq-gh"><i style="background:' + g[1] + '"></i>' + esc(g[0]) + '</div><div class="dsq-c">'
              + all.map(function (k) { var i = P4.indexOf(k), on = i >= 0; return '<button type="button" class="dsq-o' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-q4="' + esc(k) + '">' + (on ? '<i class="dsq-n" aria-label="' + (i + 1) + '번째">' + (i + 1) + '</i>' : '') + esc(lab(byKey[k])) + '</button>'; }).join('')
              + '</div></div>';
          }).join('')
          + '<div class="dsq-f"><button type="button" class="dsq-r" data-qreset="1">처음대로</button><button type="button" class="dsq-ok" data-qok="1">저장</button></div></div>' : '')
        + (F4 ? '' : '<p class="dsq-s">묶음마다 ' + MAX + '개까지 고릅니다. 이 기기에만 저장됩니다.</p>'
        + G.map(function (g, j) {
          var all = g[2].concat(g[3] || []).filter(function (k) { return byKey[k]; });
          if (!all.length) return '';
          return '<div class="dsq-g"><div class="dsq-gh"><i style="background:' + g[1] + '"></i>' + esc(g[0]) + '<span>' + C[j].length + ' / ' + MAX + '</span></div><div class="dsq-c">'
            + all.map(function (k) { var on = C[j].indexOf(k) >= 0; return '<button type="button" class="dsq-o' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-qg="' + j + '" data-qk="' + esc(k) + '">' + (on ? '✓ ' : '') + esc(lab(byKey[k])) + '</button>'; }).join('')
            + '</div></div>';
        }).join('')
        + '<div class="dsq-f"><button type="button" class="dsq-r" data-qreset="1">처음대로</button><button type="button" class="dsq-ok" data-qok="1">저장</button></div></div>');
    }
    w.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('button,[data-qx]') : null; if (!t) return;
      if (t.hasAttribute('data-qx')) { w.remove(); return; }
      if (t.hasAttribute('data-qreset')) { if (F4) { pick4Set(store, null); P4 = four(store, list, G, keyOf, R.D4).map(function (o) { return o.key; }); } else C = G.map(function (g) { return g[2].slice(); }); draw(); return; }
      if (F4 && t.hasAttribute('data-qok')) { pick4Set(store, P4.slice()); w.remove(); try { R.redraw && R.redraw(); } catch (x) {} return; }
      if (t.hasAttribute('data-q4')) {
        var k4 = t.getAttribute('data-q4'), i4 = P4.indexOf(k4);
        if (i4 >= 0) P4.splice(i4, 1); else if (P4.length >= FOUR) { t.classList.add('dsq-full'); setTimeout(function () { t.classList.remove('dsq-full'); }, 500); var s4 = w.querySelector('.dsq-s'); if (s4) s4.textContent = FOUR + '개까지 선택할 수 있습니다. 하나를 해제한 뒤 선택하시길 바랍니다.'; return; } else P4.push(k4);
        draw(); return;
      }
      if (t.hasAttribute('data-qok')) { var v = {}; G.forEach(function (g, j) { v[g[0]] = C[j]; }); pickSet(store, v); w.remove(); try { R.redraw && R.redraw(); } catch (x) {} return; }
      if (t.hasAttribute('data-qk')) {
        var j = +t.getAttribute('data-qg'), k = t.getAttribute('data-qk'), i = C[j].indexOf(k);
        if (i >= 0) C[j].splice(i, 1); else if (C[j].length >= MAX) { t.classList.add('dsq-full'); setTimeout(function () { t.classList.remove('dsq-full'); }, 500); var s = w.querySelector('.dsq-s'); if (s) s.textContent = '한 묶음에는 ' + MAX + '개까지 고를 수 있습니다. 하나를 빼고 고르시길 바랍니다.'; return; } else C[j].push(k);
        draw();
      }
    });
    draw(); document.body.appendChild(w);
  }
  document.addEventListener('click', function (e) { var b = e.target && e.target.closest && e.target.closest('[data-qedit]'); if (!b) return; e.preventDefault(); e.stopPropagation(); editor(b.getAttribute('data-qedit')); }, true);
  /* 새 틀(galog-shell.js, 2026-11-28 최종 반영): 대상 화면 큰 단추 4 · 가운데 + 창 · 「오늘」 숫자 칸이 서비스 단추를 그대로 쓰게 — 읽기만 */
  function list4(store) { var o = regOf(store); if (!o || !o.R.list) return []; var R = o.R, G = R.G ? R.G() : [];
    return four(o.st, R.list(), G, R.keyOf, R.D4).map(function (f) { return { key: f.key, color: f.color, label: labelOf(R, f.x), attrs: attrsOf(R, f.x) }; }); }
  function attrsFor(store, key) { var o = regOf(store); if (!o) return ''; var x = itemOf(o.R, key); return x ? attrsOf(o.R, x) : ''; }
  function count(store) { var o = regOf(store); return o && o.R.list ? (o.R.list() || []).length : 0; }
  function items(store) { var o = regOf(store); if (!o || !o.R.list) return []; var R = o.R, keyOf = R.keyOf || function (x) { return x[0]; }; return (R.list() || []).map(function (x) { return { key: keyOf(x), label: labelOf(R, x) }; }).filter(function (x) { return x.key && x.label; }); }
  window.DS_QUICK = { items: items, list4: list4, attrsFor: attrsFor, count: count, now: now, nextFor: nextFor, bucket: bucket, moreBtn: moreBtn, hidden: hidden, all: all, four: four, FOUR: FOUR, order: order, bump: bump, bind: bind, head: head, head2: head2, get: get, groups: groups, picked: picked, reg: reg, gh: gh, editor: editor, MAX: MAX };
})();
