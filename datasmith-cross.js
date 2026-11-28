/* 서비스 넘나들기 · 주간 요약(2026-11-21 대표 지시 「5, 6 다 해 줘」) — 공통 틀 /datasmith-signals.js 위에서 돕니다.
   - 가계부 · 반려동물 · 태아 · 영유아 화면이 열릴 때마다 각자 「하루 요약」(숫자 몇 개)을 이 기기에만 남깁니다(localStorage ds.cross.v1, 최근 130일).
     서버로 보내지 않고, 원래 기록은 읽기만 합니다. 진료 내용 · 증상 이름 · 메모 같은 글은 남기지 않고 횟수 · 금액 · 있었다/없었다만 남깁니다.
   - 이 파일은 그 요약을 한 사람의 하루로 묶어 봅니다:
     ① 반려동물 병원 기록(비용 있음)이 있는데 그 무렵 가계부에 반려동물 · 의료 지출이 없으면 가계부에도 남기기를 권함
     ② 함께 나타난 조합 — 반려동물 · 육아의 하루 특징 ↔ 가계부 「평소보다 많이 쓴 날」(DSInsight 「비교적 뚜렷」만)
     ③ 주간 요약 — 새 주에 처음 열 때 지난주(월~일) 기록을 모아 한 번(기기 안 알림 + 다음 접속 창 + 보고서 카드)
   - 각 서비스 화면의 신호 카드 · 창에 함께 섞여 나옵니다(DS_SIGNALS.collect). 말투는 기록된 사실 + 「함께 나타났습니다」만.
   - 새 서비스가 하루 요약을 남기려면 DS_CROSS.put(서비스, 아이디, {name, days:{'YYYY-MM-DD':{…}}}) 를 부르고 아래 KEYS 에 칸 뜻을 적습니다. */
(function () {
  if (window.DS_CROSS) return;
  var KEY = 'ds.cross.v1', DAY = 864e5, KEEP = 130, FRESH = 14;
  /* 하루 요약 칸(scripts/check-signals.js 가 서비스 쪽 put 과 맞는지 봅니다) */
  var KEYS = {
    ledger: { s: '지출 합계', p: '반려동물 지출', h: '의료 · 건강 지출', b: '육아 지출' },
    pet: { w: '산책 분', wn: '산책 횟수', v: '병원 기록 횟수', vc: '병원 비용', sy: '무른 변 · 구토 기록', n: '기록 건수' },
    baby: { f: '수유 횟수', sl: '잠 시간', cl: '병원 · 진료 기록', hot: '38℃ 이상 체온 기록', mh: '엄마 몸 상태 힘듦', n: '기록 건수' }
  };
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function md(d) { return +d.slice(5, 7) + '.' + +d.slice(8, 10); }
  function W(n) { return window.DS_LANG === 'en' ? '₩' + Math.round(n).toLocaleString('en-US') : Math.round(n).toLocaleString('ko-KR') + '원'; }   /* 영어판은 ₩ 앞(2026-11-25) */
  function put(svc, id, rec) {
    try {
      var o = load(), cut = dk(Date.now() - KEEP * DAY), days = {};
      Object.keys(rec.days || {}).forEach(function (d) { if (d >= cut) days[d] = rec.days[d]; });
      o[svc] = o[svc] || {}; var pv = o[svc][id || 'me'] || {}; o[svc][id || 'me'] = { name: rec.name || '', kind: rec.kind || '', at: Date.now(), days: days, todo: pv.todo, hb: pv.hb, pic: pv.pic, ps: pv.ps, lp: pv.lp, ls: pv.ls, lpd: pv.lpd, own: rec.own != null ? rec.own : pv.own, lab: rec.lab || pv.lab || '' };
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch (e) {}
  }
  /* 오늘 남은 할 일(2026-11-26 대표 「왜 투약 같은 건 홈 해야 할 일에 없어」): 종류별 남은 개수만(약 이름 · 글 없음). 가계부 홈 「해야 할 일」이 읽습니다. */
  function todo(svc, id, t) { try { var o = load(); o[svc] = o[svc] || {}; var r = o[svc][id || 'me'] = o[svc][id || 'me'] || { name: '', days: {} }; if (t && t.name) r.name = t.name; r.todo = { d: t.d, left: t.left || {}, at: Date.now() }; if (!r.at) r.at = Date.now(); localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  /* 건강 일정 · 사진(2026-11-27 대표 지시 「가족 건강 · 예방접종 수첩」 「조부모 보기 모드」) — 이 기기에만, 홈의 가족 건강 수첩 · 가족 소식(/datasmith-family.js)이 읽습니다.
     hb: 다가오는 건강 일정 [{ d:'YYYY-MM-DD'(또는 기간 끝 e), k:'vax'|'check'|'visit'|'med', t:'접종 이름 · 「영유아 건강검진 3차」처럼 짧은 이름' }] — 진료 내용 · 증상 · 약 이름은 넣지 않습니다.
     pic: 프로필 사진 작은 그림(96px), lp: 최근 사진(일기 등) 작은 그림(480px) + lpd 날짜. 원본이 같으면 다시 만들지 않습니다(ps · ls 표식). */
  function hb(svc, id, list, name) { try { var o = load(); o[svc] = o[svc] || {}; var r = o[svc][id || 'me'] = o[svc][id || 'me'] || { name: '', days: {} }; if (name) r.name = String(name).slice(0, 30); if (!r.at) r.at = Date.now(); r.hbAt = Date.now(); r.hb = (list || []).filter(function (x) { return x && /^\d{4}-\d{2}-\d{2}$/.test(x.d || ''); }).slice(0, 12).map(function (x) { return { d: x.d, e: x.e || '', k: x.k || 'etc', t: String(x.t || '').slice(0, 40) }; }); localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function sig(src) { src = String(src || ''); return src ? src.length + ':' + src.slice(-32) : ''; }
  function shrink(src, w, q) {
    return new Promise(function (ok) {
      try { var im = new Image(); im.onload = function () { try { var r = Math.min(1, w / Math.max(im.naturalWidth || w, 1)), cw = Math.max(1, Math.round((im.naturalWidth || w) * r)), ch = Math.max(1, Math.round((im.naturalHeight || w) * r)), c = document.createElement('canvas'); c.width = cw; c.height = ch; c.getContext('2d').drawImage(im, 0, 0, cw, ch); ok(c.toDataURL('image/jpeg', q)); } catch (e) { ok(''); } }; im.onerror = function () { ok(''); }; im.src = src; } catch (e) { ok(''); }
    });
  }
  function pics(svc, id, P) {
    P = P || {}; id = id || 'me';
    var o0 = load(), r0 = ((o0[svc] || {})[id]) || {}, jobs = [];
    var a = sig(P.pic), b = sig(P.lp);
    if (a !== (r0.ps || '')) jobs.push(a ? shrink(P.pic, 96, 0.72).then(function (u) { return ['pic', u, 'ps', a]; }) : Promise.resolve(['pic', '', 'ps', '']));
    if (b !== (r0.ls || '') || (P.lpd || '') !== (r0.lpd || '')) jobs.push(b ? shrink(P.lp, 480, 0.7).then(function (u) { return ['lp', u, 'ls', b]; }) : Promise.resolve(['lp', '', 'ls', '']));
    if (!jobs.length) return;
    Promise.all(jobs).then(function (L) { try { var o = load(); o[svc] = o[svc] || {}; var r = o[svc][id] = o[svc][id] || { name: '', days: {} }; L.forEach(function (x) { r[x[0]] = x[1]; r[x[2]] = x[3]; }); r.lpd = P.lpd || ''; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} });
  }
  function all() { return load(); }
  /* 지운 아이 · 기록장은 요약에서도 뺌(2026-11-27 대표 「내가 지운 애들 프로필까지 뜬다」): 그 서비스에 지금 있는 id 만 남김 */
  function keep(svc, ids) { try { if (!Array.isArray(ids) || !ids.length) return; var o = load(), m = o[svc]; if (!m) return; var ch = false; Object.keys(m).forEach(function (id) { if (ids.indexOf(id) < 0) { delete m[id]; ch = true; } }); if (ch) localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function drop(svc, id) { try { var o = load(); if (o[svc] && o[svc][id]) { delete o[svc][id]; localStorage.setItem(KEY, JSON.stringify(o)); } } catch (e) {} }
  function fresh(r) { return r && r.at && Date.now() - r.at < FRESH * DAY; }
  function list(o, svc) { var m = o[svc] || {}; return Object.keys(m).map(function (k) { var r = m[k]; r.id = k; return r; }).filter(fresh); }
  /* 지금 화면 기준의 다른 서비스 주소(배포 때 /pet/ · /baby/ 는 새 주소로 바로 갑니다) */
  var HREF = { ledger: '/ledger/', pet: '/pet/', baby: '/baby/' };

  function rules() {
    var o = load(), out = [], now = Date.now();
    var led = (o.ledger && fresh(o.ledger.me)) ? o.ledger.me : null, pets = list(o, 'pet'), kids = list(o, 'baby');
    function add(x) { x.svc = x.svc || 'os'; x.key = 'cross:' + x.key; x.href = x.href || location.pathname; out.push(x); }
    function ledSum(d0, d1, k) { if (!led) return 0; var s = 0; Object.keys(led.days).forEach(function (d) { if (d >= d0 && d <= d1) s += +(led.days[d][k] || 0); }); return s; }
    function shift(d, n) { return dk(new Date(d + 'T12:00:00').getTime() + n * DAY); }

    /* ① 반려동물 병원비 → 가계부(최근 10일, 가계부 요약이 그날 뒤에 만들어졌을 때만) */
    if (led) pets.forEach(function (p) {
      Object.keys(p.days).filter(function (d) { return d >= dk(now - 10 * DAY) && +p.days[d].vc > 0; }).forEach(function (d) {
        var end2 = new Date(shift(d, 2) + 'T23:59:59').getTime(); if (now < end2 || led.at < end2) return;   /* 병원 간 날부터 이틀은 기다림 — 가계부에 늦게 넣을 수 있음(2026-11-21 점검) */
        if (ledSum(shift(d, -2), shift(d, 2), 'p') + ledSum(shift(d, -2), shift(d, 2), 'h') > 0) return;
        add({ key: 'vetcost:' + p.id + ':' + d, type: 'cross.vetcost', kind: 'watch', level: 'n', notify: true, who: p.name || '반려동물',
          title: md(d) + ' 병원 기록에 비용 ' + W(p.days[d].vc) + '이 있는데, 그 무렵 가계부에는 반려동물 · 의료 지출 기록이 없습니다.',
          body: '가계부에도 남겨 두시면 한 달 반려동물 비용을 함께 볼 수 있습니다. 이미 다른 분류나 가족 · 사업 공간에 기록하셨다면 지나치셔도 됩니다.',
          act: [{ label: '가계부 열기', href: HREF.ledger }] });
      });
    });

    /* ② 함께 나타난 조합 — 반려동물 · 육아 하루 특징 ↔ 가계부 「평소보다 많이 쓴 날」(최근 120일, 지출 있는 날 30일 이상) */
    var I = window.DSInsight;
    if (I && led && (pets.length || kids.length)) {
      var from = dk(now - 120 * DAY), sums = [];
      Object.keys(led.days).forEach(function (d) { if (d >= from && led.days[d].s > 0) sums.push(led.days[d].s); });
      if (sums.length >= 30) {
        var hi = I.quant(sums, 0.75), days = {}, meta = {}, sl = {};
        kids.forEach(function (k) { var v = Object.keys(k.days).map(function (d) { return +k.days[d].sl || 0; }).filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; }); sl[k.id] = v.length >= 14 ? v[Math.floor(v.length / 2)] : 0; });
        function feat(d, k, label) { meta[k] = meta[k] || { label: label }; days[d].f[k] = true; }
        for (var t = new Date(from + 'T12:00:00').getTime(); t <= now; t += DAY) {
          var d = dk(t); days[d] = { f: {}, o: {} };
          pets.forEach(function (p) { var x = p.days[d]; if (!x) return; var nm = p.name || '반려동물';
            if (+x.v > 0) feat(d, 'pv:' + p.id, nm + ' 병원 간 날');
            if (+x.n > 0 && !(+x.wn > 0)) feat(d, 'pw0:' + p.id, nm + ' 산책 기록이 없던 날');
            if (+x.w >= 60) feat(d, 'pwl:' + p.id, nm + ' 산책 60분 넘은 날');
            if (+x.sy > 0) feat(d, 'psy:' + p.id, nm + ' 무른 변 · 구토 기록이 있던 날'); });
          kids.forEach(function (k) { var x = k.days[d]; if (!x) return; var nm = k.name || '아기';
            if (+x.cl > 0) feat(d, 'bc:' + k.id, nm + ' 병원 · 진료 기록이 있던 날');
            if (sl[k.id] && +x.sl > 0 && x.sl < sl[k.id] * 0.8) feat(d, 'bs:' + k.id, nm + ' 잠이 평소보다 짧았던 날');
            if (+x.mh > 0) feat(d, 'mh:' + k.id, '엄마 몸 상태에 힘듦 · 증상을 기록한 날'); });
          if (led.days[d] && led.days[d].s >= hi) days[d].o.big = true;
        }
        try {
          var R = I.analyze(days, meta, { outcomes: { big: { label: '가계부에 평소보다 많이 쓴 날', lag: 0 } } });
          (R.rows || []).filter(function (r) { return r.level === 2; }).slice(0, 1).forEach(function (r) {
            add({ key: 'combo:' + r.labels.join('+'), type: 'cross.combo', kind: 'combo', level: 'n', notify: true, who: '서비스 넘나들기',
              title: '「' + r.labels.join(' + ') + '」에는 가계부에 평소보다 많이 쓴 날이 ' + Math.round(r.ra * 100) + '% 함께 나타났습니다(그렇지 않은 날은 ' + Math.round(r.rb * 100) + '%).',
              body: '돌봄과 가계부 기록을 함께 본 것입니다. 함께 나타난 것일 뿐 원인으로 볼 수는 없습니다. 「평소보다 많이 쓴 날」은 최근 120일 하루 지출 가운데 위쪽 25%(' + W(hi) + ' 이상)입니다.',
              ev: [I.sentence(r)], act: [{ label: '가계부 보기', href: HREF.ledger }],
              stat: { a: r.ra, b: r.rb, la: '「' + r.labels.join(' + ') + '」인 날', lb: '그렇지 않은 날' } });
          });
        } catch (e) {}
      }
    }

    /* ③ 주간 요약 — 지난주 월~일 */
    var td = new Date(); td.setHours(12, 0, 0, 0); var mon = new Date(td.getTime() - ((td.getDay() + 6) % 7) * DAY);
    var w0 = dk(mon.getTime() - 7 * DAY), w1 = dk(mon.getTime() - DAY), p0 = dk(mon.getTime() - 14 * DAY), p1 = dk(mon.getTime() - 8 * DAY), lines = [], tag = [];
    function inW(rdays, fn) { var n = 0, s = 0, on = 0; Object.keys(rdays).forEach(function (d) { if (d >= w0 && d <= w1) { var x = rdays[d]; if (+x.n > 0) on++; var v = fn(x); n += v[0] || 0; s += v[1] || 0; } }); return { n: n, s: s, on: on }; }
    if (led && led.at >= new Date(w1 + 'T23:59:59').getTime()) {
      var a = ledSum(w0, w1, 's'), b = ledSum(p0, p1, 's');
      if (a > 0 || b > 0) tag.push('ledger'), lines.push('가계부: 지출 기록 합계 ' + W(a) + (b > 0 ? '(그 전 주 ' + W(b) + ')' : ''));
    }
    pets.forEach(function (p) {
      var r = inW(p.days, function (x) { return [+x.wn || 0, +x.w || 0]; }), v = inW(p.days, function (x) { return [+x.v || 0, 0]; });
      if (r.on) tag.push('pet'), lines.push((p.name || '반려동물') + ': 기록한 날 ' + r.on + '일 · 산책 ' + r.n + '번' + (r.s ? ' ' + Math.round(r.s) + '분' : '') + (v.n ? ' · 병원 기록 ' + v.n + '번' : ''));
    });
    kids.forEach(function (k) {
      var f = inW(k.days, function (x) { return [+x.f || 0, 0]; }), s = inW(k.days, function (x) { return [+x.sl > 0 ? 1 : 0, +x.sl || 0]; });
      if (!f.on) return;
      tag.push('baby'), lines.push((k.name || (k.kind === 'preg' ? '예비 엄마' : '아기')) + ': 기록한 날 ' + f.on + '일' + (f.n ? ' · 수유 하루 평균 ' + (Math.round(f.n / f.on * 10) / 10) + '번' : '') + (s.n ? ' · 잠 기록한 날 평균 ' + (Math.round(s.s / s.n * 10) / 10) + '시간' : ''));
    });
    if (lines.length > 1) {   /* 지금 보는 화면의 대상을 먼저(2026-11-29 — 반려동물 화면 첫 줄이 가계부이던 것) */
      var here = /\/(pet|care\/pet)\//.test(location.pathname) ? 'pet' : /\/(baby|care\/baby)\//.test(location.pathname) ? 'baby' : 'ledger';
      var ord = lines.map(function (l, i) { return [tag[i] === here ? 0 : 1, i, l]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      lines = ord.map(function (x) { return x[2]; });
    }
    if (lines.length) add({ key: 'weekly:' + w0, type: 'cross.weekly', kind: 'trend', level: 'n', notify: true, who: '주간 요약',
      title: '지난주(' + md(w0) + '~' + md(w1) + ') 기록을 모았습니다.', body: lines[0] + (lines.length > 1 ? ' 외 ' + (lines.length - 1) + '가지 — 근거 보기에서 모두 볼 수 있습니다.' : ''),
      ev: lines.concat(['기록한 것만 모았습니다. 빠지거나 늦게 넣은 기록이 있으면 실제와 다를 수 있습니다.']), act: [] });
    return out;
  }
  window.DS_CROSS = { put: put, keep: keep, todo: todo, drop: drop, rules: rules, KEYS: KEYS, dk: dk, hb: hb, pics: pics, all: all, fresh: fresh };
  if (window.DS_SIGNALS && window.DS_SIGNALS.register) window.DS_SIGNALS.register('cross', rules);
})();
