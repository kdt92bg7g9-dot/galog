/* Pet · 행동 기록 + 급여 기반 알러지 의심도 분석
   - 기록은 반려동물 프로필의 S.behaviors 에 저장(기존 스냅샷 동기화·함께 쓰기에 그대로 포함, 서버 구조 변경 없음).
   - 분석은 기기에서 계산하는 참고용 수치입니다. 진단이 아니고, 확률이 아니라 "의심도"입니다. */
(function () {
  var KINDS = [
    { k: '긁기', itch: true, parts: true }, { k: '핥기', itch: true, parts: true }, { k: '깨물기', itch: true, parts: true },
    { k: '문지르기', itch: true, parts: true, hint: '바닥·가구에 몸을 비빔' }, { k: '귀 털기', itch: true, parts: false },
    { k: '눈 비비기', itch: true, parts: false }, { k: '구토', itch: false, parts: false }, { k: '재채기·기침', itch: false, parts: false },
    /* 2026-11-26 대표 「발작 · 기절도 기록 — 병원 가기 전에 주기를 살펴볼 수 있게」: 이름은 순화한 말로. 진단하지 않고 기록된 사실(시각 · 걸린 시간 · 간격)만 보여 줌 */
    { k: '경련·쓰러짐', itch: false, parts: false, ep: true, hint: '몸이 굳거나 떨림 · 쓰러짐' }
  ];
  var DURS = ['1분 안', '1~3분', '3~5분', '5분 넘게', '잘 모름'];
  var EPK = '경련·쓰러짐';
  var PART_GROUPS = [
    ['머리', ['귀', '얼굴·눈', '입·턱']],
    ['몸', ['목', '가슴·배', '옆구리', '등']],
    ['다리', ['앞발', '뒷발', '겨드랑이', '사타구니', '생식기']],
    ['뒤쪽', ['엉덩이', '꼬리 뿌리']]
  ];
  var LEVELS = ['가벼움', '보통', '심함'];
  var DAY = 864e5;

  function list() { S.behaviors = S.behaviors || []; return S.behaviors; }
  function kindOf(k) { return KINDS.filter(function (x) { return x.k === k; })[0] || KINDS[0]; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(d) { return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function ago(ms) {
    var m = Math.round(ms / 60000);
    if (m < 1) return '방금'; if (m < 60) return m + '분 전';
    var h = Math.round(m / 60); if (h < 24) return h + '시간 전';
    return Math.round(h / 24) + '일 전';
  }
  function josa(w, a, b) { var c = String(w).charCodeAt(String(w).length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0) ? a : b; }
  function sameDay(a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  /* ---------------- 분석 ---------------- */
  function ownedKeys() {
    var o = {};
    try { petAllergens().forEach(function (n) { if (MEMBER_KEY[n]) o[MEMBER_KEY[n]] = true; }); } catch (e) {}
    return o;
  }
  function priorOf(k, owned) {
    if (owned[k]) return { p: 0.55, why: '등록한 알러지 성분' };
    var best = 0;
    Object.keys(owned).forEach(function (ok) { var c = CROSS[ok] && CROSS[ok][k]; if (c && c > best) best = c; });
    if (best) return { p: 0.15 + 0.3 * best, why: '등록한 알러지와 비슷한 반응 가능' };
    var a = ALLERGENS[k];
    return { p: a ? a.risk / 100 * 0.18 : 0.05, why: '알러지를 일으킬 수 있는 흔한 성분' };
  }
  function tw(h) {
    if (h < 0) return 0; if (h < 0.5) return 0.35; if (h < 6) return 1; if (h < 24) return 0.75; if (h < 48) return 0.45; if (h < 72) return 0.15; return 0;
  }
  var cache = { sig: '', foods: [] };
  function foods() {
    /* 기록을 고쳤을 때(시간·성분 수정)도 다시 계산하도록, 개수뿐 아니라 각 기록의 id·시각·이름·성분 글자 수까지 서명에 넣습니다 */
    var sg = 0; (S.logs || []).forEach(function (l) { sg = (sg * 31 + String(l.id).length + String(l.ts || '').length * 7 + new Date(l.ts).getTime() % 100003 + String(l.name || '').length * 13 + String(l.ingredients || '').length * 17 + String(l.type || '').length) % 2147483647; }); (S.foods || []).forEach(function (f) { sg = (sg * 31 + String(f.id || '').length + String(f.ingredients || '').length * 19) % 2147483647; });   /* 사료 성분이 바뀌면 다시 셈(2026-11-26) */
    var sig = (S.logs || []).length + ':' + sg + ':' + petAllergens().join(',') + ':' + JSON.stringify((S.pet && S.pet.allergyPct) || {});
    if (cache.sig === sig) return cache.foods;
    var out = [];
    (S.logs || []).forEach(function (l) {
      var t = new Date(l.ts).getTime(); if (!isFinite(t)) return;
      var text = ((typeof logIng === 'function' ? logIng(l) : l.ingredients) || '') + ',' + (l.name || '');
      var keys = {}, plain = {};
      try {
        tokenize(text).forEach(function (tk) {
          var n = norm(tk.raw), hy = /가수분해|hydrolyz/i.test(tk.raw);
          for (var k in ALLERGENS) { if (bestMatch(n, ALLERGENS[k].keys)) { keys[k] = true; if (!hy) plain[k] = true; } }
        });
      } catch (e) {}
      var hydro = {}; Object.keys(keys).forEach(function (k) { if (!plain[k]) hydro[k] = true; });
      out.push({ t: t, name: l.name || l.type || '급여', type: l.type || '', keys: Object.keys(keys), hydro: hydro });
    });
    out.sort(function (a, b) { return a.t - b.t; });
    cache = { sig: sig, foods: out };
    return out;
  }
  /* 지난 45일, 날 단위로 "그 성분이 든 급여가 오늘·어제 있었던 날"과 아닌 날의 반응 비율 비교 */
  function lift(owned) {
    var ev = list(), fd = foods(), res = {};
    if (!ev.length || !fd.length) return { by: res, n: ev.length, days: 0 };
    var now = new Date(); now.setHours(0, 0, 0, 0);
    var first = Math.min(ev.reduce(function (m, e) { return Math.min(m, new Date(e.ts).getTime()); }, Infinity), fd[0].t);
    var start = new Date(first); start.setHours(0, 0, 0, 0);
    var from = Math.max(start.getTime(), now.getTime() - 44 * DAY);
    var epDays = {}; ev.forEach(function (e) { epDays[dayKey(new Date(e.ts))] = true; });
    var exposed = {}; // key -> set of dayKeys (오늘 또는 전날 급여)
    fd.forEach(function (f) { f.keys.forEach(function (k) { var d0 = new Date(f.t); d0.setHours(0, 0, 0, 0); (exposed[k] = exposed[k] || {})[dayKey(d0)] = true; (exposed[k])[dayKey(new Date(d0.getTime() + DAY))] = true; }); });
    var days = [];
    for (var t = from; t <= now.getTime(); t += DAY) days.push(dayKey(new Date(t)));
    Object.keys(exposed).forEach(function (k) {
      var ne = 0, ee = 0, nn = 0, en = 0;
      days.forEach(function (d) { if (exposed[k][d]) { ne++; if (epDays[d]) ee++; } else { nn++; if (epDays[d]) en++; } });
      var pe = (ee + 0.5) / (ne + 1), pn = (en + 0.5) / (nn + 1);
      var enough = ne >= 3 && ev.length >= 3 && days.length >= 7;
      res[k] = { ne: ne, ee: ee, nn: nn, en: en, pe: pe, pn: pn, E: enough ? Math.max(0, Math.min(0.4, pe - pn)) : 0, enough: enough };
    });
    return { by: res, n: ev.length, days: days.length };
  }
  function analyzeEpisode(e, owned, L) {
    var t = new Date(e.ts).getTime(), cand = {};
    foods().forEach(function (f) {
      var h = (t - f.t) / 36e5, w = tw(h); if (w <= 0) return;
      f.keys.forEach(function (k) {
        var hy = !!(f.hydro && f.hydro[k]);
        /* 가수분해 원료만 먹은 경우는 반응 가능성을 낮춰 계산(0은 아님) */
        var ww = hy ? w * 0.6 : w;
        if (!cand[k] || ww > cand[k].w) cand[k] = { k: k, w: ww, food: f.name, h: h, hydro: hy };
      });
    });
    var out = Object.keys(cand).map(function (k) {
      var c = cand[k], pr = priorOf(k, owned), E = (L.by[k] && L.by[k].E) || 0;
      var s = 1 - (1 - pr.p * c.w) * (1 - E * Math.min(1, c.w + 0.25));
      return { key: k, label: ALLERGENS[k].label, pct: Math.round(Math.min(0.92, s) * 100), food: c.food, h: c.h, hydro: c.hydro, why: pr.why + (c.hydro ? ' · 가수분해 원료라 가능성은 낮아지지만 0은 아닙니다' : ''), lift: L.by[k] };
    }).sort(function (a, b) { return b.pct - a.pct; });
    return out;
  }
  function partHints(ev) {
    var cnt = {}; ev.forEach(function (e) { (e.parts || []).forEach(function (p) { cnt[p] = (cnt[p] || 0) + 1; }); });
    var has = function (a) { return a.filter(function (p) { return cnt[p]; }).length; };
    var tips = [];
    if (has(['앞발', '뒷발']) && has(['귀', '얼굴·눈'])) tips.push('발과 귀·얼굴을 함께 긁거나 핥는 패턴은 음식·환경 알러지에서 흔한 부위입니다.');
    else if (has(['앞발', '뒷발']) >= 1) tips.push('발을 자주 핥거나 긁는다면 음식·환경 알러지, 산책 후 이물질·습기도 함께 살펴보시길 바랍니다.');
    if (has(['귀']) && !has(['앞발', '뒷발'])) tips.push('귀를 자꾸 긁으면 귓속 염증(외이염)일 수 있습니다. 귀 안쪽 냄새와 분비물을 확인해 보시길 바랍니다.');
    if (has(['엉덩이', '꼬리 뿌리'])) tips.push('엉덩이·꼬리 뿌리는 벼룩 알러지나 항문낭 불편에서도 자주 나타납니다. 음식 외 원인도 확인해 보시길 바랍니다.');
    if (has(['겨드랑이', '사타구니', '가슴·배'])) tips.push('겨드랑이·사타구니·배는 피부가 얇아서 접촉·환경 알러지 반응이 먼저 보이는 부위입니다.');
    if (has(['생식기'])) tips.push('생식기를 자주 핥으면 피부 자극 외에 소변 쪽 불편일 수도 있습니다. 소변 색·횟수와 분비물을 함께 살펴보고, 계속되면 수의사와 상의해 보시길 바랍니다(참고).');
    return tips;
  }
  function analyze() {
    var ev = list().slice().sort(function (a, b) { return new Date(b.ts) - new Date(a.ts); });
    var owned = ownedKeys(), L = lift(owned);
    var latest = ev[0] || null;
    var recent = ev.filter(function (e) { return Date.now() - new Date(e.ts) < 3 * DAY; });
    var focus = latest && Date.now() - new Date(latest.ts) < 3 * DAY ? latest : null;
    var sus = focus ? analyzeEpisode(focus, owned, L) : [];
    // 최근 3일 모든 반응의 후보를 합산(같은 성분은 가장 높은 값)
    var merged = {};
    recent.forEach(function (e) { analyzeEpisode(e, owned, L).forEach(function (s) { if (!merged[s.key] || s.pct > merged[s.key].pct) merged[s.key] = s; }); });
    var agg = Object.keys(merged).map(function (k) { return merged[k]; }).sort(function (a, b) { return b.pct - a.pct; });
    return { ev: ev, owned: owned, L: L, focus: focus, suspects: sus, recentSuspects: agg, recentCount: recent.length };
  }

  /* ---------------- 홈 카드 ---------------- */
  /* 분석 한 줄(공통 모양): 이름 · % · ⓘ 가 한 줄, 그 아래 막대. 줄을 누르면 근거가 펼쳐집니다. 넓은 화면에서는 2열. */
  function arow(label, sub, pct, col, detail, right, base) {
    /* 색만으로 구분하지 않게 「높음·주의·보통」 글자를 함께 붙입니다. base(전체 평균 %)가 있으면 막대 위에 기준선을 긋습니다. */
    var lv = /signal|d4472a/i.test(col) ? 'hi' : /C2600F/i.test(col) ? 'mid' : 'ok', lvT = { hi: '높음', mid: '주의', ok: '보통' }[lv];
    var head = '<span class="ar-l"><b>' + label + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (right ? '' : '<em class="ar-lv ' + lv + '">' + lvT + '</em>') + '<span class="ar-p ' + lv + '">' + (right || (pct + '%')) + '</span>' + (detail ? '<i class="ar-i" aria-hidden="true">i</i>' : '');
    var barH = '<span class="ar-b"><u class="' + lv + '" style="width:' + Math.max(0, Math.min(100, pct)) + '%"></u>' + (base != null ? '<s style="left:' + Math.max(0, Math.min(100, base)) + '%" title="전체 평균 ' + base + '%"></s>' : '') + '</span>';
    return detail ? '<details class="ar"><summary><span class="ar-h">' + head + '</span>' + barH + '</summary><div class="ar-d">' + detail + '</div></details>'
      : '<div class="ar"><span class="ar-h">' + head + '</span>' + barH + '</div>';
  }
  function anote(short, long) { return '<details class="ar-note"><summary><span>' + short + '</span><i class="ar-i" aria-hidden="true">i</i></summary><div>' + long + '</div></details>'; }

  function homeCard() {
    var a = analyze(), ev = a.ev;
    var week = ev.filter(function (e) { return Date.now() - new Date(e.ts) < 7 * DAY; });
    var h = '<div class="sec-head"><h2 data-fold-label="행동 분석">행동 기록 · 알러지 분석</h2><span class="rule"></span><span class="side"><button class="linkbtn" data-bh="open">＋ 행동 기록</button></span></div><div class="card" style="padding:16px 18px">' + (cycleRow() ? cycleRow().replace('margin-top:10px', 'margin:0 0 12px') : '');
    if (!ev.length) {
      return h + '<div class="empty" style="padding:18px"><p>긁거나 핥는 모습을 보면 버튼 한 번으로 시간을 남겨 두시길 바랍니다.<br>급여 기록과 함께 보고 어떤 성분이 의심되는지 알려 드립니다.</p>' +
        '<button class="btn btn-primary btn-sm" style="margin-top:10px" data-bh="open">행동 기록하기</button></div></div>';
    }
    var byKind = {}; week.forEach(function (e) { byKind[e.kind] = (byKind[e.kind] || 0) + 1; });
    h += '<div class="tiny muted" style="margin-bottom:8px">최근 7일 ' + week.length + '건 · ' + Object.keys(byKind).map(function (k) { return esc(k) + ' ' + byKind[k]; }).join(' · ') + '</div>';
    var f = a.focus;
    if (f) {
      var d = new Date(f.ts), dayLabel = sameDay(d, new Date()) ? '오늘' : ago(Date.now() - d);
      h += '<div style="font-size:14px;font-weight:600;letter-spacing:-.02em">' + dayLabel + ' ' + clock(d) + ' · ' + esc(f.kind) + ((f.parts || []).length ? ' (' + esc(f.parts.join('·')) + ')' : '') + '</div>';
      var s = a.suspects;
      if (s.length) {
        var top = s[0], foodTxt = esc(top.food) + ' ' + (top.h < 1 ? '방금' : Math.round(top.h) + '시간 전') + ' 급여';
        h += '<p style="margin:8px 0 10px;font-size:13px;line-height:1.65">' + foodTxt + '가 있어 <b>' + esc(top.label) + '</b>' + josa(top.label, '이', '가') + ' ' + esc(f.kind) + josa(f.kind, '과', '와') + ' 관련됐을 가능성이 <b>약 ' + top.pct + '%</b>로 나왔습니다.</p>';
        var s4 = s.slice(0, 4), oneFood = s4.every(function (x) { return x.food === s4[0].food; });
        /* 모두 같은 사료면 이름을 줄마다 되풀이하지 않습니다(위 문장에 이미 있음) */
        h += '<div class="ars">' + s4.map(function (x) {
          return arow(esc(x.label), oneFood && s4.length > 1 ? '' : esc(x.food), x.pct, x.pct >= 50 ? 'var(--signal,#d4472a)' : x.pct >= 25 ? '#C2600F' : 'var(--ok,#2f8f5f)', x.why ? esc(x.why) : '');
        }).join('') + '</div>';
      } else {
        h += '<p style="margin:8px 0;font-size:13px;line-height:1.65">이 반응 전 72시간 안에 알러지 후보 성분이 든 급여 기록이 없습니다. 빠뜨린 급여가 있다면 성분까지 추가해 주시길 바랍니다. 더 정확해집니다. 기록이 맞다면 건조함·벼룩·산책 환경 등 음식 말고 다른 원인도 살펴보시길 바랍니다.</p>';
      }
    } else {
      h += '<p style="font-size:13px;line-height:1.65;margin:4px 0">최근 3일 안에 새 행동 기록이 없습니다. 마지막 기록은 ' + ago(Date.now() - new Date(ev[0].ts)) + '입니다.</p>';
    }
    // 누적 패턴
    var pat = Object.keys(a.L.by).map(function (k) { var x = a.L.by[k]; return x.enough && x.pe - x.pn >= 0.2 ? { k: k, x: x } : null; }).filter(Boolean).sort(function (p, q) { return (q.x.pe - q.x.pn) - (p.x.pe - p.x.pn); }).slice(0, 2);
    if (pat.length) {
      h += '<div class="alert" style="margin:12px 0 0"><span class="ai">i</span><div>' + pat.map(function (p) {
        return '<b>' + esc(ALLERGENS[p.k].label) + '</b> 급여 후(당일·다음날)에는 반응이 있던 날이 ' + Math.round(p.x.pe * 100) + '%, 급여하지 않은 날은 ' + Math.round(p.x.pn * 100) + '%였습니다.';
      }).join('<br>') + '</div></div>';
    } else if (!a.L.days || a.L.n < 3) {
      h += '<p class="tiny muted" style="margin-top:10px">행동 기록이 3건 이상, 기록 기간이 7일 이상 쌓이면 성분별 패턴 비교도 보여 드립니다.</p>';
    }
    var tips = partHints(week);
    if (tips.length) h += '<p class="tiny" style="margin-top:10px;line-height:1.6">' + tips.map(esc).join('<br>') + '</p>';
    h += '<div class="row" style="gap:8px;margin-top:12px"><button class="btn btn-line btn-sm" data-bh="detail">분석 자세히</button><button class="btn btn-line btn-sm" data-bh="history">기록 보기</button></div>';
    h += anote('참고용 의심도 · 진단이 아닙니다', '급여·성분 기록과 행동 시각만으로 계산해서 벼룩·환경·피부 질환 등 다른 원인은 반영되지 않습니다. 증상이 심하거나 반복되면 수의사와 상담해 주시길 바랍니다.') + '</div>';
    return h;
  }

  /* 기록 화면용: 한 번 누르면 즉시 저장되는 행동 버튼 줄 + 오늘 기록 */
  function quickRow() {
    var today = list().filter(function (e) { return sameDay(new Date(e.ts), new Date()); }).sort(function (a, b) { return new Date(b.ts) - new Date(a.ts); });
    var h = '<div class="card card-pad" style="padding:14px 18px;margin-bottom:16px"><div style="display:flex;align-items:baseline;justify-content:space-between;gap:8px"><b style="font-size:14px">행동 기록</b><span class="tiny muted">누르면 지금 시각으로 바로 저장</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px">' +
      KINDS.map(function (x) { return '<button type="button" class="btn btn-line" style="min-height:44px" data-bh="kind" data-k="' + esc(x.k) + '">' + esc(x.k) + '</button>'; }).join('') + '</div>' + cycleRow();
    if (today.length) {
      h += '<div class="tiny muted" style="margin-top:12px">오늘 ' + today.length + '건</div>' + today.slice(0, 5).map(function (e) {
        return '<div style="font-size:12.5px;margin-top:4px">' + clock(new Date(e.ts)) + ' · ' + esc(e.kind) + ((e.parts || []).length ? ' · ' + esc(e.parts.join('·')) : '') + '</div>';
      }).join('') + '<div class="row" style="gap:8px;margin-top:10px"><button class="linkbtn" data-bh="history">전체 기록 보기</button><button class="linkbtn" data-bh="detail">알러지 분석</button></div>';
    }
    return h + '</div>';
  }

  /* ---------------- 기록 시트 ---------------- */
  var cur = null; // 방금 저장한 기록 id
  function chip(label, on, attrs) { return '<button type="button" class="btn btn-sm ' + (on ? 'btn-primary' : 'btn-line') + '" ' + attrs + '>' + label + '</button>'; }
  function kindSheet() {
    cur = null;
    openSheet('<div class="sheet-grab"></div><div class="sheet-head"><div class="t">지금 무엇을 합니까?</div><button class="icon-btn" style="margin-left:auto" data-act="close-sheet">✕</button></div>' +
      '<div class="sheet-body" style="padding-bottom:18px"><p class="tiny muted" style="margin:0 0 10px">누르면 바로 지금 시각으로 저장됩니다. 부위는 다음 화면에서 선택할 수 있습니다.</p><div class="quick-grid">' +
      KINDS.map(function (x) { return '<button class="qbtn" data-bh="kind" data-k="' + esc(x.k) + '"><div class="t">' + esc(x.k) + '</div><div class="d">' + (x.hint || (x.parts ? '탭하면 바로 기록' : '탭하면 바로 기록')) + '</div></button>'; }).join('') + '</div></div>');
  }
  function detailSheet() {
    var r = list().filter(function (x) { return x.id === cur; })[0]; if (!r) return kindSheet();
    var K = kindOf(r.kind), d = new Date(r.ts);
    var h = '<div class="sheet-grab"></div><div class="sheet-head"><div class="t">' + esc(r.kind) + ' 기록했습니다 · ' + clock(d) + '</div><button class="icon-btn" style="margin-left:auto" data-bh="done">✕</button></div><div class="sheet-body" style="padding-bottom:18px">';
    if (K.parts) {
      h += '<div class="tiny muted" style="margin-bottom:6px">어느 부위입니까? (여러 곳 선택 가능)</div>';
      PART_GROUPS.forEach(function (g) {
        h += '<div class="tiny" style="margin:8px 0 4px;color:var(--ink-3)">' + g[0] + '</div><div style="display:flex;flex-wrap:wrap;gap:6px">' +
          g[1].map(function (p) { return chip(p, (r.parts || []).indexOf(p) >= 0, 'data-bh="part" data-p="' + p + '"'); }).join('') + '</div>';
      });
    }
    if (K.ep) {
      h += '<div class="alert" style="margin:0 0 10px"><span class="ai">!</span><div>길게 이어지거나 짧은 사이에 되풀이되면 바로 동물병원에 연락하시길 바랍니다. 가능하면 그 모습을 영상으로 남겨 두시면 진료 때 도움이 됩니다.</div></div>';
      h += '<div class="tiny" style="margin:4px 0 4px;color:var(--ink-3)">얼마나 이어졌습니까?</div><div style="display:flex;flex-wrap:wrap;gap:6px">' + DURS.map(function (x) { return chip(x, r.dur === x, 'data-bh="dur" data-v="' + x + '"'); }).join('') + '</div>';
    }
    h += '<div class="tiny" style="margin:12px 0 4px;color:var(--ink-3)">정도</div><div style="display:flex;gap:6px">' + LEVELS.map(function (l) { return chip(l, (r.level || '보통') === l, 'data-bh="level" data-l="' + l + '"'); }).join('') + '</div>';
    h += '<div class="tiny" style="margin:12px 0 4px;color:var(--ink-3)">시각이 달랐다면</div><div style="display:flex;flex-wrap:wrap;gap:6px">' +
      [[10, '10분 전'], [30, '30분 전'], [60, '1시간 전'], [180, '3시간 전']].map(function (m) { return chip(m[1], false, 'data-bh="shift" data-m="' + m[0] + '"'); }).join('') + '</div>';
    h += '<input class="input" id="bhNote" style="margin-top:12px" maxlength="80" placeholder="' + (K.ep ? '메모 (선택) 예: 깬 뒤 잠시 비틀거림' : '메모 (선택) 예: 산책 다녀온 직후') + '" value="' + esc(r.note || '') + '">';
    h += '<div class="row" style="gap:8px;margin-top:14px"><button class="btn btn-primary" style="flex:1" data-bh="done">완료</button><button class="btn btn-line" data-bh="cancel">기록 취소</button></div></div>';
    openSheet(h);
  }
  function rec() { return list().filter(function (x) { return x.id === cur; })[0]; }

  /* ---------------- 경련·쓰러짐 주기(병원 가기 전에 보는 화면) ---------------- */
  function eps() { return list().filter(function (x) { return x.kind === EPK; }).slice().sort(function (a, b) { return new Date(a.ts) - new Date(b.ts); }); }
  function cycleStat() {
    var L = eps(); if (!L.length) return null;
    var gaps = []; for (var i = 1; i < L.length; i++) gaps.push((new Date(L[i].ts) - new Date(L[i - 1].ts)) / DAY);
    var now = Date.now(), last = new Date(L[L.length - 1].ts).getTime();
    var avg = gaps.length ? gaps.reduce(function (a, b) { return a + b; }, 0) / gaps.length : null;
    return { L: L, gaps: gaps, n: L.length, lastAgo: (now - last) / DAY, avg: avg, min: gaps.length ? Math.min.apply(null, gaps) : null,
      d30: L.filter(function (e) { return now - new Date(e.ts) < 30 * DAY; }).length, d90: L.filter(function (e) { return now - new Date(e.ts) < 90 * DAY; }).length };
  }
  function dnum(x) { return x < 1 ? Math.max(1, Math.round(x * 24)) + '시간' : (Math.round(x * 10) / 10).toString().replace(/\.0$/, '') + '일'; }
  function ymd(d) { return d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate(); }
  function cycleText() {
    var c = cycleStat(), nm = (window.S && S.profile && S.profile.name) || '';
    if (!c) return '';
    var t = [(nm ? nm + ' · ' : '') + '경련·쓰러짐 기록 ' + c.n + '회', '최근 30일 ' + c.d30 + '회 · 90일 ' + c.d90 + '회' + (c.avg != null ? ' · 평균 간격 ' + dnum(c.avg) + ' · 가장 짧은 간격 ' + dnum(c.min) : ''), ''];
    c.L.slice().reverse().forEach(function (e, i, R) { var d = new Date(e.ts), prev = R[i + 1]; t.push(ymd(d) + ' ' + clock(d) + (e.dur ? ' · ' + e.dur : '') + (e.level ? ' · ' + e.level : '') + (prev ? ' · 앞 기록에서 ' + dnum((d - new Date(prev.ts)) / DAY) : '') + (e.note ? ' · ' + e.note : '')); });
    t.push('', '보호자가 남긴 기록을 모은 것입니다. 진단이 아닙니다.');
    return t.join('\n');
  }
  function cycleModal() {
    var c = cycleStat();
    if (!c) return openModal('<div class="m-head"><div><h3>경련·쓰러짐 주기</h3></div><button class="icon-btn x" data-act="close-modal">✕</button></div><div class="m-body"><div class="empty"><p>아직 기록이 없습니다. 「경련·쓰러짐」을 기록하면 간격이 여기에 모입니다.</p></div></div>');
    var now = Date.now(), W = 90, dots = '';
    c.L.forEach(function (e) { var ago = (now - new Date(e.ts)) / DAY; if (ago <= W) dots += '<i style="position:absolute;top:50%;left:' + Math.min(97, Math.max(3, 100 - ago / W * 100)).toFixed(1) + '%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:var(--u-acc)"></i>'; });
    var tile = function (v, l) { return '<div style="flex:1;min-width:0;padding:10px 6px;border-radius:12px;background:var(--u-soft);text-align:center"><div style="font-size:18px;font-weight:800">' + v + '</div><div class="tiny muted">' + l + '</div></div>'; };
    var rows = c.L.slice().reverse().map(function (e, i, R) {
      var d = new Date(e.ts), prev = R[i + 1], g = prev ? (d - new Date(prev.ts)) / DAY : null;
      return '<div class="act-row" style="padding:10px 14px"><div style="flex:1;min-width:0"><div style="font-weight:700;font-size:13.5px">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + clock(d) + (e.dur ? ' · ' + esc(e.dur) : '') + '</div>'
        + '<div class="tiny muted">' + (g != null ? '앞 기록에서 ' + dnum(g) : '첫 기록') + (e.level ? ' · ' + esc(e.level) : '') + (e.note ? ' · ' + esc(e.note) : '') + '</div></div></div>';
    }).join('');
    openModal('<div class="m-head"><div><h3>경련·쓰러짐 주기</h3><div class="s">기록 ' + c.n + '회 · 마지막 ' + dnum(c.lastAgo) + ' 전</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div><div class="m-body">'
      + '<div style="display:flex;gap:8px">' + tile(c.d30 + '회', '최근 30일') + tile(c.d90 + '회', '최근 90일') + tile(c.avg != null ? dnum(c.avg) : '—', '평균 간격') + tile(c.min != null ? dnum(c.min) : '—', '가장 짧은 간격') + '</div>'
      + '<div class="tiny muted" style="margin:14px 0 6px">최근 90일</div><div style="position:relative;height:22px;border-radius:999px;background:var(--u-soft)">' + dots + '</div><div class="tiny muted" style="display:flex;justify-content:space-between;margin-top:4px"><span>90일 전</span><span>오늘</span></div>'
      + '<div class="card" style="margin-top:12px">' + rows + '</div>'
      + '<button class="btn btn-primary btn-block" style="margin-top:12px" data-bh="cyclecopy">병원에 보여 줄 요약 복사</button>'
      + '<p class="tiny muted" style="margin-top:8px;line-height:1.6">보호자가 남긴 기록을 모아 보여 드립니다. 진단이 아니며, 간격이 짧아지거나 길게 이어지면 동물병원에 문의하시길 권합니다.</p></div>');
  }
  function cycleRow() {
    var c = cycleStat(); if (!c) return '';
    return '<button type="button" class="act-row" data-bh="cycle" style="width:100%;margin-top:10px;padding:10px 12px;border:1px solid var(--u-hair);border-radius:12px;background:none;text-align:left;color:inherit"><div style="flex:1"><b style="font-size:13.5px">경련·쓰러짐 ' + c.n + '회</b><div class="tiny muted">마지막 ' + dnum(c.lastAgo) + ' 전' + (c.avg != null ? ' · 평균 ' + dnum(c.avg) + ' 간격' : '') + '</div></div><span aria-hidden="true">›</span></button>';
  }

  function historyModal() {
    var ev = list().slice().sort(function (a, b) { return new Date(b.ts) - new Date(a.ts); }).slice(0, 60);
    openModal('<div class="m-head"><div><h3>행동 기록</h3><div class="s">최근 ' + ev.length + '건</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div><div class="m-body">' +
      (ev.length ? '<div class="card">' + ev.map(function (e) {
        var d = new Date(e.ts);
        return '<div class="act-row" style="padding:10px 14px"><div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13.5px">' + esc(e.kind) + ((e.parts || []).length ? ' · ' + esc(e.parts.join('·')) : '') + (e.dur ? ' · ' + esc(e.dur) : '') + ' <span class="tag n">' + esc(e.level || '보통') + '</span></div>' +
          '<div class="tiny muted">' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + clock(d) + (e.note ? ' · ' + esc(e.note) : '') + '</div></div><button class="wk-btn del" data-bh="del" data-id="' + e.id + '">✕</button></div>';
      }).join('') + '</div>' : '<div class="empty"><p>아직 기록이 없습니다.</p></div>') + '</div>');
  }
  function detailModal() {
    var a = analyze(), by = a.L.by;
    var keys = Object.keys(by).filter(function (k) { return by[k].ne > 0; }).sort(function (p, q) { return (by[q].pe - by[q].pn) - (by[p].pe - by[p].pn); });
    var body = '<p class="tiny muted" style="line-height:1.6">지난 45일 동안 각 성분이 든 걸 먹은 날(당일·다음날)과 안 먹은 날의 반응 비율을 비교합니다. 기록이 적으면 참고하기 어려워 「데이터 부족」으로 보여 드립니다. 현재 행동 기록 ' + a.L.n + '건, 비교 가능 기간 ' + a.L.days + '일.</p>';
    body += keys.length ? '<div class="card" style="margin-top:8px">' + keys.map(function (k) {
      var x = by[k];
      return '<div class="act-row" style="padding:10px 14px"><div style="flex:1"><div style="font-weight:600;font-size:13.5px">' + esc(ALLERGENS[k].label) + (a.owned[k] ? ' <span class="tag r">등록 알러지</span>' : '') + '</div>' +
        '<div class="tiny muted">급여한 날 ' + x.ne + '일 중 반응 ' + x.ee + '일(' + Math.round(x.pe * 100) + '%) · 급여 안 한 날 ' + x.nn + '일 중 ' + x.en + '일(' + Math.round(x.pn * 100) + '%)</div></div>' +
        '<span class="tag ' + (!x.enough ? 'n' : x.pe - x.pn >= 0.2 ? 'r' : 'g') + '">' + (!x.enough ? '데이터 부족' : x.pe - x.pn >= 0.2 ? '의심' : '뚜렷하지 않음') + '</span></div>';
    }).join('') + '</div>' : '<div class="empty"><p>급여 기록에 성분(또는 알러지 성분 이름)이 있어야 비교할 수 있습니다.</p></div>';
    openModal('<div class="m-head"><div><h3>알러지 의심도 분석</h3><div class="s">행동 기록 × 급여 성분</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div><div class="m-body">' + body + '</div>');
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-bh]'); if (!el) return;
    var a = el.dataset.bh;
    if (a === 'open') { kindSheet(); }
    else if (a === 'kind') {
      var K = kindOf(el.dataset.k);
      var r = { id: uid(), ts: new Date().toISOString(), kind: K.k, parts: [], level: '보통', note: '', by: (S.user && S.user.name) || '나' };
      list().push(r); cur = r.id;
      if (K.parts || K.ep) detailSheet(); else { closeSheet(); render(); toast(K.k + ' 기록했습니다 · ' + clock(new Date())); }
      if (K.parts || K.ep) render();
    }
    else if (a === 'part') { var r1 = rec(); if (!r1) return; var p = el.dataset.p; r1.parts = r1.parts || []; var i = r1.parts.indexOf(p); if (i >= 0) r1.parts.splice(i, 1); else r1.parts.push(p); detailSheet(); }
    else if (a === 'dur') { var rd = rec(); if (rd) { rd.dur = rd.dur === el.dataset.v ? '' : el.dataset.v; detailSheet(); } }
    else if (a === 'cycle') cycleModal();
    else if (a === 'cyclecopy') { var tx = cycleText(); try { navigator.clipboard.writeText(tx).then(function () { toast('요약을 복사했습니다'); }, function () { window.prompt('아래 글을 복사하시길 바랍니다', tx); }); } catch (e2) { window.prompt('아래 글을 복사하시길 바랍니다', tx); } }
    else if (a === 'level') { var r2 = rec(); if (r2) { r2.level = el.dataset.l; detailSheet(); } }
    else if (a === 'shift') { var r3 = rec(); if (r3) { r3.ts = new Date(Date.now() - Number(el.dataset.m) * 60000).toISOString(); detailSheet(); } }
    else if (a === 'done') { var r4 = rec(); if (r4) { var n = document.getElementById('bhNote'); if (n) r4.note = n.value.trim(); } closeSheet(); cur = null; render(); toast('행동 기록을 저장했습니다'); }
    else if (a === 'cancel') { S.behaviors = list().filter(function (x) { return x.id !== cur; }); cur = null; closeSheet(); render(); toast('기록을 취소했습니다'); }
    else if (a === 'del') { if (window.confirm('이 기록을 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) { S.behaviors = list().filter(function (x) { return x.id !== el.dataset.id; }); historyModal(); render(); } }
    else if (a === 'history') historyModal();
    else if (a === 'detail') detailModal();
  });

  /* 홈 「한 줄로 바로 적기」(2026-11-15): 「리즈 얼굴 긁음」처럼 적으면 같은 기록 버튼을 누른 것과 똑같이 지금 시각으로 남기고,
     부위·정도·시각을 미리 고른 채 상세 창을 엽니다. 이용자는 「완료」 또는 「기록 취소」를 누릅니다. */
  function start(kind, parts, level, minsAgo) {
    var K = kindOf(kind); if (!K || K.k !== kind) return false;
    var r = { id: uid(), ts: new Date(Date.now() - (Number(minsAgo) > 0 ? Number(minsAgo) * 60000 : 0)).toISOString(), kind: K.k, parts: K.parts ? (parts || []).filter(function (p) { return PART_GROUPS.some(function (g) { return g[1].indexOf(p) >= 0; }); }) : [], level: LEVELS.indexOf(level) >= 0 ? level : '보통', note: '', by: (S.user && S.user.name) || '나' };
    list().push(r); cur = r.id; render(); detailSheet(); return true;
  }
  window.PetBehavior = { cycle: cycleModal, cycleRow: cycleRow, cycleStat: cycleStat, open: kindSheet, start: start, quickRow: quickRow, homeCard: homeCard, analyze: analyze, _tw: tw, _foods: foods };
})();
