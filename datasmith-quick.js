/* 「자주 찾는」 단추 줄 — 장부 · 돌봄(반려동물 · 육아) 공통(2026-11-23 대표 「장부 · 돌봄 공통 기능 묶기」).
   이 기기에서 많이 누른 단추가 앞으로(같으면 원래 차례). 누른 횟수는 이 기기에만(서비스마다 저장 칸은 예전 그대로 — 바꾸면 쌓인 순서가 사라짐).
   쓰는 법: DS_QUICK.order('semteo.quick.use', list, function (x) { return x[0]; })  · 단추에 data-qu(또는 지정한 속성) 를 달고 DS_QUICK.bind(저장 칸, 속성, 안쪽 선택자) */
(function () {
  if (window.DS_QUICK) return;
  function get(store) { try { return JSON.parse(localStorage.getItem(store) || '{}') || {}; } catch (e) { return {}; } }
  function bump(store, key) { if (!key) return; try { var Q = get(store); Q[key] = (+Q[key] || 0) + 1; localStorage.setItem(store, JSON.stringify(Q)); } catch (e) {} }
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
  /* 묶음(2026-11-23 대표 「카테고리별로 정리」 — 장부 · 반려동물 · 육아 같이): G = [[묶음 이름, 색, [키, …]], …].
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
  function reg(store, o) { REG[store] = o; }
  function head2(store, cls) {
    var b = '<button type="button" class="qedit" data-qedit="' + store + '" aria-label="자주 찾는 단추 고르기">편집</button>';
    return cls ? '<div class="' + cls + ' qhead"><b>자주 찾는</b>' + b + '</div>' : '<div class="row qhead" style="margin:2px 2px -2px"><b style="font-size:14px">자주 찾는</b>' + b + '</div>';
  }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function editor(store) {
    var R = REG[store]; if (!R) return;
    var G = R.G(), list = R.list(), keyOf = R.keyOf || function (x) { return x[0]; }, lab = R.label || function (x) { return x[2]; };
    var byKey = {}; list.forEach(function (x) { byKey[keyOf(x)] = x; });
    var C = chosen(store, G).map(function (c) { return c.slice(); });
    var old = document.getElementById('dsq-ed'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'dsq-ed'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '자주 찾는 단추 고르기');
    function draw() {
      w.innerHTML = '<div class="dsq-bg" data-qx="1"></div><div class="dsq-card"><div class="dsq-h"><b>자주 찾는 단추 고르기</b><button type="button" class="dsq-x" data-qx="1" aria-label="닫기">✕</button></div>'
        + '<p class="dsq-s">묶음마다 ' + MAX + '개까지 고릅니다. 이 기기에만 저장됩니다.</p>'
        + G.map(function (g, j) {
          var all = g[2].concat(g[3] || []).filter(function (k) { return byKey[k]; });
          if (!all.length) return '';
          return '<div class="dsq-g"><div class="dsq-gh"><i style="background:' + g[1] + '"></i>' + esc(g[0]) + '<span>' + C[j].length + ' / ' + MAX + '</span></div><div class="dsq-c">'
            + all.map(function (k) { var on = C[j].indexOf(k) >= 0; return '<button type="button" class="dsq-o' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-qg="' + j + '" data-qk="' + esc(k) + '">' + (on ? '✓ ' : '') + esc(lab(byKey[k])) + '</button>'; }).join('')
            + '</div></div>';
        }).join('')
        + '<div class="dsq-f"><button type="button" class="dsq-r" data-qreset="1">처음대로</button><button type="button" class="dsq-ok" data-qok="1">저장</button></div></div>';
    }
    w.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('button,[data-qx]') : null; if (!t) return;
      if (t.hasAttribute('data-qx')) { w.remove(); return; }
      if (t.hasAttribute('data-qreset')) { C = G.map(function (g) { return g[2].slice(); }); draw(); return; }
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
  window.DS_QUICK = { order: order, bump: bump, bind: bind, head: head, head2: head2, get: get, groups: groups, picked: picked, reg: reg, gh: gh, editor: editor, MAX: MAX };
})();
