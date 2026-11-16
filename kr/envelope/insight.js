/* Envelope · 기록 조합 분석(2026-11-16 대표 지시) — 공통 엔진 /kr/datasmith-insight.js 를 씁니다.
   경조사 한 건을 한 묶음으로 보고(건 단위), 종류·관계·참석·초대·선물·요일·계절·연락처 기록을 하나·둘·셋씩 묶어
   결과(금액이 내 평소보다 큰 경조사 · 서로 주고받은 사이 · 참석한 경조사)와 비교합니다.
   FIELDS: 서버 표의 칸마다 어디에 쓰는지('-' 로 시작하면 쓰지 않는 이유). */
(function () {
  var FIELDS = {
    envelope_entries: { id: '-', user_id: '-', direction: '보낸·받은', kind: '경조사 종류', kind_label: '직접 적은 종류', event_date: '요일·계절', person: '주고받은 사이(사람별로 묶음)', relation: '관계', amount: '금액(결과)', gift: '선물', gift_label: '-:선물 이름(선물 여부로 셈)', attended: '참석(결과·조건)', invited: '초대받음', memo: '메모 낱말', created_at: '-', updated_at: '-' },
    envelope_contacts: { id: '-', user_id: '-', name: '연락처가 있는 사람', phone: '-:개인 정보', relation: '연락처의 관계', bank: '-:계좌 정보(분석에 쓰지 않음)', account_no: '-:계좌 정보', holder: '-:계좌 정보', memo: '-:메모', created_at: '-', updated_at: '-' }
  };
  var KIND = { wedding: '결혼', funeral: '장례', baby: '돌잔치·출산', birthday: '생신·환갑', housewarm: '집들이·개업', etc: '기타' }, REL = { family: '가족', relative: '친척', friend: '친구', school: '학교', work: '직장', acquaint: '지인', etc: '기타' };
  var SEASON = ['겨울', '겨울', '봄', '봄', '봄', '여름', '여름', '여름', '가을', '가을', '가을', '겨울'];
  var WD = '일월화수목금토';
  function all(q) { return Promise.resolve(q).then(function (r) { return (r && r.data) || []; }).catch(function () { return []; }); }
  function load() {
    var c = window.__dsGateSb, I = window.DSInsight; if (!c || !I) return null;
    return Promise.all([all(c.from('envelope_entries').select('id,direction,kind,kind_label,event_date,person,relation,amount,gift,attended,invited,memo').limit(5000)), all(c.from('envelope_contacts').select('name,relation').limit(3000))]).then(function (R) {
      var rows = R[0], ct = {}; R[1].forEach(function (x) { if (x.name) ct[x.name.trim()] = x.relation || ''; });
      if (rows.length < 8) return { days: {}, meta: {}, outcomes: {}, empty: '경조사 기록이 8건 넘게 쌓이면, 종류·관계·참석 기록이 겹친 경우를 비교해 보여 드립니다.' };
      var q = {}; ['in', 'out'].forEach(function (d) { var v = rows.filter(function (r) { return r.direction === d && +r.amount > 0; }).map(function (r) { return +r.amount; }); q[d] = v.length >= 4 ? I.quant(v, 0.75) : Infinity; });
      var gave = {}, got = {}; rows.forEach(function (r) { var p = (r.person || '').trim(); if (!p) return; if (r.direction === 'out') gave[p] = 1; else got[p] = 1; });
      var units = {}, meta = { out: { label: '내가 보낸 경조사' }, att: { label: '참석한 경조사' }, inv: { label: '초대받은 경조사' }, gift: { label: '현금 말고 선물·화환으로 한 경조사' }, wkend: { label: '주말 경조사' }, contact: { label: '연락처에 있는 사람' }, memo: { label: '메모를 남긴 경조사' } };
      rows.forEach(function (r) {
        var f = {}, o = {}, p = (r.person || '').trim(), dt = r.event_date ? new Date(r.event_date + 'T12:00:00') : null;
        f.out = r.direction === 'out'; f.att = !!r.attended; f.inv = !!r.invited; f.gift = !!(r.gift && r.gift !== 'cash') || !!r.gift_label; f.memo = !!(r.memo && r.memo.trim());
        f.contact = !!ct[p];
        var kind = (r.kind === 'etc' && r.kind_label) || KIND[r.kind] || r.kind || ''; if (kind) { var kk = 'k:' + kind; meta[kk] = meta[kk] || { label: kind + ' 경조사' }; f[kk] = true; }
        var rel = REL[r.relation || ct[p]] || r.relation || ct[p] || ''; if (rel) { var rk = 'r:' + rel; meta[rk] = meta[rk] || { label: '관계가 ' + rel + '인 사람' }; f[rk] = true; }
        if (dt && !isNaN(dt)) { var s = SEASON[dt.getMonth()]; meta['s:' + s] = meta['s:' + s] || { label: s + ' 경조사' }; f['s:' + s] = true; f.wkend = dt.getDay() === 0 || dt.getDay() === 6; var wd = 'w:' + WD[dt.getDay()]; meta[wd] = meta[wd] || { label: WD[dt.getDay()] + '요일 경조사' }; f[wd] = true; }
        if (/답례|돌려|갚/.test(r.memo || '')) { meta.ret = meta.ret || { label: '답례 메모가 있는 경조사' }; f.ret = true; }
        o.big = +r.amount > 0 ? (+r.amount >= q[r.direction]) : null;
        o.mutual = p ? !!(gave[p] && got[p]) : null;
        o.att = r.direction === 'out' ? !!r.attended : null;
        units[r.id] = { f: f, o: o };
      });
      /* 규칙: 받은 것이 더 많은 사람(아직 돌려드리지 못한 사이) — 대시보드에 이미 있는 목록과 겹치지 않게 숫자만 */
      return { days: units, meta: meta, units: true, unit: '건',
        outcomes: { big: { label: '금액이 내 평소보다 큰 경조사', exclude: [] }, mutual: { label: '서로 주고받은 사이의 경조사', exclude: ['contact'] }, att: { label: '직접 참석한 경조사', exclude: ['att'] } },
        empty: '경조사 기록이 더 쌓이면 종류·관계·참석 기록이 겹친 경우를 비교해 보여 드립니다.', note: '참고용 비교입니다. 금액 기준은 내 기록의 상위 25%이고, 기기에서만 계산합니다.' };
    });
  }
  window.DSInsightSvc = window.DSInsightSvc || {};
  window.DSInsightSvc.envelope = { load: load, FIELDS: FIELDS };
})();
