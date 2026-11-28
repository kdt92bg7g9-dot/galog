/* 누구를 위한 지출(2026-11-28 대표 결정 「가계부를 돌봄에 자연스럽게 녹이기」)
   · 가계부 지출에 돌봄 대상(반려동물 · 아이 · 어르신 · 우리 집)을 하나 고르게 합니다. 고른 값은 이 기기에만 저장합니다
     (localStorage ds.who.<계정> — 기록 번호 → 대상). 서버 · 함께 쓰기로 보내지 않습니다. 대상 이름 · 사진은 각 화면이 이 기기에 남긴 요약(DS_CROSS · 어르신 요약)만 읽습니다.
   · 가계부가 이번 달 대상별 합계를 이 기기에 남기면(ds.who.sum.<계정>), 반려동물 · 육아 · 어르신 화면이 「이번 달 ○○에게 쓴 돈」 카드로 보입니다.
   · 짐작(메모에 대상 이름이 있으면 그 대상, 분류가 반려동물 · 육아이고 대상이 하나면 그 대상)은 칸을 채우기까지만 하고, 저장은 이용자가 「저장」을 누를 때만.
   · 2026-12-16(개정 처리방침 시행일)부터 모두에게, 그 전에는 시험 계정(DS_EARLY)에만 보입니다.
   · 메뉴 정리: 가계부를 많이 쓰지 않는 회원에게는 서비스 바꾸기 창에서 가계부 줄을 빼고, 「오늘」 카드 · 각 다이어리 화면 카드 · 내 계정 「가계부 전체 보기」로 들어가게 합니다(salimHidden).
     가계부를 이미 쓰는 회원(기록 10건 이상 · 자산 · 고정비 · 사업 공간)은 그대로 보입니다 — 가계부 화면이 이 기기에 ds.salim.used.<계정> 을 남깁니다. */
(function () {
  'use strict';
  if (window.DS_WHO) return;
  var FROM = '2026-12-16', DAY = 864e5;
  var COL = { pet: '#3C5A73', baby: '#8C4A5E', parent: '#5E7A4C', home: '#A8432F' };
  var ICO = { pet: 'paw', baby: 'baby', parent: 'heart', home: 'home' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function kday() { var d = new Date(Date.now() + 9 * 36e5); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function ym() { return kday().slice(0, 7); }
  function uid() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u.id; } } } catch (e) {}
    return '';
  }
  function W(n) { return '₩' + Math.round(+n || 0).toLocaleString('ko-KR'); }
  function open() { return kday() >= FROM || !!(window.DS_EARLY && DS_EARLY.on()); }
  function jget(k, d) { try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

  /* ---------- 돌봄 대상 ---------- */
  function cross() { try { return (window.DS_CROSS && DS_CROSS.all) ? DS_CROSS.all() : JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; } catch (e) { return {}; } }
  function targets() {
    var o = cross(), L = [];
    ['pet', 'baby'].forEach(function (svc) {
      var m = o[svc] || {};
      Object.keys(m).forEach(function (id) { var r = m[id]; if (!r || !r.name || !r.at || Date.now() - r.at > 60 * DAY) return; L.push({ k: svc + ':' + id, svc: svc, id: id, name: String(r.name).slice(0, 20), pic: r.pic || '' }); });
    });
    var ppl = [];
    if (window.DS_SENIOR_OFF !== false) ppl = []; else try { ppl = window.DS_PARENT ? DS_PARENT.list() : ((jget('ds.senior.sum.' + (uid() || 'guest'), {}) || {}).ppl || []); } catch (e) { ppl = []; }
    (Array.isArray(ppl) ? ppl : []).forEach(function (p) { if (p && p.id) L.push({ k: 'parent:' + p.id, svc: 'parent', id: p.id, name: String(p.name || '어르신').slice(0, 20), pic: '' }); });
    L.push({ k: 'home', svc: 'home', id: '', name: '우리 집', pic: '' });
    return L;
  }
  function byKey(k) { return targets().filter(function (t) { return t.k === k; })[0] || null; }
  function nameOf(k) { var t = byKey(k); if (t) return t.name; var o = jget(skey(), {}) || {}; return (o.nm && o.nm[k]) || ''; }

  /* ---------- 저장(이 기기에만) ---------- */
  function mkey() { return 'ds.who.' + (uid() || 'guest'); }
  function skey() { return 'ds.who.sum.' + (uid() || 'guest'); }
  function map() { var o = jget(mkey(), null); return o && o.m && typeof o.m === 'object' ? o.m : {}; }
  function get(id) { return id ? (map()[id] || '') : ''; }
  function set(id, k) {
    if (!id) return; var m = map();
    if (k && /^(home|(pet|baby|parent):[A-Za-z0-9_-]{1,80})$/.test(k)) m[id] = k; else delete m[id];
    var ks = Object.keys(m); if (ks.length > 6000) ks.slice(0, ks.length - 6000).forEach(function (x) { delete m[x]; });
    jset(mkey(), { v: 1, m: m });
  }

  /* ---------- 짐작 ---------- */
  function guess(memo, cat) {
    var T = targets().filter(function (t) { return t.svc !== 'home'; }), s = String(memo || '');
    var hit = T.filter(function (t) { return t.name && t.name.length >= 1 && s.indexOf(t.name) >= 0; }).sort(function (a, b) { return b.name.length - a.name.length; })[0];
    if (hit) return hit.k;
    if (/어머니|아버지|엄마|아빠|부모님|어르신|할머니|할아버지/.test(s)) { var pa = T.filter(function (t) { return t.svc === 'parent'; }); if (pa.length === 1) return pa[0].k; }
    var want = cat === 'pet' ? 'pet' : cat === 'baby' ? 'baby' : '';
    if (want) { var one = T.filter(function (t) { return t.svc === want; }); if (one.length === 1) return one[0].k; }
    return '';
  }

  /* ---------- 기록 창의 고르기 줄 ---------- */
  function av(t, s) {
    s = s || 22;
    if (t.pic) return '<img src="' + esc(t.pic) + '" alt="" width="' + s + '" height="' + s + '" style="width:' + s + 'px;height:' + s + 'px;border-radius:50%;object-fit:cover">';
    return '<i aria-hidden="true" style="width:10px;height:10px;border-radius:50%;background:' + COL[t.svc] + ';flex:none"></i>';
  }
  function chips(sel, edit, need) {
    if (!open()) return '';
    css();
    var T = targets().filter(function (t) { return t.svc !== 'home'; });   /* 2026-11-28 대표: 「우리 집」은 고르기에서 뺌(예전에 고른 기록은 그대로) */
    if (!T.length) return '';
    return '<div class="fld dsw-pick" id="fWhoBox" data-ds-new="2026-11-28"' + (edit ? ' data-edit="1"' : '') + (need ? ' data-need="1"' : '') + '><span class="dsw-l">누구를 위한 지출입니까?' + (need ? '' : ' <small>(선택)</small>') + '</span>'
      + '<div class="dsw-chips" role="group" aria-label="누구를 위한 지출">' + T.map(function (t) {
        var on = t.k === sel;
        return '<button type="button" class="dsw-c' + (on ? ' on' : '') + '" data-whopk="' + esc(t.k) + '" aria-pressed="' + on + '" style="--c:' + COL[t.svc] + '">' + av(t, 20) + '<span>' + esc(t.name) + '</span></button>';
      }).join('') + '</div><input type="hidden" id="fWho" value="' + esc(sel && sel !== 'home' ? sel : '') + '"></div>';
  }
  function pickSet(k, touched) {
    var box = document.getElementById('fWhoBox'), inp = document.getElementById('fWho'); if (!box || !inp) return;
    inp.value = k || '';
    if (touched) box.setAttribute('data-touched', '1');
    if (k) box.classList.remove('dsw-miss');
    Array.prototype.forEach.call(box.querySelectorAll('[data-whopk]'), function (b) { var on = b.getAttribute('data-whopk') === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  }
  /* 메모 · 분류가 바뀌면 짐작을 다시(이용자가 직접 고른 뒤에는 건드리지 않음) */
  function refill() {
    var box = document.getElementById('fWhoBox'); if (!box || box.getAttribute('data-touched') || box.getAttribute('data-edit')) return;
    var m = document.getElementById('fMemo'), c = document.getElementById('fCat');
    pickSet(guess(m ? m.value : '', c ? c.value : ''), false);
  }
  function picked() { var box = document.getElementById('fWhoBox'), inp = document.getElementById('fWho'); return box && inp ? { k: inp.value || '', touched: !!box.getAttribute('data-touched') } : null; }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-whopk]'); if (!b) return;
    e.preventDefault(); var k = b.getAttribute('data-whopk'), inp = document.getElementById('fWho');
    pickSet(inp && inp.value === k ? '' : k, true);
  });
  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'fMemo') refill(); }, true);
  document.addEventListener('change', function (e) { if (e.target && (e.target.id === 'fCat' || e.target.id === 'fMemo')) refill(); }, true);

  /* ---------- 합계 ---------- */
  var NOSP = { bizexp: 1, saving: 1 };   /* 가계부 NOSPEND 와 같게 */
  function sums(book, ym0) {
    var m = map(), by = {}, un = 0; ym0 = ym0 || ym();
    (book || []).forEach(function (r) {
      if (!r || r.kind !== 'expense' || NOSP[r.category] || String(r.date || '').slice(0, 7) !== ym0) return;
      var k = m[r.id], a = +r.amount || 0;
      if (k) by[k] = (by[k] || 0) + a; else if (r.category === 'pet' || r.category === 'baby' || r.category === 'health') un += a;
    });
    return { by: by, un: un, ym: ym0 };
  }
  function rows(book, k, ym0) { var m = map(); ym0 = ym0 || ym(); return (book || []).filter(function (r) { return r && r.kind === 'expense' && String(r.date || '').slice(0, 7) === ym0 && (k === '' ? !m[r.id] && /^(pet|baby|health)$/.test(r.category) : m[r.id] === k); }); }
  function publish(book) {
    var s = sums(book), nm = {}; Object.keys(s.by).forEach(function (k) { var t = byKey(k); if (t) nm[k] = t.name; });
    jset(skey(), { ym: s.ym, at: Date.now(), by: s.by, nm: nm });
    return s;
  }
  function salimUsed(on) { var k = 'ds.salim.used.' + (uid() || 'guest'); try { if (on === true) localStorage.setItem(k, '1'); else if (on === false) localStorage.removeItem(k); return localStorage.getItem(k) === '1'; } catch (e) { return false; } }
  function salimHidden() { return open() && !salimUsed(); }

  /* ---------- 대상별 막대(가계부 · 「오늘」) ---------- */
  function bars(s, attr) {
    css();
    var ks = Object.keys(s.by).sort(function (a, b) { return s.by[b] - s.by[a]; }), tot = ks.reduce(function (t, k) { return t + s.by[k]; }, 0) + (s.un || 0), mx = Math.max.apply(null, [1].concat(ks.map(function (k) { return s.by[k]; })).concat([s.un || 0]));
    if (!tot) return '';
    var L = ks.map(function (k) { var t = byKey(k) || { k: k, svc: k.split(':')[0] || 'home', name: nameOf(k) || '돌봄 대상', pic: '' }; return { t: t, a: s.by[k], k: k }; });
    if (s.un) L.push({ t: { svc: 'home', name: '대상을 고르지 않은 돌봄 지출', pic: '' }, a: s.un, k: '', un: 1 });
    return '<div class="dsw-bars">' + L.map(function (x) {
      return '<button type="button" class="dsw-br" ' + (attr || 'data-whosh') + '="' + esc(x.k) + '" style="--c:' + (x.un ? 'var(--u-mid,#685F56)' : COL[x.t.svc] || COL.home) + '"><span class="dsw-bn">' + av(x.t, 22) + '<b>' + esc(x.t.name) + '</b><span class="dsw-ba">' + W(x.a) + '</span></span>'
        + '<span class="dsw-bt" aria-hidden="true"><i style="width:' + Math.max(4, Math.round(x.a / mx * 100)) + '%"></i></span></button>';
    }).join('') + '</div>';
  }

  /* ---------- 다이어리 화면의 「이번 달 ○○에게 쓴 돈」 카드 ---------- */
  function costCard(k) {
    if (!open() || !k || window.DS_MONEY_OFF) return '';   /* 지출 잠시 감춤(2026-11-28) */
    css();
    var s = jget(skey(), {}) || {}, cur = s.ym === ym(), a = cur && s.by ? +s.by[k] || 0 : 0;
    var t = byKey(k) || { svc: k.split(':')[0], name: (s.nm && s.nm[k]) || '' }, nm = t.name || '';
    var go = '/ledger/?go=who&t=' + encodeURIComponent(k);
    return '<div class="dsw-card" data-ds-new="2026-11-28" data-fold-label="지출" style="--c:' + (COL[t.svc] || COL.home) + '">'
      + '<a class="dsw-cm" href="' + esc(go) + '"><span class="dsw-ic" aria-hidden="true">' + (window.GR && GR.icon ? GR.icon('card', 20) : '₩') + '</span>'
      + '<span class="dsw-tx"><small>' + (nm ? '이번 달 ' + esc(nm) + '에게 쓴 돈' : '이번 달 지출') + '</small><b>' + W(a) + '</b></span><span class="dsw-go" aria-hidden="true">›</span></a>'
      + (a ? '' : '<span class="dsw-e">가계부에 지출을 기록할 때 「' + esc(nm || '대상') + '」을 고르면 여기에 모입니다.</span>')
      + '<a class="dsw-add" href="' + esc(go + '&add=1') + '">＋ 지출 기록</a></div>';
  }

  function css() {
    if (document.getElementById('dsw-css')) return;
    var st = document.createElement('style'); st.id = 'dsw-css';
    st.textContent = '.dsw-pick{display:flex;flex-direction:column;gap:8px}.dsw-l{font-size:14.5px;font-weight:700}.dsw-l small{font-weight:500;color:var(--u-mid,#685F56)}'
      + '.dsw-miss .dsw-l{color:var(--u-err,#B3261E)}.dsw-miss .dsw-c{border-color:var(--u-err,#B3261E)}'
      + '.dsw-chips{display:flex;flex-wrap:wrap;gap:8px}.dsw-c{display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:0 14px 0 10px;border-radius:999px;border:1.5px solid var(--u-hair2,rgba(31,27,22,.18));background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);font:inherit;font-size:14.5px;font-weight:700;cursor:pointer}'
      + '.dsw-c.on{border-color:var(--c);color:var(--c);background:var(--u-soft,#F3E6E1)}@supports (background:color-mix(in srgb,red 10%,white)){.dsw-c.on{background:color-mix(in srgb,var(--c) 14%,var(--u-surf,#FBF8F2))}}.dsw-h{font-size:12.5px;color:var(--u-mid,#685F56)}'
      + '.dsw-bars{display:flex;flex-direction:column;gap:10px}.dsw-br{display:flex;flex-direction:column;gap:6px;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}'
      + '.dsw-bn{display:flex;align-items:center;gap:8px;font-size:14.5px}.dsw-bn b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}.dsw-ba{font-weight:800;font-variant-numeric:tabular-nums}'
      + '.dsw-bt{display:block;height:8px;border-radius:6px;background:var(--u-bg,#F3EEE3);overflow:hidden}.dsw-bt i{display:block;height:100%;border-radius:6px;background:var(--c)}'
      + '.dsw-card{display:flex;flex-direction:column;gap:8px;padding:16px;border-radius:20px;background:var(--u-surf,#FBF8F2);border:1px solid var(--u-hair,rgba(31,27,22,.1));margin:12px 0}'
      + '.dsw-cm{display:flex;align-items:center;gap:12px;color:inherit;text-decoration:none}.dsw-ic{flex:none;width:44px;height:44px;border-radius:14px;background:var(--c);color:#fff;display:grid;place-items:center;font-weight:800}'
      + '.dsw-tx{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}.dsw-tx small{font-size:13.5px;color:var(--u-mid,#685F56);font-weight:600}.dsw-tx b{font-size:22px;font-weight:800;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.dsw-go{color:var(--u-mid,#685F56);font-size:20px}'
      + '.dsw-e{font-size:13px;color:var(--u-mid,#685F56);line-height:1.5}.dsw-add{align-self:flex-start;display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border-radius:12px;border:1px solid var(--u-hair2,rgba(31,27,22,.18));color:var(--c);font-size:14px;font-weight:800;text-decoration:none}';
    document.head.appendChild(st);
  }

  window.DS_WHO = { open: open, targets: targets, byKey: byKey, nameOf: nameOf, get: get, set: set, guess: guess, chips: chips, pickSet: pickSet, refill: refill, picked: picked,
    sums: sums, rows: rows, publish: publish, bars: bars, costCard: costCard, salimUsed: salimUsed, salimHidden: salimHidden, FROM: FROM };
})();
