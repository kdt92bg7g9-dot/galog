/* Pet · 산책 기록에 함께한 반려동물 선택 + 사진 첨부 (활동 메뉴·산책하기·파티 공용)
   - 선택한 반려동물 각각의 산책 기록(내역)에 같은 산책이 남습니다(묶음 번호 grp).
   - 사진은 기기에서 줄여(최대 2장, 장당 약 45KB 이하) 기록에 붙입니다. */
(function () {
  var MAXLEN = 45000, st = { photos: [] };
  function esc2(s) { return (window.esc ? window.esc(s) : String(s)); }
  function pets() { return (window.S && Array.isArray(S.pets) ? S.pets : []).filter(function (p) { return p && p.id && !(S.petOff && S.petOff[p.id]); }); }   /* 끈 프로필은 함께 산책 목록에서도 뺍니다 */

  /* ---- 함께 산책하는 아이들 기억하기 (여러 마리를 키우는 집: 한 번 골라 두면 다음 산책부터 자동으로 같은 아이들이 선택됨) ----
     · 이 기기에만 적어 둡니다(계정별). 산책을 저장하거나 진행 중에 체크를 바꾸면 그 선택을 새로 기억합니다. */
  function memKey() { return 'pet.walkgroup.' + ((window.S && S.accountId) || 'guest'); }
  function remembered() {
    try {
      var a = JSON.parse(localStorage.getItem(memKey()) || 'null'), ps = pets().map(function (p) { return p.id; });
      if (!Array.isArray(a)) return null;
      a = a.filter(function (id) { return ps.indexOf(id) >= 0; });
      return a.length >= 2 ? a : null;   /* 한 마리만 골랐던 기억은 쓰지 않습니다 — 기본은 항상 「지금 내 화면의 아이」(2026-11-13 대표 지시) */
    } catch (e) { return null; }
  }
  function remember(ids) { try { if (pets().length < 2 || !ids) return; if (ids.length >= 2) localStorage.setItem(memKey(), JSON.stringify(ids)); else localStorage.removeItem(memKey()); } catch (e) {} }   /* 두 마리 이상 함께 고른 묶음만 기억합니다. 이 기기·이 계정에만 남고, 연결된 다른 계정의 선택은 따라오지 않습니다 */
  function defaults() { return remembered() || [S.activePetId]; }
  function hint() {
    var r = remembered();
    return '<p class="wm-hint">' + (r && r.length > 1 ? '지난번에 함께 산책한 아이들을 미리 골라 두었습니다. 바꾸면 다음부터 그 선택을 기억합니다.' : '처음에는 지금 내 화면의 아이만 선택됩니다. 여러 아이를 함께 골라 두면 다음 산책부터 그 묶음이 자동으로 선택됩니다(이 기기의 내 계정에만 기억합니다).') + '</p>';
  }

  /* ---- 반려동물 체크박스 ---- */
  function petsHtml(checkedIds, name) {
    var ps = pets(); name = name || 'wm';
    if (ps.length < 2) return '';
    var on = checkedIds && checkedIds.length ? checkedIds : defaults();
    return '<div class="field" style="margin-top:10px"><label>함께 산책한 반려동물 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 체크한 아이 모두의 산책 기록에 남습니다</span></label><div class="wm-checks">' +
      ps.map(function (p) {
        return '<label class="wm-chk"><input type="checkbox" data-wmpet="' + name + '" value="' + esc2(p.id) + '"' + (on.indexOf(p.id) >= 0 ? ' checked' : '') + '><span>' + esc2(p.name || '이름 없음') + '</span></label>';
      }).join('') + '</div>' + (checkedIds && checkedIds.length ? '' : hint()) + '</div>';
  }
  function selected(name) {
    var ps = pets(); if (ps.length < 2) return [S.activePetId];
    var out = []; document.querySelectorAll('input[data-wmpet="' + (name || 'wm') + '"]:checked').forEach(function (i) { out.push(i.value); });
    return out;
  }
  /* 선택한 아이들의 내역에 같은 산책을 남김. 현재 보고 있는 아이는 S.walks, 나머지는 각자의 보관함 */
  function place(w, ids) {
    ids = (ids && ids.length ? ids : [S.activePetId]);
    if (!(w && /^파티 산책/.test(String(w.place || '')))) remember(ids);   /* 파티 산책은 파티에서 따로 고르므로 기억을 바꾸지 않습니다 */
    var ps = pets(), names = ids.map(function (id) { var p = ps.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; });
    var grp = ids.length > 1 ? 'g' + Math.random().toString(36).slice(2, 9) : null;
    ids.forEach(function (id, i) {
      var copy = JSON.parse(JSON.stringify(w));
      if (grp) { copy.grp = grp; copy.alsoPets = names.filter(function (_, j) { return j !== i; }).filter(Boolean); }
      if (id === S.activePetId) { copy.id = w.id; S.walks = S.walks || []; S.walks.push(copy); }
      else { copy.id = uid(); S.store = S.store || {}; var b = S.store[id] = S.store[id] || {}; b.walks = b.walks || []; b.walks.push(copy); }
    });
    w.alsoPets = grp ? names.filter(Boolean) : [];
    return names.filter(Boolean);
  }

  /* ---- 사진 ---- */
  function shrink(file) {
    return new Promise(function (res) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        URL.revokeObjectURL(url);
        var out = null;
        [[480, .72], [420, .62], [360, .55], [300, .5], [240, .45]].some(function (c) {
          var s = Math.min(1, c[0] / Math.max(img.width, img.height)), cv = document.createElement('canvas');
          cv.width = Math.max(1, Math.round(img.width * s)); cv.height = Math.max(1, Math.round(img.height * s));
          var ctx = cv.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height); ctx.drawImage(img, 0, 0, cv.width, cv.height);
          var d = cv.toDataURL('image/jpeg', c[1]); if (d.length <= MAXLEN) { out = d; return true; } return false;
        });
        res(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); res(null); };
      img.src = url;
    });
  }
  function photoHtml(key) {
    return '<div class="field" style="margin-top:10px"><label>사진 <span style="font-weight:400;color:var(--ink-3);font-size:11px">— 선택 · 최대 2장</span></label>' +
      '<div class="wm-ph" id="wmPh_' + key + '"></div>' +
      '<label class="btn btn-line btn-sm" style="margin-top:6px;cursor:pointer">사진 추가<input type="file" accept="image/*" data-wmfile="' + key + '" style="display:none" multiple></label></div>';
  }
  function draw(key) {
    var box = document.getElementById('wmPh_' + key); if (!box) return;
    box.innerHTML = (st[key] || []).map(function (d, i) { return '<span class="wm-th"><img src="' + d + '" alt=""><button type="button" data-wm="rm" data-key="' + key + '" data-i="' + i + '" aria-label="사진 삭제">✕</button></span>'; }).join('');
  }
  function reset(key) { st[key] = []; draw(key); }
  function setPhotos(key, arr) { st[key] = (arr || []).slice(0, 2); draw(key); }
  function photos(key) { return (st[key] || []).slice(); }
  document.addEventListener('change', function (e) {
    var f = e.target.closest && e.target.closest('[data-wmfile]'); if (!f) return;
    var key = f.dataset.wmfile; st[key] = st[key] || [];
    var files = Array.prototype.slice.call(f.files || []); f.value = '';
    (function next() {
      var file = files.shift(); if (!file) { draw(key); return; }
      if (st[key].length >= 2) { toast('사진은 최대 2장까지 붙일 수 있습니다'); draw(key); return; }
      shrink(file).then(function (d) { if (d) st[key].push(d); else toast('사진을 줄이지 못했습니다'); next(); });
    })();
  });
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-wm]'); if (!el) return;
    var a = el.dataset.wm;
    if (a === 'rm') { var k = el.dataset.key; (st[k] || []).splice(Number(el.dataset.i), 1); draw(k); }
    else if (a === 'view') {
      var src = el.getAttribute('data-src') || (el.querySelector('img') || el).src;
      openModal('<div class="m-head"><div><h3>사진</h3></div><button class="icon-btn x" data-act="close-modal">✕</button></div><div class="m-body"><img src="' + src + '" alt="" style="width:100%;border-radius:10px"></div>');
    }
  });
  function thumbs(w) {
    return (w && w.photos || []).map(function (d) { return '<span class="wm-th sm" data-wm="view"><img src="' + d + '" alt="산책 사진"></span>'; }).join('');
  }
  /* 진행 중 산책: 함께 걷는 아이 체크 */
  function liveHtml() {
    var ps = pets(); if (ps.length < 2 || !S.walkActive) return '';
    var on = S.walkActive.petIds && S.walkActive.petIds.length ? S.walkActive.petIds : defaults();
    /* 산책 중 카드에서는 「함께 걷는 아이」 제목 + 고르기만(2026-11-28 대표 「이게 머여?」 — 긴 안내는 산책 시작 창에만) */
    return '<div class="wm-live"><span class="wm-lh">함께 걷는 아이</span><div class="wm-checks">' + ps.map(function (p) {
      return '<label class="wm-chk"><input type="checkbox" data-wmlive value="' + esc2(p.id) + '"' + (on.indexOf(p.id) >= 0 ? ' checked' : '') + '><span>' + esc2(p.name || '이름 없음') + '</span></label>';
    }).join('') + '</div></div>';
  }
  document.addEventListener('change', function (e) {
    if (!(e.target && e.target.hasAttribute && e.target.hasAttribute('data-wmlive')) || !S.walkActive) return;
    var out = []; document.querySelectorAll('input[data-wmlive]:checked').forEach(function (i) { out.push(i.value); });
    if (!out.length) { e.target.checked = true; toast('1마리 이상 골라 주시길 바랍니다'); return; }
    S.walkActive.petIds = out; if (!S.walkActive.party) remember(out);
  });

  window.WalkMulti = { petsHtml: petsHtml, selected: selected, place: place, photoHtml: photoHtml, photos: photos, reset: reset, set: setPhotos, draw: draw, thumbs: thumbs, liveHtml: liveHtml, shrink: shrink, defaults: defaults, remember: remember };
})();
