/* Pet · 기록 조합 분석(2026-11-15 대표 지시)
   - Pet 에 쌓이는 모든 기록(산책·급여·물·행동·대변·소변·소변 검사·몸무게·접종·약·그루밍·병원·외부 활동)을 하루 단위 특징으로 바꿔
     공통 엔진(/datasmith-insight.js)으로 하나·둘·셋 조합과 결과(발 핥기·가려움·구토·무른 변·소변 이상·피부 이상)를 비교합니다.
   - 연속 일수·하루 평균·합계 같은 이어 붙인 조건은 「규칙」으로도 따로 봅니다(예: 신발 7일 연속 + 하루 평균 50분 이상 + 발 핥기 잦음).
   - FIELDS 는 「어느 기록 칸을 분석에 쓰는지」 목록입니다. 새 칸을 만들면 여기에 넣어야 점검(scripts/check-insight-coverage.js)을 통과합니다.
   - 참고용 비교이며 진단이 아닙니다. 기기에서만 계산하고 기록을 바꾸지 않습니다. */
(function () {
  var FIELDS = {
    walks: { start: '산책 시각대', end: '산책 날짜', durationMin: '산책 시간', distanceKm: '산책 거리', shoes: '-:2026-11-17 화면에서 뺌(저장된 값은 그대로 둠)', place: '장소 낱말·파티 산책', note: '메모 낱말', intensity: '강도', gps: '위치 기록 산책', met: '운동량', alsoPets: '여럿이 함께 산책', photos: '-:사진', distSrc: '-:거리 계산 방법(내부 값)', id: '-', by: '-', pp: '-:파티 연결', route: '-:지도 경로' },
    logs: { ts: '날짜', type: '간식·수제', name: '처음 급여한 제품', brand: '-:제품 회사(이름은 분석에 쓰지 않음)', amount: '급여량', unit: '급여량 단위', ingredients: '성분', reaction: '급여 뒤 반응(결과)', note: '메모 낱말', risk: '주의 성분 높은 급여', id: '-' },
    waters: { ts: '날짜', ml: '음수량', id: '-', by: '-' },
    signs: { ts: '날짜', kind: '산책 중 특이사항(결과)', code: '특이사항 종류(결과)', detail: '어느 다리·부위(결과)', note: '메모 낱말', walkId: '-:산책 연결', photo: '-:사진', id: '-', by: '-' },
    behaviors: { ts: '날짜', kind: '행동 종류(결과)', parts: '부위(결과)', level: '심하게(결과)', dur: '-:경련·쓰러짐이 이어진 시간 — 주기 화면 · 병원 요약에만 씀(조합 분석은 종류 · 횟수로 봄)', note: '메모 낱말(습진·짓무름)', id: '-', by: '-' },
    poops: { ts: '날짜', shape: '무른 변(결과)', color: '색 이상(결과)', mucus: '점액(결과)', blood: '혈변(결과)', straining: '힘줌(결과)', diarrhea: '설사(결과)', memo: '메모 낱말', photo: '-:사진', walkId: '산책 중 배변', id: '-', by: '-' },
    pees: { ts: '날짜', color: '붉은 소변(결과)', status: '배뇨 상태(결과)', amount: '소변량', discomfort: '불편(결과)', memo: '메모 낱말', walkId: '산책 중 배뇨', id: '-', by: '-' },
    utests: { ts: '날짜', ph: '소변 pH', method: '-:검사 방법', kit: '-:키트 이름', memo: '메모 낱말', id: '-', by: '-' },
    weights: { date: '날짜', kg: '몸무게 변화', bcs: '체형 점수', memo: '메모 낱말', id: '-', by: '-' },
    vax: { date: '접종 뒤 3일', key: '접종 종류', name: '접종 이름', months: '-:주기', nextDue: '-:다음 날짜', hospital: '-:병원 이름', vet: '-', dose: '-:회차', note: '메모 낱말', photo: '-:사진', at: '-:기록한 시각(본인 참고)', ec: '-:수정 횟수', id: '-', by: '-' },
    meds: { name: '약 이름', dose: '-:용량 글', times: '-:시각', start: '-', end: '-', memo: '메모 낱말', hist: '-', id: '-', dayTimes: '-', follow: '-' },
    medLogs: { ts: '투약한 날', day: '투약한 날', medId: '약 이름', slot: '-:시각', st: '먹임', id: '-', by: '-', extra: '-:추가 투약 표시 — 먹인 날로 함께 셈', why: '-:추가 투약 이유 글' },
    grooms: { walkId: '-:어느 산책 뒤에 했는지 묶어 보여 주는 표시(날짜는 ts 로 이미 분석)', ts: '날짜', kind: '목욕·미용·빗질·양치·발톱', how: '집·미용실', tangle: '털 엉킴', shed: '털 빠짐(결과)', eyeGunk: '눈곱(결과)', tear: '눈물 자국(결과)', ear: '귀 상태(결과)', paws: '-:어느 발을 정리했는지(발마다 다르지 않아 날 단위로만 씀)', nailLen: '발톱이 길었음', bleed: '발톱 피(결과)', pad: '발바닥 상태(결과)', toes: '발가락 사이 상태(결과)', shop: '-:가게 이름', cost: '-:비용', products: '사용 제품 종류', prodText: '-:제품 이름', withs: '함께 한 관리', skin: '피부 상태(결과)', tartar: '치석(결과)', gum: '잇몸(결과)', note: '메모 낱말', id: '-', by: '-' },
    visits: { date: '병원 간 날', hospital: '-:병원 이름', reason: '진료 이유 낱말', diagnosis: '진단 낱말', cost: '-:비용', note: '메모 낱말', id: '-' },
    checkups: { date: '-:검진 날짜 — 하루 기록이 아니라 조합 분석에는 쓰지 않음(검진 카드가 몸무게 · 산책 · 물 · 배변과 함께 봄)', hospital: '-:병원 이름', memo: '-:수의사 소견 글', raw: '-:붙여 넣은 원문', items: '-:검진 항목 — 결과지 범위로 검진 카드에서 봄', by: '-', id: '-', _u: '-' },
    trains: { ts: '날짜', skill: '훈련 종류', skillName: '직접 적은 훈련 이름', result: '훈련 결과(잘함 · 다시)', mins: '훈련 시간', reps: '연습 횟수', rew: '보상 종류', place: '장소 낱말', memo: '메모 낱말', by: '-', id: '-', _u: '-' },
    acts: { ts: '날짜', type: '외부 활동 종류', title: '-:제목', place: '장소 낱말', durationMin: '외부 활동 시간', distanceKm: '외부 활동 거리', note: '메모 낱말', id: '-', by: '-' }
  };
  /* 메모·장소에서 읽는 환경 낱말(실제 가게·제품 이름은 쓰지 않음) */
  var ENV = [['풀밭', /풀밭|잔디|수풀|풀숲/], ['비 온 날', /비\s*(옴|왔|오는|내림)|빗길|우천|장마/], ['눈·제설제', /눈길|눈\s*(옴|왔)|제설|염화칼슘/], ['모래·흙', /모래|흙|진흙|바닷가|해변/], ['뜨거운 바닥', /뜨거운|아스팔트|폭염/], ['물놀이', /수영|물놀이|계곡|바다/]];
  function T(x) { var t = new Date(x).getTime(); return isFinite(t) ? t : NaN; }
  function arr(k) { return (typeof S !== 'undefined' && S && Array.isArray(S[k])) ? S[k] : []; }
  var SPAN = 120;

  function build() {
    var I = window.DSInsight; if (!I) return null;
    var now = Date.now(), from = now - SPAN * 864e5, days = {}, firstSeen = {};
    function day(t) { var k = I.dk(t); return days[k] = days[k] || { f: {}, o: {} }; }
    function add(t, k, v) { if (!isFinite(t) || t < from) return; var d = day(t); d.f[k] = (d.f[k] || 0) + v; }
    function flag(t, k) { if (!isFinite(t) || t < from) return; day(t).f[k] = true; }
    function out(t, k) { if (!isFinite(t) || t < from) return; day(t).o[k] = true; }
    function env(t, txt) { ENV.forEach(function (e) { if (e[1].test(txt || '')) flag(t, 'env:' + e[0]); }); }
    var meta = {
      walked: { label: '산책한 날', streak: true }, walkMin: { label: '산책 시간', kind: 'num', unit: '분', sum: true }, walkKm: { label: '산책 거리', kind: 'num', unit: 'km', sum: true },
      wMorning: { label: '아침 산책' }, wEvening: { label: '저녁·밤 산책' }, wParty: { label: '여럿이 함께 산책' }, wGps: { label: '위치 기록 산책' }, wHard: { label: '강도 높은 산책' },
      treat: { label: '간식·수제를 먹은 날', streak: true }, feedG: { label: '급여량', kind: 'num', unit: 'g' }, riskFood: { label: '주의 성분이 높은 급여' }, newFood: { label: '처음 급여한 제품이 있던 날' },
      water: { label: '음수량', kind: 'num', unit: 'ml' }, peeN: { label: '소변 횟수', kind: 'num', unit: '회' }, walkPotty: { label: '산책 중 배변·배뇨' },
      phHigh: { label: '소변 pH 7.5 이상' }, wUp: { label: '몸무게가 늘어난 기록' }, wDown: { label: '몸무게가 줄어든 기록' }, bcsHigh: { label: '체형 점수 높음' },
      vax3: { label: '접종 뒤 3일 안' }, med: { label: '투약한 날', streak: true },
      bath: { label: '목욕한 날' }, cut: { label: '미용한 날' }, nail: { label: '발톱 정리한 날' }, nailLong: { label: '발톱이 길었던 날' }, tangle: { label: '털이 많이 엉킨 날' }, brush: { label: '빗질한 날' }, teeth: { label: '양치한 날' }, salon: { label: '미용실 방문' },
      train: { label: '훈련한 날', streak: true }, trainMin: { label: '훈련 시간', kind: 'num', unit: '분', sum: true }, trainReps: { label: '훈련 연습 횟수', kind: 'num', unit: '번', sum: true }, trainGood: { label: '훈련을 잘한 날' },
      visit: { label: '병원 간 날' }, act: { label: '외부 활동이 있던 날' }, actMin: { label: '외부 활동 시간', kind: 'num', unit: '분' }, actKm: { label: '외부 활동 거리', kind: 'num', unit: 'km' }
    };
    arr('walks').forEach(function (w) {
      var t = T(w.end || w.start), st = new Date(T(w.start)); if (!isFinite(t)) return;
      flag(t, 'walked'); add(t, 'walkMin', Number(w.durationMin) || 0); add(t, 'walkKm', Number(w.distanceKm) || 0);
      var h = st.getHours(); if (h >= 5 && h < 11) flag(t, 'wMorning'); else if (h >= 18 || h < 5) flag(t, 'wEvening');
      if (/파티|함께/.test(w.place || '') || w.pp || (w.alsoPets || []).length) flag(t, 'wParty'); if (w.gps) flag(t, 'wGps'); if (/높|힘들|강/.test(w.intensity || '') || (Number(w.met) || 0) >= 5) flag(t, 'wHard');
      env(t, (w.place || '') + ' ' + (w.note || ''));
    });
    arr('logs').forEach(function (l) {
      var t = T(l.ts); if (!isFinite(t)) return; var nm = (l.name || '').trim();
      if (nm && (firstSeen[nm] === undefined || t < firstSeen[nm])) firstSeen[nm] = t;
      if (/간식|수제/.test(l.type || '')) flag(t, 'treat');
      var g = Number(l.amount) || 0; if (g && /^(g|그램)?$/.test(l.unit || 'g')) add(t, 'feedG', g);
      if ((typeof logRisk === 'function' ? logRisk(l) : (Number(l.risk) || 0)) >= 40) flag(t, 'riskFood');
      if ((l.reaction || []).some(function (x) { return x && x !== '없음'; })) out(t, 'react');
      env(t, l.note);
    });
    Object.keys(firstSeen).forEach(function (nm) { if (firstSeen[nm] >= from + 3 * 864e5) flag(firstSeen[nm], 'newFood'); });
    /* 성분: 급여 기록에서 읽은 성분 열쇠(알러지 사전) */
    try { (window.PetBehavior ? PetBehavior._foods() : []).forEach(function (f) { if (f.type === '약') return; (f.keys || []).forEach(function (k) { var key = 'ing:' + k; if (!meta[key]) meta[key] = { label: ((typeof ALLERGENS !== 'undefined' && ALLERGENS[k] && ALLERGENS[k].label) || k) + ' 성분을 먹은 날' }; flag(f.t, key); }); }); } catch (e) {}
    /* 성분 사전을 못 읽는 경우: 급여 기록의 성분 글(ingredients)에서 흔한 재료 낱말만 직접 찾습니다 */
    if (!window.PetBehavior) arr('logs').forEach(function (l) { var t = T(l.ts); [['닭', /닭|치킨/], ['소', /소고기|비프/], ['연어·생선', /연어|생선|참치/], ['오리', /오리/], ['양', /양고기/], ['밀·곡물', /밀|옥수수|보리/]].forEach(function (x) { if (x[1].test(l.ingredients || '')) { var key = 'ingw:' + x[0]; meta[key] = meta[key] || { label: x[0] + ' 성분을 먹은 날' }; flag(t, key); } }); });
    arr('waters').forEach(function (w) { add(T(w.ts), 'water', Number(w.ml) || 0); });
    arr('signs').forEach(function (g) {   /* 산책 중 특이사항(2026-11-17) */
      var t = T(g.ts), c = g.code || 'other';   /* code 는 화면 말과 상관없는 종류 값 */
      out(t, 'walkOdd'); if (c === 'limp' || c === 'gait' || c === 'unwilling' || c === 'stop') out(t, 'gait'); if (c === 'low' || c === 'breath') out(t, 'lowEnergy');
      if (c === 'pee_pos' || c === 'pee_freq') out(t, 'urine'); if (c === 'poop_pos' || c === 'poop_odd') out(t, 'stool'); if (c === 'lick') out(t, 'itch'); if (c === 'ate') { meta.walkAte = meta.walkAte || { label: '산책 중 무언가를 주워 먹은 날' }; flag(t, 'walkAte'); }
    });
    arr('behaviors').forEach(function (b) {
      var t = T(b.ts), k = b.kind || '', parts = b.parts || [], paw = parts.some(function (p) { return p === '앞발' || p === '뒷발'; });
      if (/핥|긁|깨물/.test(k) && paw) out(t, 'paw');
      if (/핥|긁|깨물|비빔|비비|문지/.test(k)) out(t, 'itch');
      if (/구토|토/.test(k)) out(t, 'vomit');
      if (/기침|재채기/.test(k)) out(t, 'cough');
      if (/심/.test(b.level || '')) out(t, 'severe');
      if (/습진|짓무|지간/.test(b.note || '')) { out(t, 'paw'); out(t, 'skin'); }
    });
    arr('poops').forEach(function (p) {
      var t = T(p.ts); if (Number(p.shape) >= 6 || p.diarrhea || p.mucus || p.blood || p.straining || /검|붉|빨|흰|회색/.test(p.color || '')) out(t, 'stool');
      if (p.walkId) flag(t, 'walkPotty'); env(t, p.memo);
    });
    arr('pees').forEach(function (p) {
      var t = T(p.ts); add(t, 'peeN', 1); if (p.discomfort || /힘을 줌|불편|적음/.test((p.status || '') + (p.amount || '')) || /붉/.test(p.color || '')) out(t, 'urine');
      if (p.walkId) flag(t, 'walkPotty'); env(t, p.memo);
    });
    arr('utests').forEach(function (u) { if ((Number(u.ph) || 0) >= 7.5) flag(T(u.ts), 'phHigh'); });
    var ws = arr('weights').slice().sort(function (a, b) { return T(a.date) - T(b.date); });
    ws.forEach(function (w, i) { var t = T(w.date); if (i && ws[i - 1].kg) { var r = (Number(w.kg) - Number(ws[i - 1].kg)) / Number(ws[i - 1].kg); if (r >= 0.03) flag(t, 'wUp'); if (r <= -0.03) flag(t, 'wDown'); } if ((Number(w.bcs) || 0) >= 4) flag(t, 'bcsHigh'); });
    arr('vax').forEach(function (v) { var t = T(v.date), key = (v.key || v.name) ? 'vax:' + (v.key || v.name) : ''; if (key) meta[key] = meta[key] || { label: (v.name || v.key) + ' 접종 뒤 3일 안' }; for (var i = 0; i < 3; i++) { flag(t + i * 864e5, 'vax3'); if (key) flag(t + i * 864e5, key); } env(t, v.note); });
    var medName = {}; arr('meds').forEach(function (m) { medName[m.id] = m.name; });
    arr('medLogs').forEach(function (l) { if (l.st && l.st !== 'given') return; var t = T(l.ts || l.day); flag(t, 'med'); var nm = medName[l.medId]; if (nm) { var key = 'med:' + nm; meta[key] = meta[key] || { label: nm + ' 먹인 날' }; flag(t, key); } });
    arr('grooms').forEach(function (g) {
      var t = T(g.ts); if (g.kind === 'bath') flag(t, 'bath'); if (g.kind === 'brush') flag(t, 'brush'); if (g.kind === 'teeth') flag(t, 'teeth'); if (g.kind === 'cut') flag(t, 'cut');
      if (/미용실/.test(g.how || '') || g.shop) flag(t, 'salon');
      (g.products || []).forEach(function (p) { var key = 'gp:' + p; meta[key] = meta[key] || { label: p + ' 사용' }; flag(t, key); });
      (g.withs || []).forEach(function (p) { var key = 'gw:' + p; meta[key] = meta[key] || { label: p + ' 한 날' }; flag(t, key); });
      if ((g.skin || []).some(function (s) { return s && !/정상|깨끗|없음/.test(s); })) out(t, 'skin');
      if ((g.tartar && !/없|정상/.test(g.tartar)) || (g.gum || []).some(function (s) { return s && !/정상|없음/.test(s); })) out(t, 'teethIssue');
      if (g.kind === 'nail') { flag(t, 'nail'); if (/길었|소리/.test(g.nailLen || '')) flag(t, 'nailLong'); if (/조금/.test(g.bleed || '')) out(t, 'skin'); }
      if (/많이/.test(g.tangle || '')) flag(t, 'tangle');
      if (/많음|부분/.test(g.shed || '')) out(t, 'coat');
      if (/많음|진함/.test(g.eyeGunk || '') || /진하게/.test(g.tear || '')) out(t, 'eye');
      if ((g.ear || []).some(function (s) { return s && !/깨끗/.test(s); })) out(t, 'ear');
      if ((g.pad || []).some(function (s) { return s && !/이상 없음/.test(s); }) || (g.toes || []).some(function (s) { return s && !/이상 없음/.test(s); })) { out(t, 'paw'); out(t, 'skin'); }
      env(t, g.note);
    });
    arr('trains').forEach(function (r) {   /* 훈련 기록(2026-11-26) */
      var t = T(r.ts); if (!isFinite(t)) return; flag(t, 'train'); add(t, 'trainMin', Number(r.mins) || 0); add(t, 'trainReps', Number(r.reps) || 0);
      var nm = r.skill || r.skillName; if (nm) { var key = 'tr:' + nm; meta[key] = meta[key] || { label: ((window.PetTrain && PetTrain.SK.filter(function (x) { return x[0] === r.skill; })[0] || [0, r.skillName || nm])[1]) + ' 훈련한 날' }; flag(t, key); }
      (r.rew || []).forEach(function (w) { var key = 'trw:' + w; meta[key] = meta[key] || { label: '보상으로 ' + w }; flag(t, key); });
      if (r.result === 'good') flag(t, 'trainGood'); if (r.result === 'try') out(t, 'trainHard');
      env(t, (r.place || '') + ' ' + (r.memo || ''));
    });
    arr('visits').forEach(function (v) { var t = T(v.date); flag(t, 'visit'); if (/피부|습진|발|가려/.test((v.reason || '') + (v.diagnosis || ''))) out(t, 'skin'); env(t, v.note); });
    arr('acts').forEach(function (a) { var t = T(a.ts); flag(t, 'act'); add(t, 'actMin', Number(a.durationMin) || 0); if (+a.distanceKm > 0) add(t, 'actKm', +a.distanceKm); if (a.type) { var key = 'act:' + a.type; meta[key] = meta[key] || { label: a.type + ' 다녀온 날' }; flag(t, key); } env(t, (a.place || '') + ' ' + (a.note || '')); });
    ENV.forEach(function (e) { meta['env:' + e[0]] = { label: '메모·장소에 ' + e[0] }; });
    /* 기록이 아예 없는 날은 「없던 날」로 세지 않도록, 무언가 기록된 날만 남깁니다 */
    return { days: days, meta: meta };
  }

  var OUT = {
    walkOdd: { label: '산책 중 특이사항', lag: 1 }, gait: { label: '절음·걷는 모습 변화', lag: 1 }, lowEnergy: { label: '처짐·호흡 변화', lag: 1 },
    paw: { label: '발 핥기·긁기', lag: 2 }, itch: { label: '가려움 행동(핥기·긁기·비비기)', lag: 1 }, vomit: { label: '구토', lag: 1 }, stool: { label: '이상 배변', lag: 1 },
    urine: { label: '소변 이상', lag: 1 }, skin: { label: '피부 이상', lag: 2 }, cough: { label: '기침·재채기', lag: 1 }, react: { label: '급여 뒤 반응', lag: 0 }, severe: { label: '심한 증상', lag: 1 }, teethIssue: { label: '치아·잇몸 이상', lag: 3 }, coat: { label: '털 빠짐', lag: 3 }, eye: { label: '눈곱·눈물', lag: 1 }, ear: { label: '귀 이상', lag: 2 }, trainHard: { label: '훈련이 잘 안 된 날', lag: 0 }
  };

  /* 이어 붙인 조건 규칙: 산책 중 같은 특이사항이 최근 14일에 3번 이상 적혔으면 알려 줍니다(신발 규칙은 2026-11-17 대표 지시로 내림) */
  function rules(B) {
    var res = [], from = Date.now() - 14 * 864e5, cnt = {};
    arr('signs').forEach(function (g) { var t = T(g.ts); if (isFinite(t) && t >= from && g.kind) cnt[g.kind] = (cnt[g.kind] || 0) + 1; });
    Object.keys(cnt).forEach(function (k) { if (cnt[k] >= 3) res.push({ t: 'a', title: '최근 14일 산책에서 「' + k + '」 기록이 ' + cnt[k] + '번 함께 나타났습니다', body: '같은 점이 이어지면 날짜와 기록을 동물병원에 보여 주시길 바랍니다. 참고용 기록이며 진단이 아닙니다.' }); });
    return res;
  }

  function html() {
    var I = window.DSInsight, B = build(); if (!I || !B) return '';
    var nd = Object.keys(B.days).length, R = rules(B), A = I.analyze(B.days, B.meta, { outcomes: OUT });
    var h = '<div class="ar-sec" data-ds-new="2026-11-15">기록 조합 분석</div>';
    R.forEach(function (r) { h += '<div class="alert ' + r.t + '" style="margin:8px 0"><span class="ai">!</span><div><b>' + esc(r.title) + '</b><br>' + esc(r.body) + '</div></div>'; });
    if (!A.rows.length) return h + '<p class="tiny muted" style="margin:6px 0 0;line-height:1.6">기록한 날 ' + nd + '일 · 더 쌓이면 비교합니다.</p>';
    h += '<p class="tiny muted" style="margin:4px 0 8px;line-height:1.6">최근 ' + SPAN + '일 · 기록 ' + Object.keys(B.meta).length + '가지 비교</p><div class="ars">';
    /* 2026-11-26 시안 정리: 위 2개만 보이고 나머지는 접음(글 줄이기) */
    var one = function (r) {
      var col = r.level === 2 ? 'var(--signal,#d4472a)' : '#C2600F';
      return arowLite(r.labels.join(' + '), r.olabel, Math.round(r.ra * 100), Math.round(r.rb * 100), col, r.level === 2 ? '비교적 뚜렷' : '참고', I.sentence(r));
    }, top = A.rows.slice(0, 5);
    h += top.slice(0, 2).map(one).join('') + (top.length > 2 ? '<details class="ar-more"><summary>' + (top.length - 2) + '개 더 보기</summary>' + top.slice(2).map(one).join('') + '</details>' : '') + '</div>';
    return h;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function arowLite(label, sub, pct, base, col, tag, detail) {
    return '<details class="ar"><summary><span class="ar-h"><span class="ar-l"><b>' + esc(label) + '</b><small>→ ' + esc(sub) + ' · 아닌 날 ' + base + '%</small></span><em class="ar-lv ' + (tag === '참고' ? 'mid' : 'hi') + '">' + tag + '</em><span class="ar-p">' + pct + '%</span><i class="ar-i" aria-hidden="true">i</i></span>'
      + '<span class="ar-b"><u class="' + (tag === '참고' ? 'mid' : 'hi') + '" style="width:' + Math.max(3, Math.min(100, pct)) + '%;background:' + col + '"></u><s style="left:' + Math.max(0, Math.min(100, base)) + '%"></s></span></summary><div class="ar-d">' + esc(detail) + '</div></details>';
  }
  window.PetInsight = { html: html, build: build, rules: rules, FIELDS: FIELDS, OUT: OUT };
})();
