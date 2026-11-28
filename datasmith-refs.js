/* 공개 자료 기준표(2026-11-29 대표 「공개된 논문이나 사실 기반 자료를 함께 활용해 인사이트 — 한 달에 한 번 최신 자료로, 믿을 수 있는 자료만」)
   · 이 표의 숫자는 모두 공개된 학회 · 대학 · 공공기관 자료에서 가져왔고, 항목마다 출처 두 곳 이상과 확인한 날을 적습니다.
   · 근거의 세기(ev): 'guide' 학회 · 기관 공식 권고 / 'ref' 수의학 · 의학 참고서 · 대학 기관 안내 / 'opinion' 널리 인용되지만 과학적 근거 기준은 아직 없음(화면에 그렇게 밝힘).
   · 이용자 기기 안에서 그 사람의 기록과 견주기만 합니다. 서버로 보내지 않고, 진단 · 처방 · 정상/비정상 판정을 하지 않습니다(「일반 범위와 견주면 ~입니다」까지만).
   · 매달 예약 작업 「[매달] 공개 자료 기준 최신화」가 출처를 다시 확인해 이 표와 docs/POLICY-WATCH.md 를 고칩니다. 숫자를 바꾸면 checked 를 그날로.
   · 결과 문장은 scripts/check-signals.js 의 금지 말(단정 · 진단 · 약 권유)을 지킵니다. */
(function () {
  'use strict';
  if (window.DS_REFS) return;
  var DAY = 864e5;
  var R = {
    checked: '2026-11-29',
    dogWater: { lo: 40, hi: 60, high: 100, ev: 'ref',
      src: [{ n: 'Cornell University Riney Canine Health Center — Polyuria and polydipsia(2024)', u: 'https://riney.vet.cornell.edu/member-benefits-health-tips/polyuria-polydipsia-april-2024' },
        { n: 'American Kennel Club — Why Is My Dog Drinking So Much Water?(코넬대 수의사 인용)', u: 'https://www.akc.org/expert-advice/health/why-is-my-dog-drinking-so-much-water/' },
        { n: 'Veterinary Specialists — Polydipsia in Dogs and Cats fact sheet', u: 'https://vetspecialists.co.uk/fact-sheets-post/polydipsia-in-dogs-and-cats-increased-drinking-fact-sheet/' }] },
    dogWalk: { min: 30, lo: 30, hi: 120, ev: 'opinion',
      src: [{ n: 'Pickup E. 외, Journal of Nutritional Science(2017) — 품종별 활동량 연구: 근거 기반 운동 기준은 아직 없음, 미국 농무부의 「하루 30분 이상」은 전문가 의견', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5465859' },
        { n: 'Ontario SPCA — 대부분의 성견 하루 30분~2시간(품종 · 나이 · 건강에 따라 다름)', u: 'https://ontariospca.ca/?p=135980' }] },
    petWeight: { pct: 10, ev: 'guide',
      src: [{ n: 'WSAVA Nutritional Assessment Guidelines(2011) — 선별 평가에서 설명되지 않는 체중 변화, 특히 10% 이상 감소를 살펴봄', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11107980/' },
        { n: 'AAHA Nutrition and Weight Management Guidelines(2021)', u: 'https://www.canadianveterinarians.net/media/iuqg3rfp/cline-2021-aaha-nutrition-and-weight-management-guidelines-for-dogs-and-cats-jaaha-2021.pdf' }] },
    infantSleep: { ev: 'guide', bands: [
        { from: 0, to: 90, lo: 14, hi: 17, by: '미국 국립수면재단(신생아)' },
        { from: 120, to: 365, lo: 12, hi: 16, by: '미국수면의학회(미국소아과학회 인정)' },
        { from: 366, to: 730, lo: 11, hi: 14, by: '미국수면의학회(미국소아과학회 인정)' }],
      src: [{ n: 'Paruthi S. 외, Journal of Clinical Sleep Medicine(2016) — 미국수면의학회 소아 수면 시간 합의(미국소아과학회 인정)', u: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4877308' },
        { n: 'Nemours KidsHealth — Sleep and Your Newborn(미국 국립수면재단 14~17시간 인용)', u: 'https://kidshealth.org/en/parents/sleepnewborn.html' }] },
    formula: { perKg: 165, max: 960, ev: 'guide',
      src: [{ n: '미국소아과학회 HealthyChildren — Amount and Schedule of Formula Feedings(몸무게 453g당 하루 약 75ml)', u: 'https://healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/Amount-and-Schedule-of-Formula-Feedings.aspx' },
        { n: '미국 국립의학도서관 MedlinePlus — Formula feeding(453g당 약 75ml)', u: 'https://medlineplus.gov/ency/article/002447.htm' },
        { n: '미국소아과학회 HealthyChildren — How much formula does my baby need?(하루 약 960ml를 넘기지 않음)', u: 'https://www.healthychildren.org/english/tips-tools/ask-the-pediatrician/pages/how-much-formula-does-my-baby-need.aspx' }] }
  };
  function srcLines(x) { return x.src.map(function (s) { return '근거: ' + s.n; }).concat(['자료를 확인한 날: ' + R.checked.replace(/-/g, '.') + ' · 이 기준은 매달 다시 확인합니다.']); }
  function ts(x) { var t = new Date(x).getTime(); return isFinite(t) ? t : NaN; }
  function r1(v) { return Math.round(v * 10) / 10; }
  function band(v, lo, hi) { return v < lo ? 'low' : v > hi ? 'high' : 'in'; }
  var WORD = { low: '보다 적은 편입니다.', in: ' 안에 있습니다.', high: '보다 많은 편입니다.' };
  function d0(n) { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime() - (n - 1) * DAY; }   /* 오늘을 넣은 최근 n일의 시작(달력 날짜로 — 「최근 7일」이 8일로 세지지 않게) */

  /* 반려동물(개): 몸무게 1kg당 물 · 하루 산책 시간을 공개 자료의 일반 범위와 견줌 */
  function pet(S, ctx) {
    var out = [], p = S && S.pet; if (!p) return out;
    var A = function (k) { return Array.isArray(S[k]) ? S[k] : []; }, now = Date.now(), nm = p.name || '우리 아이';
    var ws = A('weights').filter(function (w) { return +w.kg > 0 && ts(w.date) >= now - 60 * DAY; }).sort(function (a, b) { return ts(b.date) - ts(a.date); });
    var kg = ws.length ? +ws[0].kg : 0, dog = (p.species || 'dog') === 'dog';
    var young = p.birth && (now - ts(p.birth)) < 365 * DAY, old = p.birth && (now - ts(p.birth)) > 8 * 365 * DAY;
    if (dog && kg > 0) {   /* 물: 최근 7일 가운데 기록한 날이 4일 이상일 때, 기록한 날만으로 하루 평균 */
      var d = {}; A('waters').forEach(function (w) { var t = ts(w.ts); if (t >= d0(7) && t <= now && +w.ml > 0) { var k = new Date(t).toDateString(); d[k] = (d[k] || 0) + +w.ml; } });
      var ks = Object.keys(d);
      if (ks.length >= 4) {
        var avg = ks.reduce(function (s, k) { return s + d[k]; }, 0) / ks.length, per = avg / kg, X = R.dogWater, b = per >= X.high ? 'high2' : band(per, X.lo, X.hi);
        out.push({ key: 'ref:water:' + b, type: 'ref.water', kind: 'ref', level: b === 'high2' ? 'a' : 'n', notify: b === 'high2',
          title: '최근 7일 물 기록은 몸무게 1kg당 하루 평균 ' + Math.round(per) + 'ml입니다(' + kg + 'kg · 하루 ' + Math.round(avg) + 'ml). 수의학 자료의 일반 범위(' + X.lo + '~' + X.hi + 'ml)' + (b === 'high2' ? '보다 많고, 자료에서 「많이 마심」으로 보는 ' + X.high + 'ml를 넘었습니다.' : WORD[b]),
          body: (b === 'high2' ? '며칠 이어진다면 동물병원과 상의해 보시길 권합니다. ' : '') + '사료 종류(건식 · 습식) · 날씨 · 산책에 따라 달라질 수 있고, 물그릇으로 잰 양은 실제와 다를 수 있습니다.',
          ev: ['기록한 날 ' + ks.length + '일의 평균입니다(기록하지 않은 날은 빼고 셈).'].concat(srcLines(X)) });
      }
    }
    if (dog && !young) {   /* 산책: 최근 7일 산책 기록이 3번 이상일 때 하루 평균(7일로 나눔 — 산책하지 않은 날도 하루로 셈) */
      var wk = A('walks').filter(function (w) { var t = ts(w.end || w.start); return t >= d0(7) && t <= now; });
      if (wk.length >= 3) {
        var min = wk.reduce(function (s, w) { return s + (+w.durationMin || 0); }, 0) / 7, Y = R.dogWalk, b2 = band(min, Y.lo, Y.hi);
        out.push({ key: 'ref:walk:' + b2, type: 'ref.walk', kind: 'ref', level: 'n', notify: false,
          title: nm + (kg ? '(' + kg + 'kg)' : '') + '의 최근 7일 산책은 하루 평균 ' + Math.round(min) + '분입니다. 흔히 인용되는 성견 권고(하루 ' + Y.lo + '분~' + (Y.hi / 60) + '시간)' + WORD[b2],
          body: '개의 운동량은 품종 · 나이 · 건강에 따라 크게 다르며, 과학적 근거로 정한 기준은 아직 없습니다. ' + (old ? '나이 든 아이는 짧게 여러 번이 맞을 수 있어 ' : '') + '알맞은 양은 동물병원과 상의해 보시길 권합니다.',
          ev: ['산책 기록 ' + wk.length + '번 · 7일 합계 ' + Math.round(min * 7) + '분을 7일로 나눴습니다.'].concat(srcLines(Y)) });
      }
    }
    return out;
  }

  /* 태아 · 영유아: 나이별 권장 수면 시간 · 몸무게 기준 분유 양과 견줌(기기 안에서만) */
  function baby(k, evs) {
    var out = []; if (!k || k.kind === 'preg' || !k.birth) return out;
    var now = Date.now(), age = Math.floor((now - new Date(k.birth + 'T12:00:00').getTime()) / DAY), nm = k.name || '아기';
    var bd = R.infantSleep.bands.filter(function (b) { return age >= b.from && age <= b.to; })[0];
    if (bd) {   /* 잠: 최근 3일 가운데 잠 기록이 있는 날만 */
      var d = {}; evs('sleep').forEach(function (e) { if (e.end > e.t && e.t >= d0(3)) { var key = new Date(e.t).toDateString(); d[key] = (d[key] || 0) + (e.end - e.t) / 36e5; } });
      var ks = Object.keys(d);
      if (ks.length >= 2) {
        var h = ks.reduce(function (s, x) { return s + d[x]; }, 0) / ks.length, b = band(h, bd.lo, bd.hi);
        out.push({ key: 'ref:sleep:' + b, type: 'ref.sleep', kind: 'ref', level: 'n', notify: false,
          title: nm + '(생후 ' + age + '일)의 최근 잠 기록은 하루 평균 ' + r1(h) + '시간입니다. 이 나이의 권장 범위(' + bd.lo + '~' + bd.hi + '시간 · ' + bd.by + ')' + WORD[b],
          body: '기록하지 않은 낮잠 · 밤잠이 있으면 실제보다 적게 보입니다. 아기마다 다를 수 있으니, 걱정되시면 진료 때 여쭤 보시길 권합니다.',
          ev: ['잠을 기록한 날 ' + ks.length + '일의 평균입니다.'].concat(srcLines(R.infantSleep)) });
      }
    }
    var gw = evs('grow').filter(function (e) { return +e.kg > 0 && e.t >= now - 21 * DAY; }).sort(function (a, b) { return b.t - a.t; })[0];
    var mixed = evs().some(function (e) { return (e.type === 'breast' || e.type === 'solid') && e.t >= d0(3); });
    if (gw && !mixed && age < 365) {   /* 분유만 먹은 최근 3일 · 3주 안 몸무게가 있을 때 */
      var f = {}; evs('bottle').forEach(function (e) { if (e.t >= d0(3) && +e.ml > 0 && !e.pump) { var key = new Date(e.t).toDateString(); f[key] = (f[key] || 0) + +e.ml; } });
      var fk = Object.keys(f);
      if (fk.length >= 2) {
        var ml = fk.reduce(function (s, x) { return s + f[x]; }, 0) / fk.length, F = R.formula, want = Math.min(F.max, +gw.kg * F.perKg), b3 = band(ml, want * 0.8, Math.min(F.max, want * 1.2));
        out.push({ key: 'ref:formula:' + b3, type: 'ref.formula', kind: 'ref', level: 'n', notify: false,
          title: '최근 분유 기록은 하루 평균 ' + Math.round(ml) + 'ml입니다. 몸무게(' + gw.kg + 'kg)로 셈한 일반 안내량(하루 약 ' + Math.round(want) + 'ml)' + WORD[b3],
          body: '안내량은 평균일 뿐이며, 아기의 배고픔 · 배부름 신호와 몸무게가 잘 느는지가 더 중요합니다. 걱정되시면 진료 때 여쭤 보시길 권합니다.',
          ev: ['몸무게 1kg당 하루 약 ' + F.perKg + 'ml, 하루 ' + F.max + 'ml를 넘기지 않는다는 안내로 셈했습니다.', '분유 기록이 있는 날 ' + fk.length + '일의 평균입니다.'].concat(srcLines(F)) });
      }
    }
    return out;
  }
  window.DS_REFS = { R: R, pet: pet, baby: baby, srcLines: srcLines };
})();
