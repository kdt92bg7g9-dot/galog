/* 육아 · 예비 엄마 · 기록 신호(2026-11-21 대표 지시 「엄마가 몸 상태가 안 좋다고 며칠 기록하면 병원에 한 번 가 볼 것을 권하는 식으로」) — 공통 틀 /datasmith-signals.js
   - 이 기기 안에서만 계산하고 이 기기 안 알림함에만 둡니다(태아 · 영유아 기록은 건강정보라 서버로 보내지 않음).
   - 기록된 사실만 말하고 「진료를 받아 보시길 권합니다」로 맺습니다. 진단 · 약의 양 · 간격은 말하지 않습니다.
   - 숫자 기준을 쓰는 것은 생후 3개월 미만 아기의 38.0℃ 이상 기록 하나뿐입니다(국가건강정보포털 「소아 발열」 · 대한소아청소년과학회 안내에 널리 실린 기준 — 2026-11-21 확인, 법률 · 의료 검토 필요).
   - 기록이 적은 기간(최근 7일 중 기록한 날 3일 미만)에는 「평소와 견줌」을 하지 않습니다. 기록이 빠졌을 수 있다는 말을 함께 붙입니다. */
(function () {
  if (!window.DS_SIGNALS) return;
  /* COVER: 태아 · 영유아 기록 종류(baby/app.js TYPES)를 어디에 쓰는지 — 새 종류를 더하면 여기에도 넣어야 scripts/check-signals.js 를 통과합니다(대표 지시 「기능이 추가돼도 분석에 자동으로」). '-:이유' 는 지금 쓰지 않는 까닭 */
  var COVER = { sc: '-:특별한 돌봄 — 2026-11-29 꺼짐, 남은 기록은 목록만', breast: '수유 흐름(횟수)', bottle: '분유 양 흐름', pump: '-:엄마 유축 양 — 아기 흐름에 섞지 않음', solid: '수유 흐름(횟수)', diaper: '기저귀 흐름', sleep: '잠 흐름', temp: '열 기록', med: '-:약의 양 · 간격은 말하지 않음', clinic: '병원 기록 단추(이어 하기)',
    vax: '-:접종 일정은 계산하지 않음(예방접종도우미 안내)', grow: '-:성장은 영유아 건강검진에서', diary: '-:일기 글은 읽지 않음', body: '엄마 몸 상태 · 증상', kick: '-:태동 세기는 대표 지시로 뺌', visit: '다음 진료일',
    bump: '-:사진', scan: '-:사진', contr: '-:진통 재기는 대표 지시로 뺌', mom: '엄마 몸 상태 · 증상 · 우울함' };
  window.DS_BABY_COVER = COVER;

  var H = 36e5, DAY = 864e5;
  function B() { return window.DS_BABY; }
  function evs(type) { var b = B(); return b && b.ev ? b.ev().filter(function (e) { return !type || e.type === type; }) : []; }
  function kid() { var b = B(); return b && b.cur ? b.cur() : null; }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function md(t) { var d = new Date(t); return (d.getMonth() + 1) + '.' + d.getDate(); }
  function days(list) { var o = {}; list.forEach(function (e) { o[dk(e.t)] = 1; }); return Object.keys(o).length; }
  function eul(w) { var c = String(w).charCodeAt(String(w).length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '을' : '를'; }
  function q(v) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-q', v); b.style.display = 'none'; document.body.appendChild(b); try { b.click(); } finally { b.remove(); } }
  function tab(v) { var b = document.querySelector('#tabs [data-tab="' + v + '"]'); if (b) b.click(); }
  var REPORT = { label: '근거 기록 보기', run: function () { tab('report'); } };
  function cal(t) { return { label: '캘린더에서 일정 잡기', href: '/ledger/?go=cal' + (t ? '&day=' + new Date(t).toISOString().slice(0, 10) : '') }; }

  function rules() {
    var k = kid(); if (!k) return [];
    var out = [], now = Date.now(), who = k.name || (k.kind === 'preg' ? '예비 엄마' : '아기');
    function add(o) { o.svc = 'pet'; o.who = o.who || who; o.key = 'baby:' + k.id + ':' + o.key; o.href = location.pathname; out.push(o); }
    var all = evs(), recent = all.filter(function (e) { return e.t >= now - 7 * DAY; }), enough = days(recent) >= 3;
    if (window.DS_CROSS) {   /* 서비스 넘나들기 · 주간 요약용 하루 요약(이 기기에만, 횟수 · 시간 · 있었다/없었다만 — 증상 이름 · 내용은 남기지 않음) */
      var cd = {}, CK = window.DS_CROSS.dk;
      all.forEach(function (e) { if (!isFinite(e.t)) return; var d = CK(e.t), x = cd[d] = cd[d] || { n: 0 }; x.n++;
        if (/^(breast|bottle|pump|solid)$/.test(e.type)) x.f = (x.f || 0) + 1;
        if (e.type === 'sleep' && e.end > e.t) x.sl = Math.round(((x.sl || 0) + (e.end - e.t) / 36e5) * 10) / 10;
        if (e.type === 'clinic' || e.type === 'visit') x.cl = 1;
        if (e.type === 'temp' && +e.c >= 38) x.hot = 1;
        if ((e.type === 'body' || e.type === 'mom') && (e.mood === '힘듦' || (e.sym && e.sym.length))) x.mh = 1; });
      window.DS_CROSS.put('baby', k.id, { name: who, kind: k.kind, days: cd, lab: k.kind === 'preg' ? (k.who === 'dad' ? '예비 아빠' : '예비 엄마') : '아기' });
    }

    /* 엄마 몸 상태(예비 엄마 「몸 상태」 · 출산 뒤 「엄마」 기록): 7일 안 서로 다른 3일 이상 「힘듦」 또는 증상 */
    var mb = all.filter(function (e) { return (e.type === 'body' || e.type === 'mom') && e.t >= now - 7 * DAY && (e.mood === '힘듦' || (e.sym && e.sym.length)); });
    if (days(mb) >= 3) add({ key: 'mom:' + dk(Math.max.apply(null, mb.map(function (e) { return e.t; }))), who: k.kind === 'preg' ? who : '엄마', type: 'baby.mom', kind: 'watch', level: 'a', notify: true,
      title: '최근 7일 가운데 ' + days(mb) + '일, 몸 상태가 힘들거나 불편한 점을 기록하셨습니다.', body: '이어진다면 다니는 병원에서 진료를 받아 보시길 권합니다.',
      ev: mb.slice().sort(function (a, b) { return b.t - a.t; }).slice(0, 6).map(function (e) { return md(e.t) + ' ' + [e.mood === '힘듦' ? '기분 힘듦' : '', (e.sym || []).join(' · ')].filter(Boolean).join(' · '); }),
      act: [{ label: k.kind === 'preg' ? '진료 기록 남기기' : '병원 기록 남기기', run: function () { q(k.kind === 'preg' ? 'visit' : 'clinic'); } }, cal(now)] });
    /* 같은 증상이 7일 안 3일 이상 */
    var symDays = {}; all.forEach(function (e) { if ((e.type === 'body' || e.type === 'mom') && e.t >= now - 7 * DAY) (e.sym || []).forEach(function (s) { (symDays[s] = symDays[s] || {})[dk(e.t)] = 1; }); });
    var blue0 = all.filter(function (e) { return e.type === 'mom' && e.t >= now - 14 * DAY && (e.sym || []).indexOf('우울함') >= 0; });
    Object.keys(symDays).forEach(function (s) { var n = Object.keys(symDays[s]).length; if (s === '우울함' && days(blue0) >= 3) return;   /* 아래 「우울함」 안내와 겹치지 않게(2026-11-29) */ if (n >= 3) add({ key: 'sym:' + s + ':' + dk(now), who: k.kind === 'preg' ? who : '엄마', type: 'baby.mom', kind: 'watch', level: 'n', notify: false,
      title: '「' + s + '」' + eul(s) + ' 최근 7일 가운데 ' + n + '일 기록하셨습니다.', body: '진료 때 이 기록을 보여 주시면 도움이 될 수 있습니다.', act: [REPORT] }); });
    /* 출산 뒤 「우울함」을 14일 안 3일 이상 */
    var blue = all.filter(function (e) { return e.type === 'mom' && e.t >= now - 14 * DAY && (e.sym || []).indexOf('우울함') >= 0; });
    if (days(blue) >= 3) add({ key: 'blue:' + dk(now), who: '엄마', type: 'baby.mom', kind: 'watch', level: 'a', notify: true,
      title: '최근 2주 동안 「우울함」을 ' + days(blue) + '일 기록하셨습니다.', body: '혼자 견디지 마시고, 다니는 병원이나 가까운 보건소 · 상담 기관과 이야기해 보시길 권합니다.', act: [cal(now)] });

    if (k.kind === 'preg') {
      /* 다음 진료일이 3일 안 */
      var nx = evs('visit').map(function (e) { return e.next; }).filter(function (d) { return d && /^\d{4}-\d{2}-\d{2}$/.test(d); }).map(function (d) { return new Date(d + 'T09:00:00').getTime(); })
        .filter(function (t) { return t >= now - 12 * H && t <= now + 3 * DAY; }).sort()[0];
      if (nx) add({ key: 'next:' + dk(nx), type: 'baby.next', kind: 'trend', level: 'n', notify: true,
        title: '다음 진료일이 ' + md(nx) + '입니다.', body: '물어볼 것과 최근 몸 상태 기록을 미리 챙겨 두시길 권합니다.', act: [cal(nx), REPORT] });
      return out;
    }

    /* 아기 체온 — 생후 3개월 미만 38.0℃ 이상(24시간 안) */
    var ageDays = k.birth ? Math.floor((now - new Date(k.birth + 'T12:00:00').getTime()) / DAY) : null;
    var hot = evs('temp').filter(function (e) { return +e.c >= 38 && e.t >= now - 24 * H; });
    if (ageDays != null && ageDays < 91 && hot.length) add({ key: 'fever3m:' + dk(Math.max.apply(null, hot.map(function (e) { return e.t; }))), pri: 2, type: 'baby.fever', kind: 'watch', level: 'a', notify: true,
      title: '생후 3개월이 안 된 아기의 체온을 38.0℃ 이상(' + Math.max.apply(null, hot.map(function (e) { return +e.c; })) + '℃)으로 기록하셨습니다.', body: '이 시기에는 바로 진료를 받으시길 권합니다. 밤이면 응급실에 문의하시길 바랍니다.',
      ev: hot.map(function (e) { return md(e.t) + ' ' + new Date(e.t).toTimeString().slice(0, 5) + ' ' + e.c + '℃'; }), act: [{ label: '병원 기록 남기기', run: function () { q('clinic'); } }] });
    /* 38.0℃ 이상 기록이 서로 다른 날 2일 이상(최근 3일) */
    var hot3 = evs('temp').filter(function (e) { return +e.c >= 38 && e.t >= now - 3 * DAY; });
    if (days(hot3) >= 2) add({ key: 'fever2d:' + dk(now), type: 'baby.fever', kind: 'watch', level: 'a', notify: true,
      title: '최근 3일 가운데 ' + days(hot3) + '일, 체온을 38.0℃ 이상으로 기록하셨습니다.', body: '열이 이틀 넘게 이어진다면 진료를 받아 보시길 권합니다.',
      ev: hot3.slice().sort(function (a, b) { return b.t - a.t; }).slice(0, 6).map(function (e) { return md(e.t) + ' ' + e.c + '℃'; }), act: [{ label: '병원 기록 남기기', run: function () { q('clinic'); } }, cal(now)] });

    /* 공개 자료 기준과 견줌(2026-11-29 대표 — /datasmith-refs.js: 나이별 권장 수면 · 몸무게 기준 분유 양) */
    try { if (window.DS_REFS) DS_REFS.baby(k, evs).forEach(function (x) { x.act = [REPORT]; add(x); }); } catch (e) {}
    if (!enough) return out;   /* 기록이 적으면 평소와 견주지 않음 */
    function per(type, from, to, val) { var o = {}; evs(type).forEach(function (e) { if (e.t >= from && e.t < to && !e.run) o[dk(e.t)] = (o[dk(e.t)] || 0) + (val ? val(e) : 1); }); var ks = Object.keys(o); return { n: ks.length, avg: ks.length ? ks.reduce(function (a, x) { return a + o[x]; }, 0) / ks.length : 0, last: o[dk(now - DAY)] }; }
    /* 기저귀: 어제 하루가 지난 7일 평균의 절반 아래 */
    var cnt = function (from, to) { return evs('diaper').filter(function (e) { return e.t > from && e.t <= to; }).length; };
    var dpY = cnt(now - 2 * DAY, now - DAY), dpAvg = cnt(now - 8 * DAY, now - DAY) / 7, dpDays = per('diaper', now - 8 * DAY, now - DAY).n;
    if (dpDays >= 5 && dpAvg >= 4 && dpY < dpAvg / 2) add({ key: 'diaper:' + dk(now), type: 'baby.diaper', kind: 'trend', level: 'n', notify: false,
      title: '하루 전(24시간) 기저귀 기록이 ' + dpY + '번으로, 그 전 7일 하루 평균(' + Math.round(dpAvg * 10) / 10 + '번)보다 적었습니다.', body: '기록이 빠졌을 수도 있습니다. 소변이 눈에 띄게 줄었다면 병원에 문의해 보시길 권합니다.', act: [REPORT] });
    /* 수유 횟수(모유 · 분유 · 이유식): 하루 전(24시간)이 그 전 7일 하루 평균의 절반 아래 */
    var fc = function (from, to) { return evs().filter(function (e) { return /^(breast|bottle|solid)$/.test(e.type) && !e.run && e.t > from && e.t <= to; }).length; };
    var fY = fc(now - 2 * DAY, now - DAY), fAvg = fc(now - 8 * DAY, now - DAY) / 7;
    if (fAvg >= 4 && fY < fAvg / 2) add({ key: 'feeds:' + dk(now), type: 'baby.feed', kind: 'trend', level: 'n', notify: false,
      title: '하루 전(24시간) 수유 기록이 ' + fY + '번으로, 그 전 7일 하루 평균(' + Math.round(fAvg * 10) / 10 + '번)보다 적었습니다.', body: '기록이 빠졌을 수도 있습니다. 잘 먹지 않는 모습이 이어진다면 병원에 문의해 보시길 권합니다.', act: [REPORT] });
    /* 수면: 최근 3일 하루 평균이 그 전 14일 평균의 70% 아래 */
    var slv = function (e) { return ((e.end || e.t) - e.t) / H; };
    var s3 = per('sleep', now - 3 * DAY, now, slv), s14 = per('sleep', now - 17 * DAY, now - 3 * DAY, slv);
    if (s3.n >= 2 && s14.n >= 5 && s14.avg > 0 && s3.avg < s14.avg * 0.7) add({ key: 'sleep:' + dk(now), type: 'baby.sleep', kind: 'trend', level: 'n', notify: false,
      title: '최근 3일 잠 기록이 하루 평균 ' + Math.round(s3.avg * 10) / 10 + '시간으로, 그 전 2주(' + Math.round(s14.avg * 10) / 10 + '시간)보다 짧았습니다.', body: '기록이 빠졌을 수도 있습니다. 아기마다 달라질 수 있으니 이어진다면 진료 때 여쭤 보시길 권합니다.', act: [REPORT] });
    /* 분유 · 유축 양: 최근 2일 하루 평균이 그 전 7일의 60% 아래 */
    var mlv = function (e) { return +e.ml || 0; };
    var b2 = per('bottle', now - 2 * DAY, now, mlv), b7 = per('bottle', now - 9 * DAY, now - 2 * DAY, mlv);
    if (b2.n >= 2 && b7.n >= 5 && b7.avg >= 200 && b2.avg < b7.avg * 0.6) add({ key: 'bottle:' + dk(now), type: 'baby.feed', kind: 'trend', level: 'n', notify: false,
      title: '최근 2일 분유 기록이 하루 평균 ' + Math.round(b2.avg) + 'ml로, 그 전 7일(' + Math.round(b7.avg) + 'ml)보다 적었습니다.', body: '기록이 빠졌을 수도 있습니다. 잘 먹지 않는 모습이 이어진다면 병원에 문의해 보시길 권합니다.', act: [REPORT] });
    return out;
  }
  /* 지병과 기록(2026-11-27 대표 「육아도 없으면 로직 추가」 — /datasmith-conditions.js 'child'): 아기 기록장에서 고른 지병과 관련된 기록 흐름만 참고로 */
  function condData() {
    var R = { weight: [], fever: [], sleep: [] };
    evs('grow').forEach(function (e) { if (+e.kg > 0) R.weight.push({ t: e.t, v: +e.kg }); });
    evs('temp').forEach(function (e) { if (+e.c >= 38) R.fever.push(e.t); });
    R.med = { plan: 0, days: {} };
    return R;
  }
  function condRes() { var k = kid(); return k && k.kind !== 'preg' && window.DS_COND && (k.conds || []).length ? DS_COND.analyze('child', k.conds, condData(), k.name) : null; }
  window.DS_BABY_COND = { res: condRes, html: function () { var r = condRes(); return r ? DS_COND.cardHtml(r, 'child') : ''; } };
  var rules0 = rules; rules = function () { var out = rules0() || [], k = kid(), r = condRes(); if (r && k) r.sig.forEach(function (x) { x.svc = 'pet'; x.who = k.name; x.key = 'baby:' + k.id + ':' + x.key; x.href = location.pathname; x.act = [REPORT]; out.push(x); }); return out; };
  window.DS_SIGNALS.register('baby', rules);
  window.DS_SIGNALS.start('baby', {
    ready: function () { var b = B(); return !!(b && b.ready() && b.has()); },
    report: function () { tab('report'); setTimeout(function () { var c = document.querySelector('.sg-card'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 300); }
  });
})();
