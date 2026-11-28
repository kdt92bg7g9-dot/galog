/* 돌봄 반려동물 · 기록 신호(2026-11-21 대표 지시) — 공통 틀은 /datasmith-signals.js
   - 살펴볼 신호(watch): 횟수 · 기간 규칙(통계가 아님). 기록된 사실만 말하고 「이어진다면 동물병원에 문의해 보시길 권합니다」로 맺습니다.
   - 흐름(trend): 이 아이의 평소(지난 기록)와 견줘 달라진 것.
   - 함께 나타난 조합(combo): 공통 엔진(DSInsight · pet/js/insight.js)의 「비교적 뚜렷」 결과만.
   - 진단 · 원인 · 약 이름 권유는 하지 않습니다. 지금 고른 아이의 기록만 봅니다(이 기기 안에서 계산). */
(function () {
  if (!window.DS_SIGNALS) return;
  var DAY = 864e5;
  function A(k) { return (typeof S !== 'undefined' && S && Array.isArray(S[k])) ? S[k] : []; }
  function T(x) { var t = new Date(x).getTime(); return isFinite(t) ? t : NaN; }
  function since(days) { return Date.now() - days * DAY; }
  function md(t) { var d = new Date(t); return (d.getMonth() + 1) + '.' + d.getDate(); }
  function mdk(t) { var d = new Date(t); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }   /* 문장 속 날짜(숫자와 붙어 읽히지 않게 — 2026-11-29) */
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function name() { try { return (S.pet && S.pet.name) || '우리 아이'; } catch (e) { return '우리 아이'; } }
  function pid() { try { return S.activePetId || (S.pet && S.pet.id) || 'p'; } catch (e) { return 'p'; } }
  function act(a, v) { var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-act', a); if (v) b.setAttribute('data-v', v); b.style.display = 'none'; document.body.appendChild(b); try { b.click(); } finally { b.remove(); } }
  var VET = { label: '병원 기록 남기기', run: function () { act('route', 'visits'); } };
  var CAL = { label: '캘린더에서 일정 잡기', href: '/ledger/?go=cal' };
  function report(k) { return { label: '근거 기록 보기', run: function () { act('route', 'report'); } }; }
  function times(list) { return list.map(function (t) { return md(t); }).filter(function (v, i, a) { return a.indexOf(v) === i; }); }

  function rules() {
    var out = [], who = name(), P = pid();
    if (window.DS_CROSS) {   /* 서비스 넘나들기 · 주간 요약용 하루 요약(이 기기에만, 횟수 · 분 · 비용만) */
      var cd = {}, CK = window.DS_CROSS.dk; function cx(t) { if (!isFinite(t)) return null; var d = CK(t); return cd[d] = cd[d] || { n: 0 }; }
      ['acts', 'behaviors', 'checkups', 'grooms', 'logs', 'medLogs', 'pees', 'poops', 'signs', 'trains', 'utests', 'vax', 'visits', 'walks', 'waters', 'weights'].forEach(function (k) { A(k).forEach(function (r) { var x = cx(T(r.ts || r.end || r.start || r.date)); if (x) x.n++; }); });
      A('walks').forEach(function (w) { var x = cx(T(w.end || w.start)); if (x) { x.wn = (x.wn || 0) + 1; x.w = (x.w || 0) + (+w.durationMin || 0); } });
      A('visits').forEach(function (v) { var x = cx(T(v.date)); if (x) { x.v = (x.v || 0) + 1; if (+v.cost > 0) x.vc = (x.vc || 0) + +v.cost; } });
      A('poops').forEach(function (p) { if (Number(p.shape) >= 6 || p.diarrhea) { var x = cx(T(p.ts)); if (x) x.sy = 1; } });
      A('behaviors').forEach(function (b) { if (/구토/.test(b.kind || '')) { var x = cx(T(b.ts)); if (x) x.sy = 1; } });
      var lab = ''; try { lab = (SPECIES[S.pet.species] || {}).label || ''; } catch (e) {}
      window.DS_CROSS.put('pet', P, { name: who, days: cd, lab: lab });
      try { if (window.DS_CROSS.keep && (S.pets || []).length) window.DS_CROSS.keep('pet', S.pets.map(function (q) { return q.id; })); } catch (e) {}
      try { (S.pets || []).forEach(function (q) { if (window.PetVis && !window.PetVis.on(q)) window.DS_CROSS.drop('pet', q.id); }); } catch (e) {}   /* 화면에서 끈 아이는 넘나들기 · 주간 요약에서도 뺌(2026-11-22) */
    }
    function add(o) { o.svc = 'pet'; o.who = who; o.key = 'pet:' + P + ':' + o.key; o.href = location.pathname; out.push(o); }

    /* 1) 혈변 · 붉은 소변 — 한 번이라도 적혔으면 바로 알림 */
    var bl = A('poops').filter(function (p) { return p.blood && T(p.ts) >= since(3); }).map(function (p) { return T(p.ts); });
    if (bl.length) add({ key: 'blood:' + dk(Math.max.apply(null, bl)), type: 'pet.blood', kind: 'watch', level: 'a', notify: true,
      title: '최근 3일 안에 혈변으로 기록하신 날이 있습니다.', body: '동물병원에 연락해 상태를 여쭤 보시길 권합니다.', ev: times(bl).map(function (d) { return d + ' 혈변 기록'; }), act: [VET, CAL] });
    var rp = A('pees').filter(function (p) { return /붉/.test(p.color || '') && T(p.ts) >= since(3); }).map(function (p) { return T(p.ts); });
    if (rp.length) add({ key: 'redpee:' + dk(Math.max.apply(null, rp)), type: 'pet.urine', kind: 'watch', level: 'a', notify: true,
      title: '최근 3일 안에 붉은 소변으로 기록하신 날이 있습니다.', body: '동물병원에 연락해 상태를 여쭤 보시길 권합니다.', ev: times(rp).map(function (d) { return d + ' 붉은 소변 기록'; }), act: [VET, CAL] });

    /* 2) 무른 변 · 설사가 이어짐: 3일 안에 2번 이상 */
    var soft = A('poops').filter(function (p) { return (Number(p.shape) >= 6 || p.diarrhea) && T(p.ts) >= since(3); }).map(function (p) { return T(p.ts); });
    if (soft.length >= 2) add({ key: 'soft:' + dk(Math.max.apply(null, soft)), type: 'pet.stool', kind: 'watch', level: 'a', notify: true,
      title: '최근 3일 동안 무른 변이나 설사를 ' + soft.length + '번 기록하셨습니다.', body: '이어진다면 동물병원에 한 번 문의해 보시길 권합니다.', ev: times(soft).map(function (d) { return d + ' 무른 변 · 설사 기록'; }), act: [VET, report()] });

    /* 3) 구토: 3일 안에 2번 이상 */
    var vo = A('behaviors').filter(function (b) { return /구토/.test(b.kind || '') && T(b.ts) >= since(3); }).map(function (b) { return T(b.ts); });
    if (vo.length >= 2) add({ key: 'vomit:' + dk(Math.max.apply(null, vo)), type: 'pet.vomit', kind: 'watch', level: 'a', notify: true,
      title: '최근 3일 동안 구토를 ' + vo.length + '번 기록하셨습니다.', body: '이어진다면 동물병원에 한 번 문의해 보시길 권합니다.', ev: times(vo).map(function (d) { return d + ' 구토 기록'; }), act: [VET, CAL] });

    /* 3-1) 경련·쓰러짐: 기록이 있으면 늘 주기를 볼 수 있게, 30일 안에 2번 이상이면 알림(2026-11-26 — 진단 없이 기록된 횟수와 간격만) */
    var sz = A('behaviors').filter(function (b) { return b.kind === '경련·쓰러짐' && T(b.ts) >= since(30); }).map(function (b) { return T(b.ts); });
    if (sz.length >= 2) add({ key: 'seize:' + dk(Math.max.apply(null, sz)), type: 'pet.seize', kind: 'watch', level: 'a', notify: true,
      title: '최근 30일 동안 경련·쓰러짐을 ' + sz.length + '번 기록하셨습니다.', body: '간격과 걸린 시간을 모아 두었습니다. 동물병원에 갈 때 함께 보여 주시길 권합니다.', ev: times(sz).map(function (d) { return d + ' 경련·쓰러짐 기록'; }),
      act: [{ label: '주기 보기', run: function () { if (window.PetBehavior && PetBehavior.cycle) PetBehavior.cycle(); } }, VET] });

    /* 4) 소변 불편 · 양 적음: 3일 안에 2번 이상 */
    var ur = A('pees').filter(function (p) { return (p.discomfort || /힘을 줌|불편|적음/.test((p.status || '') + (p.amount || ''))) && T(p.ts) >= since(3); }).map(function (p) { return T(p.ts); });
    if (ur.length >= 2) add({ key: 'pee:' + dk(Math.max.apply(null, ur)), type: 'pet.urine', kind: 'watch', level: 'a', notify: true,
      title: '최근 3일 동안 배뇨가 불편하거나 양이 적다고 ' + ur.length + '번 기록하셨습니다.', body: '이어진다면 동물병원에 한 번 문의해 보시길 권합니다.', ev: times(ur).map(function (d) { return d + ' 배뇨 기록'; }), act: [VET, report()] });

    /* 5) 가려움 행동이 지난주보다 늘어남(이번 7일 5번 이상이고 지난 7일의 1.5배 이상) */
    function itch(from, to) { return A('behaviors').filter(function (b) { var t = T(b.ts); return /긁|핥|깨물|비비/.test(b.kind || '') && t >= from && t < to; }).length; }
    var i1 = itch(since(7), Date.now() + 1), i0 = itch(since(14), since(7));
    if (i1 >= 5 && i1 >= Math.max(2, i0) * 1.5) add({ key: 'itch:' + dk(Date.now()), type: 'pet.itch', kind: 'trend', level: 'n', notify: false,
      title: '최근 7일 동안 긁기 · 핥기 같은 행동을 ' + i1 + '번 기록하셨습니다(그 전 7일 ' + i0 + '번).', body: '이어진다면 동물병원에 한 번 문의해 보시길 권합니다.', act: [report()] });

    /* 6) 몸무게: 45일 안 두 기록 사이 5% 넘게 달라짐 */
    var ws = A('weights').filter(function (w) { return w && w.kg && T(w.date) >= since(45); }).sort(function (a, b) { return T(a.date) - T(b.date); });
    if (ws.length >= 2) {
      var w0 = ws[0], w1 = ws[ws.length - 1], pc = Math.round((w1.kg - w0.kg) / w0.kg * 1000) / 10;
      if (Math.abs(pc) >= 5) add({ key: 'kg:' + w1.date, type: 'pet.weight', kind: 'trend', level: 'n', notify: true,
        title: '몸무게가 ' + mdk(T(w0.date)) + ' ' + w0.kg + 'kg에서 ' + mdk(T(w1.date)) + ' ' + w1.kg + 'kg으로 ' + (pc > 0 ? '+' : '') + pc + '% 달라졌습니다.', body: '같은 저울 · 같은 때에 다시 재어 보시고, 이어진다면 동물병원과 상의해 보시길 권합니다.', act: [report()] });
    }

    /* 7) 물: 최근 3일 하루 평균이 그 전 14일 평균의 1.5배 이상(양쪽 모두 기록한 날이 충분할 때만) */
    function wday(from, to) { var d = {}; A('waters').forEach(function (w) { var t = T(w.ts); if (t >= from && t < to && Number(w.ml) > 0) d[dk(t)] = (d[dk(t)] || 0) + Number(w.ml); }); var k = Object.keys(d); return { n: k.length, avg: k.length ? k.reduce(function (s, x) { return s + d[x]; }, 0) / k.length : 0 }; }
    var r3 = wday(since(3), Date.now() + 1), r14 = wday(since(17), since(3));
    if (r3.n >= 2 && r14.n >= 5 && r14.avg > 0 && r3.avg >= r14.avg * 1.5) add({ key: 'water:' + dk(Date.now()), type: 'pet.water', kind: 'trend', level: 'n', notify: false,
      title: '최근 3일 물 기록이 하루 평균 ' + Math.round(r3.avg) + 'ml로, 그 전 2주 평균(' + Math.round(r14.avg) + 'ml)보다 많았습니다.', body: '날씨 · 산책 · 사료 변화와 함께 살펴보시고, 이어진다면 동물병원과 상의해 보시길 권합니다.', act: [report()] });

    /* 8) 산책 중 같은 특이사항이 14일 안에 3번 이상(예전 규칙) */
    var cnt = {}; A('signs').forEach(function (g) { var t = T(g.ts); if (t >= since(14) && g.kind) (cnt[g.kind] = cnt[g.kind] || []).push(t); });
    Object.keys(cnt).forEach(function (k) { if (cnt[k].length >= 3) add({ key: 'sign:' + k + ':' + dk(Math.max.apply(null, cnt[k])), type: 'pet.sign', kind: 'watch', level: 'n', notify: true,
      title: '최근 14일 산책에서 「' + k + '」 기록을 ' + cnt[k].length + '번 기록하셨습니다.', body: '같은 점이 이어지면 날짜와 기록을 동물병원에 보여 주시길 권합니다.', ev: times(cnt[k]).map(function (d) { return d + ' 산책 기록'; }), act: [report()] }); });

    /* 9) 함께 나타난 조합(비교적 뚜렷한 것만, 하나씩) */
    try {
      var I = window.DSInsight, B = window.PetInsight && PetInsight.build();
      if (I && B) {
        var R = I.analyze(B.days, B.meta, { outcomes: PetInsight.OUT });
        (R.rows || []).filter(function (r) { return r.level === 2; }).slice(0, 2).forEach(function (r) {
          add({ key: 'combo:' + r.labels.join('+') + '>' + r.olabel, type: 'pet.combo', kind: 'combo', level: 'n', notify: true,
            title: '「' + r.labels.join(' + ') + '」 뒤에 「' + r.olabel + '」 기록이 ' + Math.round(r.ra * 100) + '% 함께 나타났습니다(그렇지 않은 날은 ' + Math.round(r.rb * 100) + '%).',
            body: '함께 나타난 것일 뿐 원인으로 볼 수는 없습니다.', ev: [I.sentence(r)], act: [report()],
            stat: { a: r.ra, b: r.rb, la: '「' + r.labels.join(' + ') + '」 뒤', lb: '그렇지 않은 날' } });
        });
      }
    } catch (e) {}
    /* 공개 자료 기준과 견줌(2026-11-29 대표 — /datasmith-refs.js: 몸무게 1kg당 물 · 하루 산책 시간) */
    try { if (window.DS_REFS) DS_REFS.pet(S).forEach(function (x) { x.act = [report()]; add(x); }); } catch (e) {}
    /* 지병과 기록(2026-11-27 대표 「지병 데이터 반려동물에도 · 로직 동일」 — /datasmith-conditions.js) */
    try { var cr = condRes(); if (cr) cr.sig.forEach(function (x) { x.act = [report(), VET]; add(x); }); } catch (e) {}
    return out;
  }
  function condData() {
    var R = { weight: [], water: [], walk: [], urine: [], cough: [], itch: [], vomit: [], seize: [], stool: [] };
    A('weights').forEach(function (w) { var t = T(w.date); if (isFinite(t) && +w.kg > 0) R.weight.push({ t: t, v: +w.kg }); });
    A('waters').forEach(function (w) { var t = T(w.ts); if (isFinite(t) && +w.ml > 0) R.water.push({ t: t, v: +w.ml }); });
    A('walks').forEach(function (w) { var t = T(w.end || w.start); if (isFinite(t)) R.walk.push({ t: t, v: +w.durationMin || 0 }); });
    A('pees').forEach(function (p) { var t = T(p.ts); if (isFinite(t)) R.urine.push(t); });
    A('poops').forEach(function (p) { var t = T(p.ts); if (isFinite(t) && (Number(p.shape) >= 6 || p.diarrhea)) R.stool.push(t); });
    A('behaviors').forEach(function (b) { var t = T(b.ts), k = b.kind || ''; if (!isFinite(t)) return; if (/기침/.test(k)) R.cough.push(t); else if (/긁기|핥기|깨물기|비비기/.test(k)) R.itch.push(t); else if (/구토/.test(k)) R.vomit.push(t); else if (k === '경련·쓰러짐') R.seize.push(t); });
    var plan = 0; A('meds').forEach(function (m) { if (!m || m.off || (m.gap > 1)) return; plan += (m.times || []).length; });
    var days = {}; A('medLogs').forEach(function (l) { if (l.st !== 'given' || l.extra) return; var t = T(l.ts); if (isFinite(t)) { var k = dk(t); days[k] = (days[k] || 0) + 1; } });
    R.med = { plan: plan, days: days };
    return R;
  }
  function condRes() { try { var c = (S.pet && S.pet.conditions) || []; return window.DS_COND && c.length ? DS_COND.analyze('pet', c, condData(), name()) : null; } catch (e) { return null; } }
  window.PetCond = { res: condRes, html: function () { var r = condRes(); return r && window.DS_COND ? DS_COND.cardHtml(r, 'pet') : ''; } };
  /* 프로필 「지병 고르기」 */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-pet-cond]'); if (!b || !window.DS_COND) return; e.preventDefault();
    DS_COND.picker('pet', (S.pet && S.pet.conditions) || [], function (L) { S.pet.conditions = L.slice(0, 30); try { save(); } catch (e2) {} try { render(); } catch (e3) {} try { toast('지병을 저장했습니다'); } catch (e4) {} });
  });
  window.DS_SIGNALS.register('pet', rules);
  /* 화면이 준비되고 반려동물이 등록돼 있을 때만 */
  window.DS_SIGNALS.start('pet', {
    ready: function () { try { return typeof S !== 'undefined' && S && S.onboarded !== false && !!(S.pet && S.pet.name) && !!document.querySelector('#view'); } catch (e) { return false; } },
    report: function () { act('route', 'report'); setTimeout(function () { var c = document.querySelector('.sg-card'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 400); }
  });
})();
