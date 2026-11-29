  /* ---------- 공간 그림 · 색 (이 기기에만) ---------- */
  var ICONS = {
    home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
    heart: 'M12 21s-7-4.6-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.4-7 10-7 10z',
    bag: 'M4 9h16l-1 11H5zM8 9V6a4 4 0 0 1 8 0v3',
    star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z',
    leaf: 'M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l7-7'
  };
  var ICON_NAME = { home: '집', heart: '하트', bag: '가방', star: '별', leaf: '잎' };
  var SWATCH = ['#6E58B8', '#2B4C7E', '#8A5F10', '#94506A', '#3B4699', '#2E7D5B', '#B4532A', '#0F766E', '#52525B'];
  function hexRgb(h) { h = h.replace('#', ''); return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
  function rgbHex(c) { return '#' + c.map(function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(''); }
  function lum(c) { var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  /* 고른 색이 바탕에서 잘 안 보이면 글자가 읽히도록 밝은 화면에서는 진하게, 어두운 화면에서는 밝게 맞춥니다 */
  function fit(hex, dark) {
    var c = hexRgb(hex), bg = dark ? [26, 26, 30] : [255, 255, 255], to = dark ? [255, 255, 255] : [0, 0, 0];
    for (var i = 0; i < 24 && ratio(c, bg) < 4.5; i++) c = c.map(function (v, k) { return v + (to[k] - v) * 0.12; });
    return rgbHex(c);
  }
  function isDark() { return document.documentElement.getAttribute('data-ds-theme') === 'dark'; }
  function applyColors() {
    var st = document.documentElement.style, dkm = isDark();
    ['me', 'fam', 'store'].forEach(function (k) {
      var base = (S.sp === k && S.spid ? lookOf(k, S.spid) : LOOK[k]).color;
      if (!base) { st.removeProperty('--s-' + k); st.removeProperty('--s-' + k + '-soft'); if (k === 'store') st.removeProperty('--s-store-2'); return; }
      var c = fit(base, dkm), r = hexRgb(c);
      /* 'important' — 가록 기본색(garok-colors.css)이 !important 라 이렇게 써야 고른 공간 색이 실제로 입혀집니다(2026-11-20 대표 「이거 작동하는 거 맞아?」) */
      st.setProperty('--s-' + k, c, 'important');
      st.setProperty('--s-' + k + '-soft', 'rgba(' + r.join(',') + ',' + (dkm ? 0.18 : 0.12) + ')', 'important');
      if (k === 'store') st.setProperty('--s-store-2', 'rgba(' + r.join(',') + ',' + (dkm ? 0.45 : 0.38) + ')', 'important');
    });
  }
  new MutationObserver(applyColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-ds-theme'] });
  /* 공간 그림 · 색은 공간마다 따로(2026-11-20 대표 「탄이네 프사 바꿨는데 리즈도 바뀌어?」 — 예전에는 형태(가족)마다 하나라 가족 공간끼리 같이 바뀜).
     처음 만든 공간의 번호는 me · fam · store 라서 예전에 정한 그림은 그 공간에 그대로 남습니다 */
  function lookOf(k, id) { var key = id || k; if (!LOOK[key]) LOOK[key] = { icon: '', photo: '', color: '' }; return LOOK[key]; }
  function curLook() { return lookOf(S.sp, S.spid); }
  /* 공간 그림 · 색을 계정에 저장(2026-11-20 대표 「모바일에서 바꾼 프로필이 PC 에 연동이 안 된다」): 내 계정 동기화 칸 prefs/ledger-looks 에 {공간: {icon, photo(160px 작은 그림), color}}.
     이 기기에도 함께 남겨 두고, 다른 기기에서 열면 계정 쪽 값을 받아 씁니다 */
  var lookT = 0;
  function saveLook() { lsSet('semteo.look.v1', LOOK); clearTimeout(lookT); lookT = setTimeout(function () { syncOp('prefs', 'ledger-looks', { map: LOOK }).catch(function () { toast('공간 그림을 계정에 저장하지 못했습니다. 잠시 뒤 다시 바꿔 주시길 바랍니다'); }); }, 600); }
  function lookPull() {
    var srv = X.looksSrv; if (!srv) { if (Object.keys(LOOK).some(function (k) { var l = LOOK[k]; return l && (l.icon || l.photo || l.color); })) saveLook(); return; }
    var changed = false; Object.keys(srv).forEach(function (k) { var a = srv[k] || {}, b = LOOK[k] || {}; if (a.icon !== b.icon || a.photo !== b.photo || a.color !== b.color) { LOOK[k] = { icon: a.icon || '', photo: a.photo || '', color: a.color || '' }; changed = true; } });
    if (changed) { lsSet('semteo.look.v1', LOOK); try { applyColors(); topMark(); } catch (e) {} }
    return changed;
  }
  function avatar(k, size, id) {
    var L = lookOf(k, id || (k === S.sp ? S.spid : null)), c = SP[k], r = Math.round(size * 0.28);
    if (L.photo) return '<span class="av" style="width:' + size + 'px;height:' + size + 'px;border-radius:' + r + 'px;background:center/cover no-repeat url(' + L.photo + ');flex:none" aria-hidden="true"></span>';
    var inner = L.icon ? '<svg width="' + Math.round(size * 0.52) + '" height="' + Math.round(size * 0.52) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICONS[L.icon] + '"/></svg>'
      : '<span style="font-size:' + Math.max(11, Math.round(size * 0.32)) + 'px">' + (spAbbr(k, k === 'fam' && spClub(spaces().filter(function (x) { return x.id === (id || (k === S.sp ? S.spid : null)); })[0])) || c.name.slice(-2)) + '</span>';
    return '<span class="av" style="width:' + size + 'px;height:' + size + 'px;border-radius:' + r + 'px;background:' + c.s + ';color:' + c.c + ';display:flex;align-items:center;justify-content:center;font-weight:800;flex:none" aria-hidden="true">' + inner + '</span>';
  }
  function topMark() {
    var d = $('spDot');
    if (S.sp !== 'all' && (curLook().photo || curLook().icon)) { d.className = ''; d.style.cssText = 'display:flex'; d.innerHTML = avatar(S.sp, 26, S.spid); }
    else { d.className = 'dot'; d.innerHTML = ''; d.style.cssText = 'background:' + SP[S.sp].c; }
  }
  /* 사진은 작게 줄여 이 기기에만 둡니다 */
  function shrink(file) {
    return new Promise(function (ok, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { var n = 160, c = document.createElement('canvas'), s = Math.min(img.width, img.height); c.width = c.height = n; c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, n, n); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82)); };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('그림을 읽지 못했습니다')); };
      img.src = url;
    });
  }

  /* ---------- 공통 그림 ---------- */
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove('on'); }, 2600); }
  function tabOn(t) { [].forEach.call($('tabs').querySelectorAll('button'), function (x) { x.classList.toggle('on', x.getAttribute('data-tab') === t); }); }
  function setSpace(k, id) {
    if (SLIM && k === 'store') { k = 'me'; id = null; }
    if (k !== 'all') { var L0 = spaces(), inst = id ? L0.filter(function (x) { return x.id === id; })[0] : null;
      if (!inst) inst = (S.spid && L0.filter(function (x) { return x.id === S.spid && x.kind === k; })[0]) || L0.filter(function (x) { return x.kind === k; })[0];
      if (inst) { S.spid = inst.id; var pend = applySpace(inst); if (pend && pend.then) pend.then(function () { if (S.spid === inst.id) render(); }); } }
    else { S.spid = null; X.shared = X.sharedAll.slice(); }
    S.sp = k; S.view = ['manage', 'report', 'settings'].indexOf(S.view) >= 0 ? S.view : 'dash';
    $('spName').textContent = SP[k].name; applyColors(); topMark();
    document.documentElement.style.setProperty('--sp', k === 'all' ? 'var(--u-acc)' : SP[k].c);
    document.documentElement.style.setProperty('--sp-soft', k === 'all' ? 'var(--u-soft)' : SP[k].s);
    $('tabs').hidden = false; tabOn(S.view);   /* 전체도 하단바(2026-11-28 대표 「모든 화면 하단바」) */
    render(); window.scrollTo(0, 0);
  }
  function stack(parts, total) {
    return '<div class="stack" role="img" aria-label="' + esc(parts.map(function (p) { return p[0] + ' ' + PCT(p[1], total) + '퍼센트'; }).join(', ')) + '">'
      + parts.map(function (p, i) { return '<i style="width:' + PCT(p[1], total) + '%;background:' + p[2] + ';animation-delay:' + (i * 0.08) + 's"></i>'; }).join('') + '</div>';
  }
  function legend(parts) { return '<div class="legend">' + parts.map(function (p) { return '<span><b style="background:' + p[2] + '"></b>' + esc(p[0]) + ' ' + W(p[1]) + '</span>'; }).join('') + '</div>'; }
  function ring(pct, size, color, label, center, under) {
    var r = size / 2 - 7, Cc = 2 * Math.PI * r;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" role="img" aria-label="' + esc(label) + '" style="flex:none">'
      + '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--u-hair)" stroke-width="10"/>'
      + '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (Cc * pct / 100).toFixed(1) + ' ' + Cc.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>'
      + (center ? '<text x="50%" y="' + (under ? '47%' : '55%') + '" text-anchor="middle" font-size="' + (size > 80 ? 19 : 13) + '" font-weight="800" fill="var(--u-ink)">' + esc(center) + '</text>' : '')
      + (under ? '<text x="50%" y="66%" text-anchor="middle" font-size="11.5" fill="var(--u-ink2)">' + esc(under) + '</text>' : '') + '</svg>';
  }
  function donut(parts) {
    var tot = parts.reduce(function (s, p) { return s + p[1]; }, 0), r = 48, Cc = 2 * Math.PI * r, off = 0, segs = '';
    if (tot > 0) parts.forEach(function (p) { var len = Cc * p[1] / tot; segs += '<circle cx="60" cy="60" r="48" fill="none" stroke="' + p[2] + '" stroke-width="16" stroke-dasharray="' + len.toFixed(1) + ' ' + Cc.toFixed(1) + '" stroke-dashoffset="' + (-off).toFixed(1) + '"/>'; off += len; });
    return '<svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label="' + esc(parts.map(function (p) { return p[0] + ' ' + PCT(p[1], tot) + '퍼센트'; }).join(', ')) + '" style="flex:none"><g transform="rotate(-90 60 60)"><circle cx="60" cy="60" r="48" fill="none" stroke="var(--u-hair)" stroke-width="16"/>' + segs + '</g></svg>';
  }
  var BACK = '<button type="button" class="x" data-back="1" aria-label="뒤로"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>';
  function head(t, right) { return '<div class="row" style="justify-content:flex-start">' + BACK + '<b style="font-size:19px;flex:1">' + esc(t) + '</b>' + (right || '') + '</div>'; }
  function errNote(names) { var e = names.filter(function (n) { return X.err[n]; }); return e.length ? '<div class="note" style="color:var(--u-err)">일부 기록을 불러오지 못했습니다. 잠시 뒤 다시 열어 주시길 바랍니다.</div>' : ''; }
  function calHead() {
    return '<button type="button" class="lnk" data-cal="1" style="display:flex;align-items:center;gap:4px;padding:6px 2px;min-height:36px;color:var(--u-ink)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/></svg>캘린더 ›</button>';
  }
  function empty(t, sub, btn) { return '<div class="card" style="align-items:center;text-align:center;padding:24px 16px"><b class="mid">' + esc(t) + '</b>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + (btn || '') + '</div>'; }
  var UPD = [30, 60, 90, 180, 365];
  function upDays() { var n = 30; try { n = +localStorage.getItem('ds.sem.updays') || 30; } catch (e) {} return UPD.indexOf(n) >= 0 ? n : 30; }
  function upcoming(filter) {
    var nd = upDays(), fid = filter && filter === S.sp && S.spid ? S.spid : null, f0 = filter ? firstSp(filter) : null, all = events().filter(function (e) { return e.d >= TODAY && dayDiff(e.d) <= nd && (!filter || (e.spids ? evInSp(e, filter, fid) : (e.sp === filter && (!fid || (e.spid || (f0 && f0.id)) === fid)))); }).sort(function (a, b) { return a.d < b.d ? -1 : 1; }), xs = all.slice(0, nd > 30 ? 10 : 6);
    return '<div class="card"><div class="row"><b class="mid" style="font-size:15px">다가오는 일</b>' + calHead() + '</div>'
      + '<div class="chips upd" role="group" aria-label="볼 기간">' + UPD.map(function (n) { return '<button type="button" data-upd-days="' + n + '"' + (n === nd ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + n + '일</button>'; }).join('') + '</div>'
      + (xs.length ? xs.map(function (u) { var dd = dayDiff(u.d), tag = dd === 0 ? '오늘' : 'D-' + dd;
        /* 줄을 누르면 그 일의 자세한 창(2026-11-19 대표 지시 「상세 볼 수 있게」): 고정비 · 주고받은 돈 · 할 일은 수정 창, 계획은 계획 화면, 일정은 일정 창 */
        var at = u.fx ? 'data-efixed="' + esc(u.fx) + '"' : u.gid ? 'data-egive="' + esc(u.gid) + '"' : u.item ? 'data-eitem="' + esc(u.item) + '"' : u.plan ? 'data-plan="' + esc(u.plan) + '"' : u.cal ? 'data-vcal="' + esc(u.cal) + '"' : '';
        return '<' + (at ? 'button type="button" ' + at + ' aria-label="' + esc(u.t) + ' 자세히 보기"' : 'div') + ' class="row" style="' + (at ? 'border:0;background:none;width:100%;padding:0;text-align:left;cursor:pointer;color:inherit;font:inherit;min-height:44px' : '') + '"><span class="tag" style="min-width:46px;flex:none;text-align:center;color:' + SP[u.sp].c + ';background:' + SP[u.sp].s + '">' + tag + '</span><span style="flex:1;font-size:14.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(u.t) + '</span><span class="sub" style="font-weight:700;flex:none">' + esc(spName(u.spid || (u.sp === 'me' && firstSp('me') ? firstSp('me').id : null), u.sp) + ' · ' + u.k) + '</span>' + (at ? '<span aria-hidden="true" style="color:var(--u-mid);flex:none">›</span>' : '') + '</' + (at ? 'button' : 'div') + '>'; }).join('')
        + (all.length > xs.length ? '<button type="button" class="lnk" data-cal="1" style="align-self:flex-start">외 ' + (all.length - xs.length) + '건 · 캘린더에서 보기 ›</button>' : '')
        : '<span class="sub">앞으로 ' + nd + '일 안에 등록한 일정이 없습니다.</span>') + '</div>';
  }

  /* 날마다 쓴 돈 막대(2026-11-23 대표 「UI 개선안 — 다 해줘」): 기록 탭 달 요약 아래. 가계부에 적은 지출만(고정비 · 저축 제외), 가장 많이 쓴 3일은 진하게. 막대를 누르면 그날 줄로 */
  function dayBars(ym) {
    var y = +ym.slice(0, 4), m = +ym.slice(5, 7), n = new Date(y, m, 0).getDate(), v = [];
    for (var d = 1; d <= n; d++) v.push(0);
    X.book.forEach(function (r) { if (r.kind === 'expense' && !NOSPEND[r.category] && String(r.date || '').slice(0, 7) === ym) { var dd = +String(r.date).slice(8, 10); if (dd >= 1 && dd <= n) v[dd - 1] += +r.amount || 0; } });
    var mx = Math.max.apply(null, v.concat([1])), top = v.slice().sort(function (a, b) { return b - a; })[2] || 0, tot = v.reduce(function (a, b) { return a + b; }, 0);
    if (!tot) return '';
    var fut = ym === YM ? +TODAY.slice(8, 10) : n + 1;
    return '<div class="card dbar" data-no-report data-ds-new="2026-11-23"><div class="row"><b style="font-size:14px">일별 지출</b><span class="sub">하루 평균 ' + W(Math.round(tot / Math.min(n, fut))) + '</span></div>'
      + '<div class="dbar-g" role="img" aria-label="' + (+ym.slice(5, 7)) + '월 일별 지출 막대">' + v.map(function (x, i) {
          var dk2 = ym + '-' + String(i + 1).padStart(2, '0');
          return '<button type="button" data-dbar="' + dk2 + '" aria-label="' + (i + 1) + '일 ' + W(x) + '" class="' + (i + 1 > fut ? 'f' : x && x >= top ? 'hi' : '') + '"><i style="height:' + (x ? Math.max(6, Math.round(x / mx * 100)) : 3) + '%"></i></button>'; }).join('') + '</div>'
      + '<div class="dbar-x"><span>1일</span><span>' + Math.ceil(n / 2) + '일</span><span>' + n + '일</span></div></div>';
  }
  /* 줄 앞머리 동그라미: 분류(또는 이름)의 첫 글자와 색 — 목록이 글만 이어지지 않게(2026-11-19 대표 지시) */
  /* 분류 동그라미 꾸미기(2026-11-19 대표 지시 「이런 것도 사용자가 직접 꾸밀 수 있게」): 분류마다 글자(이모지 가능) · 색. 내 계정 설정(prefs/ledger-badges)에 저장 */
  var CLOOK = {};
  function badgeCol(seed) { var k = String(seed || ''), n = 0; for (var i = 0; i < k.length; i++) n = (n * 31 + k.charCodeAt(i)) >>> 0; var lk = CLOOK[k] || {}; return /^#[0-9a-f]{6}$/i.test(lk.c || '') ? lk.c : SWATCH[n % SWATCH.length]; }
  function badge(label, seed) {
    var t = String(label || '').trim() || '·', k = String(seed || t), n = 0; for (var i = 0; i < k.length; i++) n = (n * 31 + k.charCodeAt(i)) >>> 0;
    var lk = CLOOK[k] || {}, c = /^#[0-9a-f]{6}$/i.test(lk.c || '') ? lk.c : SWATCH[n % SWATCH.length], tx = lk.t ? Array.from(lk.t).slice(0, 2).join('') : Array.from(t.replace(/^\s*\(예시\)\s*/, '').replace(/^[^0-9A-Za-z가-힣]+/, '') || t)[0];   /* 2026-11-25: 「(예시) 동생」 「(주)○○」처럼 괄호로 시작하면 동그라미에 「(」만 보이던 것 */
    return '<span class="bdg" aria-hidden="true" style="color:' + c + ';background:color-mix(in srgb,' + c + ' 14%,transparent)' + (lk.t && Array.from(lk.t).length > 1 ? ';font-size:13px' : '') + '">' + esc(tx) + '</span>';
  }
  /* 날짜 묶음: 같은 날의 줄을 모으고 그날 합계를 머리에 — 가계부 · 주고받은 돈 · 사업 목록이 같은 모양(2026-11-19 대표 지시 「같은 모양으로」) */
  function dayGroups(rows, key, rowFn, sumFn) {
    var days = [], by = {}; rows.forEach(function (r) { var d = r[key] || ''; if (!by[d]) { by[d] = []; days.push(d); } by[d].push(r); });
    return days.map(function (d) {
      var wd = okDate(d) ? '일월화수목금토'.charAt(new Date(d + 'T12:00:00').getDay()) : '';
      return '<div class="dayh"><b>' + (okDate(d) ? dLabel(d) : '날짜 없음') + ' <span>' + wd + '</span></b><span class="sub">' + sumFn(by[d]) + '</span></div><div class="list">' + by[d].map(rowFn).join('') + '</div>';
    }).join('');
  }
  function inOut(out, inn) { return (out ? W(out) : '') + (inn ? (out ? ' · ' : '') + '<span class="pos">+' + W(inn) + '</span>' : ''); }
  /* 두 갈래 비중 막대(받은 돈 · 보낸 돈, 매출 · 비용) */
  function splitBar(a, b, la, lb, ca, cb) {
    if (!(a + b)) return '';
    var pa = Math.round(a / (a + b) * 100);
    return '<div class="card" style="gap:8px"><div class="fxbar" role="img" aria-label="' + la + ' ' + pa + '퍼센트, ' + lb + ' ' + (100 - pa) + '퍼센트">' + (a ? '<i style="flex:' + a + ';background:' + ca + '"></i>' : '') + (b ? '<i style="flex:' + b + ';background:' + cb + '"></i>' : '') + '</div>'
      + '<div class="row" style="font-size:13px"><span><i class="dot" style="background:' + ca + '"></i> ' + la + ' <b>' + W(a) + '</b></span><span><i class="dot" style="background:' + cb + '"></i> ' + lb + ' <b>' + W(b) + '</b></span></div></div>';
  }
  function giveRowBtn(r, inPlan) { var g = gType(r), kn = g === '경조사' ? eKindName(r) : g;
    var lk = r._sh ? ' · ' + esc(r._sh) + ' 님 기록 · 보기 전용' : (function () { var ps = (X.glinks || []).filter(function (l) { return l.entry_id === r.id && l.status !== 'declined'; }); return ps.length ? ' · ' + ps.map(function (l) { return esc(l.peer_name) + (l.status === 'pending' ? ' 승인 대기' : ' 함께 봄'); }).join(', ') : ''; })();
    var lpn = (function () { var l = (X.items || []).filter(function (i) { return i.link_svc === 'envelope' && i.note === 'give:' + r.id; })[0], p = l && l.proj_id !== inPlan && (X.proj || []).filter(function (x) { return x.id === l.proj_id; })[0]; return p ? ' · ' + esc(p.title) : ''; })();
    return editBtn('data-egive', r.id, esc(r.person), esc(kn) + ' · ' + (DIRN[g] || DIRN['경조사'])[r.direction === 'in' ? 0 : 1] + lpn + lk, '<b class="' + (r.direction === 'in' ? 'pos' : '') + '" style="flex:none">' + (r.direction === 'in' ? '+' : '−') + W(r.amount) + '</b>', badge(r.person, r.person)); }
  function giveSum(rs) { var o = 0, i = 0; rs.forEach(function (r) { if (r.direction === 'in') i += +r.amount || 0; else o += +r.amount || 0; }); return inOut(o, i); }
  function giveSplit(rs) { var o = 0, i = 0; rs.forEach(function (r) { if (r.direction === 'in') i += +r.amount || 0; else o += +r.amount || 0; }); return splitBar(i, o, '받은 돈', '보낸 돈', 'var(--u-ok)', 'var(--s-give)'); }
  function entryRow(r, who, owner) {
    var inc = r.kind === 'income', nb = noteBtn('book', owner || UID, null, r.id, r.memo || CATN[r.category]);
    var open = !who && r.id, tg = open ? 'button type="button" data-ebook="' + esc(r.id) + '" aria-label="' + esc(r.memo || CATN[r.category] || '기록') + ' 자세히 보기"' : 'div';
    var row = '<' + tg + ' class="row" style="' + (open ? 'border-left:0;border-right:0;border-bottom:0;background:none;width:100%;text-align:left;cursor:pointer;color:inherit;font:inherit;' : '') + 'border-top:1px solid var(--u-hair);padding-top:9px;padding-bottom:1px">' + badge(CATN[r.category] || r.category, r.category) + '<span style="display:flex;flex-direction:column;min-width:0;flex:1"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.memo || CATN[r.category] || '기록') + '</b><span class="sub">' + dLabel(r.date) + ' · ' + esc(CATN[r.category] || r.category) + (r.pay ? ' · ' + esc(r.payFrom || payLabel(r.pay, r.cardKind)) : '') + (who ? ' · ' + esc(who) : '') + '</span></span><b class="' + (inc ? 'pos' : '') + '" style="font-size:15px;flex:none">' + (inc ? '+' : '') + W(r.amount) + '</b></' + (open ? 'button' : 'div') + '>';
    return nb ? '<div class="nrow">' + row + nb + '</div>' : row;
  }
  /* ---------- 기록 말풍선(2026-11-19 대표 지시 「가족 · 사업은 항목마다 말풍선으로 @태그 → 알림 → 답변 → 해결」, sql/1215) ----------
     · 가족: 가계부 한 줄(기록 주인 + 주인이 가계부를 보여 준 사람만), 사업: 매출 · 비용 한 줄(사업장 주인 + 구성원만).
     · 줄에 마우스를 올리면 말풍선 단추가 보이고(휴대폰은 늘 흐리게 보임), 글이 있으면 개수가 늘 보입니다.
     · 서버 준비 전(함수가 없을 때)에는 말풍선을 보이지 않습니다. */
  var NOTE = { on: null, cnt: {}, at: 0 };
  function nKey(scope, owner, profile) { return scope + ':' + (owner || '') + ':' + (profile || ''); }
  function noteVisible(scope, owner) {
    if (NOTE.on !== true) return false;
    if (scope === 'proj') return NOTE.proj === true;   /* 계획 할 일 · 지출 말풍선(sql/1219) — 서버가 준비됐을 때만 */
    if (scope === 'biz') return !!X.pid;
    if (owner && owner !== UID) return true;                  /* 가족이 보여 준 가계부 */
    return true;                                              /* 내 가계부: 혼자 쓸 때도 「왜 샀는지」 같은 메모를 남김(2026-11-19 대표 「코멘트 기능 어디 갔어」 — 예전에는 보여 주는 사람이 있을 때만) */
  }
  function noteBtn(scope, owner, profile, rec, label) {
    if (!rec || !noteVisible(scope, owner)) return '';
    var nk0 = nKey(scope, owner, profile);
    /* 2026-11-22 대표 「1이 안 뜸」: 처음 열 때 본 공간의 개수만 불러와, 다른 공간으로 옮기면 그 공간 가계부의 말풍선 개수가 비어 있었음 — 처음 보는 가계부면 한 번 더 불러옴 */
    if (NOTE.on !== false && !NOTE.cnt[nk0]) { NOTE.tried = NOTE.tried || {}; if (!NOTE.tried[nk0]) { NOTE.tried[nk0] = 1; setTimeout(function () { noteCounts(true).then(function () { if (NOTE.cnt[nk0]) render(); }); }, 30); } }
    var c = ((NOTE.cnt[nk0] || {})[rec]) || null, op = c ? +c.open || 0 : 0, al = c ? +c.all || 0 : 0;
    return '<button type="button" class="nbub' + (al ? ' has' : '') + (op ? ' open' : '') + '" data-note="' + esc([scope, owner || '', profile || '', rec].join('|')) + '" data-nlabel="' + esc(String(label || '기록').slice(0, 40)) + '" aria-label="' + esc(String(label || '기록')) + ' 댓글' + (al ? ' ' + al + '개' + (op ? ', 해결 전 ' + op + '건' : '') : ' 남기기') + '">'
      + '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>' + (al ? '<b>' + al + '</b>' : '') + '</button>';
  }
  /* 화면에 댓글 남기기(2026-11-29 대표 「+ 단추에 · 어디든 눌러서 태그 · 멘션을 남길 수 있게」): 「댓글 남기기」 → 테두리가 보이는 칸을 누름 → 그 칸에 댓글(기록 말풍선과 같은 창 · 같은 서버 함수 ds_note_* — 새 표 · 새 함수 없음).
     자리는 화면의 점이 아니라 「칸」(data-fold-label)에 붙임 — 기기마다 화면 크기가 달라도 같은 칸에 보이게. 기록 번호 자리에 'pin:<화면>:<칸 이름>' 을 씀.
     함께 보는 사람: 가족 공간 가계부를 보고 있으면 그 공간 구성원, 아니면 내 가계부를 함께 보는 사람(없으면 나만) */
  function pinTarget() { var sp = curSpace(); if (S.sp === 'fam' && X.pid && sp && sp.led === X.pid) return { scope: 'biz', owner: '', profile: X.pid }; return { scope: 'book', owner: UID, profile: '' }; }
  function pinStop() { S.pin = false; try { document.body.removeAttribute('data-pinmode'); var b = document.getElementById('pinBar'); if (b) b.remove(); } catch (e) {} }
  function pinStart() {
    if (!X.loaded || NOTE.on === false) return toast('지금은 댓글을 남길 수 없습니다. 잠시 뒤 다시 해 주시길 바랍니다');
    if (!document.querySelector('#view [data-fold-label]')) return toast('이 화면에는 댓글을 남길 칸이 없습니다');
    pinStop(); S.pin = true; document.body.setAttribute('data-pinmode', '1');
    document.body.insertAdjacentHTML('beforeend', '<div id="pinBar" role="status"><b>댓글을 남길 칸을 누르시길 바랍니다</b><button type="button" data-pinx="1">취소</button></div>');
  }
  /* 공통 하단 ＋에서 같은 기능을 호출합니다. 서버 권한과 표시 가능한 칸이 있을 때만 메뉴에 노출합니다. */
  window.DS_LEDGER_PIN = {
    can: function () { return !!(X.loaded && NOTE.on === true && document.querySelector('#view [data-fold-label]')); },
    start: pinStart
  };
  document.addEventListener('ds:pin-start', pinStart);
  function pinPaint() {
    try { var vw = $('view'), old = document.getElementById('pinLay'); if (old) old.remove(); if (!vw || !X.loaded || NOTE.on !== true) return;
      var t = pinTarget(), m = NOTE.cnt[nKey(t.scope, t.owner, t.profile)] || {}, pre = 'pin:' + (S.view || '') + ':', h = '', vr = vw.getBoundingClientRect();
      Object.keys(m).forEach(function (rec) { var c = m[rec] || {}, n = +c.all || 0; if (rec.indexOf(pre) !== 0 || !n) return;
        var lab = rec.slice(pre.length), el = null; [].some.call(vw.querySelectorAll('[data-fold-label]'), function (x) { if (x.getAttribute('data-fold-label') === lab && x.offsetParent) { el = x; return true; } return false; }); if (!el) return;
        var r = el.getBoundingClientRect();
        h += '<button type="button" class="pinb' + (+c.open ? ' open' : '') + '" data-note="' + esc([t.scope, t.owner, t.profile, rec].join('|')) + '" data-nlabel="' + esc(lab) + '" aria-label="' + esc(lab) + ' 댓글 ' + n + '개' + (+c.open ? ', 해결 전 ' + (+c.open) + '건' : '') + '" style="top:' + Math.round(r.top - vr.top - 10) + 'px;left:' + Math.max(0, Math.round(r.right - vr.left - 30)) + 'px">' + n + '</button>'; });
      if (h) vw.insertAdjacentHTML('beforeend', '<div id="pinLay">' + h + '</div>'); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    if (!S.pin) return; var tg = e.target && e.target.closest ? e.target : null; if (!tg) return;
    e.preventDefault(); e.stopPropagation();
    if (tg.closest('#pinBar')) { if (tg.closest('[data-pinx]')) pinStop(); return; }
    var el = tg.closest('#view [data-fold-label]'); if (!el) return toast('테두리가 보이는 칸을 눌러 주시길 바랍니다');
    var lab = el.getAttribute('data-fold-label'), t = pinTarget(), v = S.view || ''; pinStop();
    sheetNote([t.scope, t.owner, t.profile, ('pin:' + v + ':' + lab).slice(0, 180)].join('|'), lab);
  }, true);
  document.addEventListener('keydown', function (e) { if (S.pin && e.key === 'Escape') pinStop(); });
  window.addEventListener('resize', function () { clearTimeout(S.pinT); S.pinT = setTimeout(pinPaint, 200); });
  function noteWrap(nb, row) { return nb ? '<div class="nrow">' + row + nb + '</div>' : row; }
  async function noteCounts(force) {
    if (!sb || (!force && Date.now() - NOTE.at < 30000)) return; NOTE.at = Date.now();
    var reqs = [['book', UID, null]];
    X.sharedAll.forEach(function (o) { reqs.push(['book', o.id, null]); });
    if (X.pid) reqs.push(['biz', null, X.pid]);
    if (NOTE.proj == null && X.proj && X.proj.length) { try { var pq = await sb.rpc('ds_note_people', { p_scope: 'proj', p_owner: null, p_profile: X.proj[0].id }); NOTE.proj = !pq.error && Array.isArray(pq.data) && pq.data.length > 0; } catch (eP) { NOTE.proj = false; } }
    if (NOTE.proj === true) (X.proj || []).forEach(function (pp) { reqs.push(['proj', null, pp.id]); });
    try {
      var rs = await Promise.all(reqs.map(function (q) { return sb.rpc('ds_note_counts', { p_scope: q[0], p_owner: q[1], p_profile: q[2] }); }));
      if (rs.some(function (r) { return r.error && /function|schema cache|does not exist|PGRST202/i.test(r.error.message || ''); })) { NOTE.on = false; return; }
      NOTE.on = true; rs.forEach(function (r, i) { if (!r.error) NOTE.cnt[nKey(reqs[i][0], reqs[i][1], reqs[i][2])] = r.data || {}; });
    } catch (e) { NOTE.on = false; }
  }
  function nParse(v) { var a = String(v || '').split('|'); return { scope: a[0], owner: a[1] || null, profile: a[2] || null, rec: a[3] }; }
  function nHref(t) { return '/ledger/?note=' + encodeURIComponent([t.scope, t.owner || '', t.profile || '', t.rec].join('|')); }
  /* 댓글 신고 · 차단(2026-11-23 앱 심사 1.2 대비): 차단은 이 기기에만(작성자 번호 목록), 신고는 운영자에게 접수(오류 · 의견 접수함과 같은 길 — 새 서버 표 없음) */
  function noteBlocked() { try { var a = JSON.parse(localStorage.getItem('semteo.noteblock.v1') || '[]'); return Array.isArray(a) ? a.map(String) : []; } catch (e) { return []; } }
  function noteBlockSet(a) { try { localStorage.setItem('semteo.noteblock.v1', JSON.stringify(a.slice(0, 200))); } catch (e) {} }
  async function noteReport(id, btn) {
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 신고합니다'; return; }
    var n = ((S.note && S.note.list) || []).filter(function (x) { return String(x.id) === String(id); })[0]; if (!n) return;
    btn.disabled = true;
    try {
      var r = await sb.rpc('ds_error_report', { p_service: 'ledger', p_page: '댓글 신고', p_version: '', p_message: ('[댓글 신고] ' + (n.author_label || '') + ': ' + String(n.body || '')).slice(0, 300), p_code: JSON.stringify({ note: n.id, author: n.author, scope: S.note.t.scope, record: S.note.t.rec }).slice(0, 1800), p_request: null, p_env: null });
      if (r.error) throw r.error;
      btn.textContent = '신고를 접수했습니다'; toast('신고를 접수했습니다. 운영자가 확인한 뒤 조치합니다');
    } catch (e) { btn.disabled = false; btn.removeAttribute('data-sure'); btn.textContent = '신고'; toast('신고하지 못했습니다. hello@galog.kr 로 알려 주시길 바랍니다'); }
  }
  function noteBlock(uid, name, btn) {
    if (!uid) return;
    if (btn.getAttribute('data-sure') !== '1') { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 차단합니다'; return; }
    var a = noteBlocked(); if (a.indexOf(uid) < 0) a.push(uid); noteBlockSet(a);
    toast((name || '이 사람') + ' 님의 댓글을 이 기기에서 숨깁니다'); if (S.note) sheetNote(S.note.v, S.note.label);
  }
  async function sheetNote(v, label) {
    var t = nParse(v); if (!t.rec) return; var isPool = /^pool:/.test(t.rec), pl = isPool && typeof poolOf === 'function' ? poolOf(t.rec.slice(5)) : null;   /* 함께 모으기 말풍선(2026-11-23) — 알림으로 열면 이름이 없어 모으기 이름을 씀 */
    S.note = { t: t, v: v, label: label || (pl && pl.name) || S.note && S.note.label || '기록', men: [], pool: isPool };
    openSheet('<span class="grip"></span><div class="sh-h"><b>댓글</b>' + XB + '</div>' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>'));
    var q = await Promise.all([sb.rpc('ds_note_list', { p_scope: t.scope, p_owner: t.owner, p_profile: t.profile, p_record: t.rec }), sb.rpc('ds_note_people', { p_scope: t.scope, p_owner: t.owner, p_profile: t.profile })]);
    if (q[0].error) { closeSheet(); toast('댓글을 불러오지 못했습니다'); return; }
    var L0 = q[0].data || [], blk = noteBlocked(), L = L0.filter(function (n) { return n.mine || blk.indexOf(String(n.author)) < 0; }), hidN = L0.length - L.length, ppl = (q[1].data || []).filter(function (p) { return !p.me; }); S.note.ppl = ppl;   /* 차단한 사람의 댓글은 이 기기에서 숨김(2026-11-23 앱 심사 1.2 — 신고 · 차단) */
    var roots = L.filter(function (n) { return !n.parent; }).sort(function (a, b) { return (a.resolved_at ? 1 : 0) - (b.resolved_at ? 1 : 0) || (a.created_at < b.created_at ? 1 : -1); });
    var when = function (d) { try { var x = new Date(d); return (x.getMonth() + 1) + '.' + x.getDate() + ' ' + pad(x.getHours()) + ':' + pad(x.getMinutes()); } catch (e) { return ''; } };
    var body = function (n) { var tx = esc(n.body); (q[1].data || []).forEach(function (p) { tx = tx.split('@' + esc(p.label)).join('<b style="color:var(--sp)">@' + esc(p.label) + '</b>'); }); return tx.replace(/(^|\s)#([^\s#@<&]{1,20})/g, '$1<b class="ntag">#$2</b>'); };   /* #태그는 글 안의 낱말을 딱지로만 보여 줌(따로 저장하지 않음) */
    var msg = function (n) { return '<div class="nmsg' + (n.mine ? ' me' : '') + '"><span class="nh"><b>' + esc(n.author_label || '') + '</b><span class="sub">' + when(n.created_at) + '</span>' + (n.mine ? '<button type="button" class="lnk" data-ndel="' + n.id + '" style="min-height:32px;padding:0 4px;color:var(--u-mid);font-size:12.5px">삭제</button>' : '<button type="button" class="lnk" data-nrep="' + n.id + '" style="min-height:32px;padding:0 4px;color:var(--u-mid);font-size:12.5px">신고</button><button type="button" class="lnk" data-nblock="' + esc(String(n.author || '')) + '" data-nbname="' + esc(n.author_label || '') + '" style="min-height:32px;padding:0 4px;color:var(--u-mid);font-size:12.5px">차단</button>') + '</span><span class="nb">' + body(n) + '</span></div>'; };
    /* 메신저처럼(2026-11-28 대표 「말풍선을 메신저처럼 — 입력하러 가기가 불편 · 단순하게」): 이 기록의 글을 시간순 말풍선으로, 맨 아래 입력 줄 하나.
       새 글은 지금 열린 대화(해결 전인 첫 글)의 답글로 이어 붙고, 열린 대화가 없으면 새 대화가 됩니다. 해결 · 다시 열기 · 삭제 · 신고 · 차단은 그대로 */
    var open = roots.filter(function (r) { return !r.resolved_at; })[0] || null;
    var all = L.slice().sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; });
    var rootOf = {}; roots.forEach(function (r) { rootOf[r.id] = r; });
    var day0 = '', chat = all.map(function (n) {
      var d = (function () { try { var x = new Date(n.created_at); return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate()); } catch (e) { return ''; } })(), hd = d !== day0 ? '<div class="nday">' + esc((+d.slice(5, 7)) + '월 ' + (+d.slice(8, 10)) + '일') + '</div>' : ''; day0 = d;
      var r = !n.parent ? n : rootOf[n.parent], endDone = r && r.resolved_at && !n.parent ? '' : '';
      var act = n.mine ? '<button type="button" class="lnk" data-ndel="' + n.id + '">삭제</button>' : '<button type="button" class="lnk" data-nrep="' + n.id + '">신고</button><button type="button" class="lnk" data-nblock="' + esc(String(n.author || '')) + '" data-nbname="' + esc(n.author_label || '') + '">차단</button>';
      return hd + '<div class="nbub' + (n.mine ? ' me' : '') + '">' + (n.mine ? '' : '<b class="nwho">' + esc(n.author_label || '') + '</b>') + '<div class="ntx">' + body(n) + '</div><span class="nmeta">' + esc(when(n.created_at).split(' ').pop()) + act + '</span></div>' + endDone;
    }).join('');
    var doneN = roots.filter(function (r) { return r.resolved_at; }).length;
    var head = '<div class="ntop">' + (open ? '<span class="tag" style="color:var(--sp);background:var(--sp-soft)">대화 중</span><button type="button" class="pill" data-nres="' + open.id + '" data-ndone="1">해결로 표시</button>'
      : (doneN ? '<span class="tag" style="color:var(--u-ok);background:color-mix(in srgb,var(--u-ok) 14%,transparent)">해결됨</span>' + (roots[0] && roots[0].resolved_at ? '<button type="button" class="pill" data-nres="' + roots[0].id + '" data-ndone="0">다시 열기</button>' : '') : '')) + '</div>';
    var empty = '<div class="nempty">' + (S.note.pool ? '구성원끼리 함께 보는 대화입니다. @로 부르면 알림이 갑니다.' : ppl.length ? '이 기록을 함께 보는 사람과 이야기합니다. @로 부르면 알림이 갑니다.' : '나만 보는 메모로 남습니다. 「왜 샀는지」처럼 짧게 남겨 두시길 바랍니다.') + '</div>';
    var html = '<div class="nchat" id="nChat">' + (all.length ? chat : empty) + '</div>';
    if (hidN) html += '<div class="row"><span class="sub">차단한 사람의 댓글 ' + hidN + '개를 숨겼습니다</span><button type="button" class="pill" data-nunblock="1">차단 해제</button></div>';
    S.note.list = L0;
    openSheet('<span class="grip"></span><div class="sh-h"><b>' + esc(S.note.label) + '</b>' + XB + '</div>' + (all.length ? head : '') + html
      + (ppl.length ? '<div class="chips nppl" role="group" aria-label="알릴 사람">' + ppl.map(function (p) { return '<button type="button" data-nmen="' + p.id + '" aria-pressed="false">@' + esc(p.label) + '</button>'; }).join('') + '</div>' : '')
      + '<div class="nbar"><textarea id="nNew" maxlength="500" rows="1" placeholder="' + (ppl.length ? '메시지 · @로 부르기' : '메모 남기기') + '" aria-label="메시지"></textarea><button type="button" class="nsend" data-nsend="' + (open ? open.id : 'new') + '" aria-label="보내기"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h13M13 6l6 6-6 6"/></svg></button></div>');
    setTimeout(function () { var c = document.getElementById('nChat'); if (c) c.scrollTop = c.scrollHeight; }, 30);
  }
  /* 말풍선 @ 부르기 — 「@」를 치면 부를 수 있는 사람이 바로 아래에 뜹니다(2026-11-20 대표 지적 「아무도 안 떠」). 부를 사람이 없으면 그 까닭을 한 줄로 알립니다. */
  function noteAtBox(inp) {
    var old = document.getElementById('nSug'); if (!inp || !S.note) { if (old) old.remove(); return; }
    var pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart, m = /(^|\s)@([^\s@]*)$/.exec(inp.value.slice(0, pos));
    if (!m) { if (old) old.remove(); return; }
    var q = m[2].toLowerCase(), ppl = S.note.ppl || [], hit = ppl.filter(function (p) { return !q || String(p.label).toLowerCase().indexOf(q) >= 0; });
    var box = old || document.createElement('div'); box.id = 'nSug'; box.setAttribute('role', 'listbox'); box.setAttribute('aria-label', '알릴 사람');
    box.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;padding:10px;border-radius:14px;border:1px solid var(--u-hair2);background:var(--u-bg)';
    box.innerHTML = hit.length ? hit.map(function (p) { return '<button type="button" class="pill" role="option" data-nsug="' + esc(p.label) + '">@' + esc(p.label) + '</button>'; }).join('')
      : '<span class="sub" style="margin:0">' + (ppl.length ? '「' + esc(m[2]) + '」에 맞는 사람이 없습니다.' : (S.note.t.scope === 'proj' ? '이 계획을 함께 쓰는 사람이 없어 알릴 사람이 없습니다. 계획에 사람을 초대하면 @로 알릴 수 있습니다.' : '이 가계부를 함께 보는 사람이 없어 알릴 사람이 없습니다. 가족 · 모임 공간에 사람을 초대하면 @로 알릴 수 있습니다.')) + '</span>';
    box._inp = inp; if (!old) { var nb0 = inp.closest && inp.closest('.nbar'); if (nb0) nb0.insertAdjacentElement('beforebegin', box); else inp.insertAdjacentElement('afterend', box); }
  }
  /* 메신저 입력 줄: 글이 길어지면 칸이 늘고(4줄까지), 엔터는 보내기 · 쉬프트+엔터는 줄 바꿈 */
  document.addEventListener('input', function (e) { var t = e.target; if (t && t.id === 'nNew' && t.closest('.nbar')) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 120) + 'px'; } });
  document.addEventListener('keydown', function (e) { var t = e.target; if (!t || t.id !== 'nNew' || !t.closest('.nbar') || e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return; e.preventDefault(); var sb0 = t.closest('.nbar').querySelector('[data-nsend]'); if (sb0) sb0.click(); });
  document.addEventListener('input', function (e) { var t = e.target; if (t && (t.id === 'nNew' || (t.hasAttribute && t.hasAttribute('data-nreply')))) noteAtBox(t); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-nsug]'), box = document.getElementById('nSug');
    if (!b) { if (box && !(e.target.closest && e.target.closest('#nNew,[data-nreply],#nSug'))) box.remove(); return; }
    var inp = box && box._inp; if (!inp) return; var lb = b.getAttribute('data-nsug'), pos = inp.selectionStart == null ? inp.value.length : inp.selectionStart, before = inp.value.slice(0, pos).replace(/@([^\s@]*)$/, '@' + lb + ' ');
    inp.value = before + inp.value.slice(pos); box.remove();
    var ch = document.querySelector('[data-nmen]') && Array.prototype.filter.call(document.querySelectorAll('[data-nmen]'), function (c) { return c.textContent === '@' + lb; })[0]; if (ch) { ch.setAttribute('aria-pressed', 'true'); ch.classList.add('on'); }
    try { inp.focus(); inp.setSelectionRange(before.length, before.length); } catch (x) {}
  });
  async function noteSend(btn) {
    if (S.busy || !S.note) return; var t = S.note.t, pid = btn.getAttribute('data-nsend'), isNew = pid === 'new';
    var inp = $('nNew') && btn.closest && btn.closest('.nbar') ? $('nNew') : isNew ? $('nNew') : document.querySelector('[data-nreply="' + pid + '"]'), txt = String(inp && inp.value || '').trim();
    if (!txt) { toast('내용을 입력하시길 바랍니다'); return; }
    var men = (S.note.ppl || []).filter(function (p) { return txt.indexOf('@' + p.label) >= 0; }).map(function (p) { return p.id; });
    S.busy = true; btn.disabled = true;
    var r = await sb.rpc('ds_note_add', { p_scope: t.scope, p_owner: t.owner, p_profile: t.profile, p_record: t.rec, p_parent: isNew ? null : pid, p_body: txt, p_mentions: men, p_href: nHref(t) });
    S.busy = false; btn.disabled = false;
    if (r.error) { toast(/too_many/.test(r.error.message || '') ? '이 기록에는 더 남길 수 없습니다' : '남기지 못했습니다'); return; }
    toast(men.length ? men.length + '명에게 알림을 보냈습니다' : '남겼습니다'); await noteCounts(true); sheetNote(t.scope + '|' + (t.owner || '') + '|' + (t.profile || '') + '|' + t.rec); render();
  }
  async function noteResolve(btn) {
    if (S.busy || !S.note) return; var t = S.note.t; S.busy = true; btn.disabled = true;
    var r = await sb.rpc('ds_note_resolve', { p_id: btn.getAttribute('data-nres'), p_done: btn.getAttribute('data-ndone') === '1', p_href: nHref(t) });
    S.busy = false; if (r.error) { btn.disabled = false; toast('바꾸지 못했습니다'); return; }
    toast(btn.getAttribute('data-ndone') === '1' ? '해결로 표시했습니다' : '다시 열었습니다'); await noteCounts(true); sheetNote(t.scope + '|' + (t.owner || '') + '|' + (t.profile || '') + '|' + t.rec); render();
  }
  async function noteDel(btn) {
    if (!btn.getAttribute('data-sure')) { btn.setAttribute('data-sure', '1'); btn.textContent = '한 번 더 누르면 삭제'; return; }
    if (S.busy || !S.note) return; var t = S.note.t; S.busy = true;
    var r = await sb.rpc('ds_note_delete', { p_id: btn.getAttribute('data-ndel') }); S.busy = false;
    if (r.error) { toast('삭제하지 못했습니다'); return; } await noteCounts(true); sheetNote(t.scope + '|' + (t.owner || '') + '|' + (t.profile || '') + '|' + t.rec); render();
  }
  /* 장보기 · 할 일 목록(2026-11-27 대표 지시 「가족 공동 장보기 · 할 일 목록」): 계획 하나를 「목록」으로 씁니다.
     계획 줄 가운데 숨은 표식 줄(type 'note', note 'list:shop' | 'list:todo') 하나로 구분합니다 — 새 표 · 새 서버 함수 없음, 함께 쓰는 사람 · 권한 · 말풍선은 계획 그대로 */
  function listKind(pid) { var m = (X.items || []).filter(function (i) { return i.proj_id === pid && i.type === 'note' && /^list:(shop|todo)$/.test(i.note || ''); })[0]; return m ? m.note.slice(5) : ''; }
  function planTile(p) {
    var lk0 = listKind(p.id);
    if (lk0) { var li = planItems(p.id).filter(function (i) { return i.type === 'task'; }), ln = li.filter(function (i) { return !i.done; }).length;
      return '<button type="button" class="tile" data-plan="' + p.id + '">' + ring(PCT(li.length - ln, li.length), 48, 'var(--s-plan)', (lk0 === 'shop' ? '장보기 ' : '할 일 ') + '남은 ' + ln + '개') + '<span style="display:flex;flex-direction:column;min-width:0"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.title) + '</b><span class="sub">' + (lk0 === 'shop' ? '살 것 ' : '남은 일 ') + ln + '개</span></span></button>'; }
    var sp = planSpent(p.id), its = planItems(p.id).filter(function (i) { return i.type === 'task'; }), dn = its.filter(function (i) { return i.done; }).length, dd = p.due_on ? dayDiff(p.due_on) : null;
    var pc = p.budget ? PCT(sp, +p.budget) : PCT(dn, its.length);
    return '<button type="button" class="tile" data-plan="' + p.id + '"' + (evPlan(p) ? ' data-ev="1"' : '') + '>' + ring(pc, 48, 'var(--s-plan)', p.budget ? '예산 ' + pc + '퍼센트 사용' : '할 일 ' + pc + '퍼센트') + '<span style="display:flex;flex-direction:column;min-width:0"><b style="font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(p.title) + '</b><span class="sub">' + (dd != null ? (dd >= 0 ? 'D-' + dd : '경과') + ' · ' : '') + (p.budget ? '예산 ' + pc + '%' : '할 일 ' + dn + '/' + its.length) + '</span></span></button>';
  }

  /* ---------- 계획 함께하기(2026-11-20 대표 지시 「계획 함께 관리 · 계획 말풍선 구현」 — 서버 함수는 sql/1181 · 1183 그대로) ---------- */
  function finvBox() {
    var L = X.finv || []; if (!L.length) return '';
    return '<div class="card hl" style="gap:10px" data-ds-new="2026-11-20"><b style="font-size:15px">' + (L.every(function (x) { return x.kind === 'store'; }) ? '사업 공간 초대' : L.some(function (x) { return x.kind === 'store'; }) ? '공간 초대' : '공간 초대') + '</b>' + L.map(function (x) {
      return '<div style="display:flex;flex-direction:column;gap:6px"><span><b>' + esc(x.name || (x.kind === 'store' ? '사업 공간' : '함께 쓰는 공간')) + '</b>' + (x.kind === 'store' ? ' <span class="chip" style="background:var(--s-store-soft);color:var(--s-store)">사업</span>' : '') + '</span><span class="sub">' + esc(x.from || '구성원') + ' 님이 초대했습니다' + (x.at ? ' · ' + esc(String(x.at).slice(0, 10).replace(/-/g, '.')) : '') + '</span>'
        + '<div class="grid2"><button type="button" class="btn ghost" data-finv="' + esc(x.id) + '" data-ok="0">거절</button><button type="button" class="btn" style="background:var(--s-fam);color:var(--u-on)" data-finv="' + esc(x.id) + '" data-ok="1">수락</button></div></div>';
    }).join('') + '<span class="sub">수락하면 그 공간의 가계부를 함께 씁니다. 내 가계부는 「내 가계부에서 공유」로 고른 건만 올라갑니다.</span></div>';
  }
  async function finvAnswer(id, ok) {
    if (S.busy) return; S.busy = true;
    var r = await sb.rpc('biz_family_invite_answer', { p_id: id, p_yes: ok }); S.busy = false;
    if (r.error) { toast(/NOT_FOUND/.test(r.error.message || '') ? '이미 처리했거나 기간이 지난 초대입니다' : '처리하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); X.finv = (X.finv || []).filter(function (x) { return x.id !== id; }); return render(); }
    X.finv = (X.finv || []).filter(function (x) { return x.id !== id; });
    if (!ok) { render(); return toast('초대를 거절했습니다'); }
    await load(['biz']); var pid = r.data && r.data.profile, sp = pid ? spaces().filter(function (x) { return ledOf(x) === pid; })[0] : null;
    toast('공간에 참여했습니다'); if (sp) return setSpace(sp.kind, sp.id); render();
  }
  function pinvBox() {
    var L = X.pinv || []; if (!L.length) return '';
    return '<div class="card hl" style="gap:10px" data-ds-new="2026-11-20"><b style="font-size:15px">참여 요청된 계획</b>' + L.map(function (x) {
      return '<div style="display:flex;flex-direction:column;gap:6px"><span><b>' + esc(x.title) + '</b></span><span class="sub">' + esc(x.from) + ' 님이 초대했습니다 · ' + (x.role === 'view' ? '보기만' : '함께 수정') + (x.due_on ? ' · ' + esc(x.due_on) : '') + '</span>'
        + '<div class="grid2"><button type="button" class="btn ghost" data-pinv="' + esc(x.id) + '" data-ok="0">거절</button><button type="button" class="btn" style="background:var(--s-plan);color:var(--u-on)" data-pinv="' + esc(x.id) + '" data-ok="1">참여</button></div></div>';
    }).join('') + '<span class="sub">참여하면 그 계획의 할 일 · 지출 · 댓글을 함께 봅니다. 언제든 나갈 수 있습니다.</span></div>';
  }
  async function pinvAnswer(id, ok) {
    if (S.busy) return; S.busy = true;
    var r = await sb.rpc('ds_proj_invite_answer', { p_id: id, p_accept: ok }); S.busy = false;
    if (r.error) { toast('처리하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); return; }
    X.pinv = (X.pinv || []).filter(function (x) { return x.id !== id; });
    await load(['proj']); NOTE.proj = null; noteCounts(true);
    if (ok && r.data && r.data.proj_id && X.proj.some(function (x) { return x.id === r.data.proj_id; })) { S.plan = r.data.proj_id; go('plan'); toast('계획에 참여했습니다'); }
    else { render(); toast(ok ? '계획에 참여했습니다' : '거절했습니다'); }
  }
  function pmemLoad(pid, force) {
    S.PMEM = S.PMEM || {};
    if (S.PMEM[pid] && !force) return;
    S.PMEM[pid] = S.PMEM[pid] || { wait: 1 };
    sb.rpc('ds_proj_members_list', { p_proj: pid }).then(function (r) { S.PMEM[pid] = r.error || !r.data ? { err: 1 } : r.data; render(); if (pplOpen(pid)) sheetPlanPeople(pid); }, function () { S.PMEM[pid] = { err: 1 }; });
  }
  function pmemBox(p) {
    pmemLoad(p.id); var M = S.PMEM[p.id];
    if (!M || M.err) return '';
    if (M.wait) return '<div class="card"><b style="font-size:15px">참여자</b>' + (window.DS_LOADER ? DS_LOADER.lines(3) : '<span class="sub">불러오는 중입니다</span>') + '</div>';
    var own = M.me === 'owner', L = (M.members || []), mine = L.filter(function (m) { return m.self; })[0];
    var chip = function (name, sub) { return '<span class="chip" style="display:inline-flex;flex-direction:column;align-items:flex-start;gap:0;padding:8px 12px;background:var(--s-plan-soft);color:var(--u-ink)"><b style="font-size:14px">' + esc(name) + '</b><span class="sub" style="font-size:12px">' + sub + '</span></span>'; };
    return '<div class="card" style="gap:10px" data-ds-new="2026-11-20"><div class="row"><b style="font-size:15px">참여자</b>' + (own ? '<button type="button" class="lnk" data-ppeople="' + p.id + '">+ 참여자 추가</button>' : '') + '</div>'
      + '<div style="display:flex;flex-wrap:wrap;gap:8px">' + chip(M.owner + (own ? ' (나)' : ''), '만든 사람')
      + L.map(function (m) { return chip(m.name + (m.self ? ' (나)' : ''), m.status === 'pending' ? '답을 기다리는 중' : m.role === 'view' ? '보기만' : '함께 수정'); }).join('') + '</div>'
      + (L.length ? '<span class="sub">참여자는 이 계획의 할 일 · 지출 · 댓글을 함께 봅니다.</span>' : (own ? '<span class="sub">가족 · 모임처럼 함께 준비하는 사람을 부르면 할 일과 지출을 같이 챙길 수 있습니다.</span>' : ''))
      + (!own && mine ? '<button type="button" class="lnk" data-pleave="' + esc(mine.id) + '" style="align-self:flex-start;color:var(--u-mid)">이 계획에서 나가기</button>' : '') + '</div>';
  }
  function pplOpen(pid) { var w = $('sheetWrap'); return S.ppl === pid && w && !w.hidden && !!$('pplS'); }
  function sheetPlanPeople(pid) {
    S.ppl = pid; var M = (S.PMEM || {})[pid] || {}, L = M.members || [], inP = {};
    L.forEach(function (m) { if (m.uid) inP[m.uid] = 1; });
    if (!S.LINK) { S.LINK = []; sb.rpc('ds_link_list').then(function (r) { S.LINK = ((r && !r.error && r.data) || []).filter(function (x) { return x.status === 'accepted' && x.other_id; }).map(function (x) { return { id: x.other_id, name: x.name || '연결된 계정' }; }); if (pplOpen(pid)) sheetPlanPeople(pid); }, function () {}); }
    var cand = (S.LINK || []).filter(function (x) { return !inP[x.id]; }), own = M.me === 'owner';
    /* 2026-11-26 대표 「누가 연결된 거고 안 된 건지 모르겠다 — 직관적이지 않다」: 두 묶음을 「참여 중」 · 「아직 참여 안 함」으로 나누고,
       사람마다 동그라미 · 이름 · 상태 딱지(공통 DS_PEOPLE.row). 권한은 지금 값이 켜진 두 칸 단추로, 추가는 「+ 추가」 하나 → 누르면 권한 고르기 */
    var seg = function (m) { return '<span class="ppl-seg" role="group" aria-label="권한">' + [['view', '보기만'], ['edit', '함께 수정']].map(function (r) { var on = (m.role === 'view' ? 'view' : 'edit') === r[0]; return '<button type="button" class="pill' + (on ? ' on' : '') + '"' + (on ? ' aria-pressed="true" disabled' : ' data-prole="' + esc(m.id) + '" data-v="' + r[0] + '"') + '>' + r[1] + '</button>'; }).join('') + '</span>'; };
    var pr = function (o) { var r = o.right; o.right = ''; return '<div class="ppl-r">' + (window.DS_PEOPLE ? DS_PEOPLE.row(o) : '<div class="row"><b>' + esc(o.name) + '</b></div>') + (r ? '<div class="ppl-act">' + r + '</div>' : '') + '</div>'; };   /* 단추는 이름 아래 줄로(좁은 화면에서 이름이 세로로 깨지지 않게) */
    var inRows = (M.owner ? [pr({ name: M.owner, me: own, tag: '만든 사람', tone: 'acc' })] : []).concat(L.map(function (m) {
      var wait = m.status === 'pending';
      return pr({ name: m.name, me: !!m.self, tag: wait ? '답 기다리는 중' : '참여 중', tone: wait ? 'mid' : 'ok', sub: wait ? '' : (m.role === 'view' ? '보기만 합니다' : '할 일 · 지출을 함께 고칩니다'),
        right: own ? '<span style="display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end">' + (wait ? '' : seg(m)) + '<button type="button" class="pill" data-pout="' + esc(m.id) + '">' + (wait ? '초대 취소' : '빼기') + '</button></span>' : '' }); }));
    openSheet('<span class="grip"></span><div class="sh-h"><b>함께할 사람</b>' + XB + '</div>'
      + '<div class="card" id="pplS" style="gap:2px"><div class="row"><b style="font-size:15px">참여 중</b><span class="sub">' + inRows.length + '명</span></div>' + inRows.join('') + '</div>'
      + (own ? '<div class="card" style="gap:2px"><div class="row"><b style="font-size:15px">아직 참여 안 함</b><span class="sub">연결된 계정 ' + cand.length + '명</span></div>'
        + (!(S.LINK || []).length ? '<span class="sub">서로 연결한 계정이 아직 없습니다. <a href="/account.html#share" style="color:inherit;text-decoration:underline">내 계정 › 함께 쓰기</a>에서 먼저 연결하시길 바랍니다.</span>'
          : cand.length ? cand.map(function (x) { return pr({ name: x.name, tag: '참여 안 함', tone: 'mid', right: '<span class="ppl-add" style="display:flex;gap:6px"><button type="button" class="pill" data-paddask="' + esc(x.id) + '" style="font-weight:700">+ 추가</button></span>' }); }).join('')
          : '<span class="sub">연결된 계정은 모두 이 계획에 함께하고 있습니다.</span>') + '</div>' : ''));
  }
  async function pmemRun(q, okMsg, pid) {
    if (S.busy) return; S.busy = true; var r = await q; S.busy = false;
    if (r.error) { var m = String(r.error.message || ''); toast(/MEMBER_LIMIT/.test(m) ? '계획마다 10명까지 함께할 수 있습니다' : /RATE_LIMIT/.test(m) ? '오늘은 더 부를 수 없습니다. 내일 다시 해 주시길 바랍니다' : /INVALID_EMAIL/.test(m) ? '메일 주소를 다시 확인해 주시길 바랍니다' : /SELF/.test(m) ? '본인은 초대할 수 없습니다' : '처리하지 못했습니다'); return false; }
    toast(okMsg); if (pid) pmemLoad(pid, true); NOTE.proj = null; noteCounts(true); return true;
  }
  function plansBlock(sp) {
    var ps = plansOf(sp);
    if (OFF.plan && !ps.length) return pinvBox();   /* 새 계획 감춤(2026-11-28) — 계획 · 목록이 있는 회원만 이 칸이 보임, 장보기 목록은 「전체 기능 보기」에서 */
    return pinvBox() + '<div class="plansb" data-fold-label="계획" style="display:flex;flex-direction:column;gap:10px"><div class="row" style="margin-top:2px"><b style="font-size:15px">계획</b><span style="display:flex;gap:4px"><button type="button" class="lnk" data-newplan="shop" data-ds-new="2026-11-27">장보기 · 할 일</button>' + (OFF.plan ? '' : '<button type="button" class="lnk" data-newplan="1">새 계획</button>') + '</span></div>'
      + (ps.length ? '<div class="grid2">' + ps.slice(0, 6).map(planTile).join('') + '</div>' : '<span class="sub">이 공간의 계획이 없습니다.' + (OFF.plan ? '' : ' 「새 계획」으로 만들 수 있습니다.') + '</span>') + '</div>';
  }
  function giveTile() {
    var n = X.env.filter(function (r) { return r.event_date >= TODAY; }).length, b = giveBalance();
    return '<button type="button" class="tile" data-give="1"><span class="ic" style="background:var(--s-give-soft);color:var(--s-give)">' + X.env.length + '건</span><span style="display:flex;flex-direction:column"><b style="font-size:14.5px">주고받은 돈</b><span class="sub">' + (b.owe ? '갚을 금액 ' + W(b.owe) : b.get ? '받을 금액 ' + W(b.get) : n ? '다가오는 일 ' + n + '건' : '경조사 · 빌린 돈 등') + '</span></span></button>';
  }

