/* PROJECT · 기록 조합 분석(1차안, 2026-11-16) — 공통 엔진 /datasmith-insight.js 를 씁니다.
   할 일 한 개를 한 묶음(건 단위)으로 보고, 계획 종류·이어 준 서비스·미리 적어 둔 기간·요일 등을 묶어
   결과(기한 안에 마친 할 일)와 비교합니다. 결과 문장은 「함께 나타났습니다」로만 씁니다.
   FIELDS: 서버 표의 칸마다 어디에 쓰는지('-' 로 시작하면 쓰지 않는 이유). */
(function () {
  var FIELDS = {
    ds_proj: { id: '-', user_id: '-', kind: '계획 종류', title: '-:직접 적은 이름(분석에 쓰지 않음)', start_on: '-:시작일(할 일 기간으로 대신 봄)', due_on: '-:목표일(할 일 기한으로 대신 봄)', budget: '예산을 정한 계획', status: '-:진행 상태', note: '-:메모', created_at: '-', updated_at: '-', done_at: '-' },
    ds_proj_members: { id: '-', proj_id: '함께 관리하는 계획인지(함께하는 사람이 있으면)', user_id: '-', email: '-:연락용 메일(분석에 쓰지 않음)', role: '-:권한(분석에 쓰지 않음)', status: '-:함께하기를 누른 사람만 서버에서 셈(ds_proj_shared_ids)', invited_by: '-', created_at: '-', accepted_at: '-' },
    ds_proj_items: { id: '-', proj_id: '-', user_id: '-', type: '할 일·예산·메모 구분', title: '-:직접 적은 글', due_on: '기한(결과 기준)', done: '마침(결과)', done_at: '마친 날(결과)', amount: '-:금액(예산 화면에서 씀)', paid: '-:쓴 것 표시(예산 화면에서 씀)', note: '-:직접 적은 글(할 일 메모)', link_svc: '다른 서비스로 이어 준 할 일', sort: '-', created_at: '미리 적어 둔 기간', updated_at: '-' }
  };
  var KIND = { trip: '여행', move: '이사', baby: '출산 준비', job: '이직 준비', wedding: '결혼 준비', etc: '직접 만든' }, WD = '일월화수목금토';
  function all(q) { return Promise.resolve(q).then(function (r) { return (r && r.data) || []; }).catch(function () { return []; }); }
  function load() {
    var c = window.__dsGateSb, I = window.DSInsight; if (!c || !I) return null;
    return Promise.all([all(c.from('ds_proj').select('id,kind,budget').limit(60)), all(c.from('ds_proj_items').select('id,proj_id,type,due_on,done,done_at,link_svc,created_at').limit(20000)), all(c.rpc('ds_proj_shared_ids'))]).then(function (R) {
      var P = {}; R[0].forEach(function (p) { P[p.id] = p; });
      var T = R[1].filter(function (x) { return x.type === 'task' && x.due_on && (x.done || x.due_on < new Date().toISOString().slice(0, 10)); });
      if (T.length < 8) return { days: {}, meta: {}, outcomes: {}, empty: '기한이 있는 할 일이 8개 넘게 지나가면, 어떤 할 일을 기한 안에 마쳤는지 비교해 보여 드립니다.' };
      var units = {}, meta = { link: { label: '다른 서비스로 이어 준 할 일' }, early: { label: '2주 넘게 미리 적어 둔 할 일' }, budget: { label: '예산을 정한 계획의 할 일' }, wkend: { label: '기한이 주말인 할 일' }, shared: { label: '함께 관리하는 계획의 할 일' } };
      var SH = {}; (R[2] || []).forEach(function (id) { SH[typeof id === 'string' ? id : (id && id.ds_proj_shared_ids)] = true; });
      T.forEach(function (x) {
        var p = P[x.proj_id] || {}, f = {}, k = 'k:' + (KIND[p.kind] || '기타');
        meta[k] = meta[k] || { label: (KIND[p.kind] || '기타') + ' 계획의 할 일' }; f[k] = true;
        f.link = !!x.link_svc; f.budget = !!(+p.budget); f.shared = !!(SH[x.proj_id]);
        var dd = new Date(x.due_on + 'T12:00:00'); f.wkend = dd.getDay() === 0 || dd.getDay() === 6; var w = 'w:' + WD[dd.getDay()]; meta[w] = meta[w] || { label: WD[dd.getDay()] + '요일이 기한인 할 일' }; f[w] = true;
        f.early = !!(x.created_at && (dd - new Date(x.created_at)) / 864e5 > 14);
        units[x.id] = { f: f, o: { ontime: !!(x.done && x.done_at && String(x.done_at).slice(0, 10) <= x.due_on) } };
      });
      return { days: units, meta: meta, units: true, unit: '개', outcomes: { ontime: { label: '기한 안에 마친 할 일', exclude: [] } },
        empty: '할 일이 더 쌓이면 어떤 할 일을 기한 안에 마쳤는지 비교해 보여 드립니다.', note: '참고용 비교입니다. 기기에서만 계산합니다.' };
    });
  }
  window.DSInsightSvc = window.DSInsightSvc || {};
  window.DSInsightSvc.project = { load: load, FIELDS: FIELDS };
})();
