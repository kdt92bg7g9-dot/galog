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
  window.DS_QUICK = { order: order, bump: bump, bind: bind, head: head, get: get, groups: groups, gh: gh };
})();
