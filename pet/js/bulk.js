/* Pet · 공통 일괄 데이터 관리 엔진 (CSV · 엑셀 XLSX · AI 붙여넣기)
   - 모든 기록 유형(프로필·산책·몸무게·대변·소변·소변 pH)에 공통으로 사용합니다.
   - 기존 고유 ID가 있으면 수정, 없으면 신규로 반영합니다. 삭제는 '삭제' 표시 행만 명시적으로 처리합니다.
   - 반영 전 미리보기·검증을 거치고, 처리 이력과 되돌리기(복구)를 제공합니다.
   - 기록은 현재 선택된 강아지(또는 행별로 지정한 강아지)에 연결되며, 강아지별 데이터는 섞이지 않습니다. */
window.DS_PET_BULK = (function () {
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  const SHAPES = ['매우 딱딱함', '딱딱함', '약간 단단함', '적정 형태', '부드러움', '매우 무름', '물설사'];
  const POOP_COLORS = ['갈색(정상)', '검은색', '흰색·회색', '초록색', '붉은색(혈변)', '노란색', '기타'];
  const PEE_COLORS = ['매우 옅은 노란색', '옅은 노란색', '일반적인 노란색', '진한 노란색', '붉은색 또는 분홍색', '갈색', '기타'];
  const PEE_STATUS = ['정상적으로 배뇨', '소변량이 적음', '평소보다 자주 배뇨', '배뇨 시 힘을 줌', '배뇨 시 불편해 보임', '기타'];
  const UT_METHODS = ['시험지', '측정 기기', '동물병원', '기타'];
  const WATER_METHODS = ['물그릇', '급수기', '기타'];
  const SPECIES_KEYS = [['dog', '강아지'], ['cat', '고양이'], ['bird', '조류'], ['rabbit', '토끼'], ['hamster', '햄스터'], ['reptile', '파충류'], ['fish', '물고기'], ['other', '기타']];
  const SCHEMA_VERSION = 'bulk-1';
  const BEHAV_KINDS = ['긁기', '핥기', '깨물기', '문지르기', '귀 털기', '눈 비비기', '구토', '재채기·기침', '경련·쓰러짐'];
  const GROOM_KEY = { '목욕': 'bath', '미용': 'cut', '양치': 'teeth', '빗질': 'brush', '발톱 정리': 'nail' }, GROOM_NAME = { bath: '목욕', cut: '미용', teeth: '양치', brush: '빗질', nail: '발톱 정리' };

  /* ---------- 레지스트리: 기록 유형별 필드 정의 ---------- */
  const F = (k, header, type, opt) => Object.assign({ k: k, header: header, type: type, alias: [] }, opt || {});
  const TYPES = {
    pets: {
      label: '강아지 프로필', key: null, scope: 'global',
      fields: [
        F('name', '이름', 'text', { required: true, alias: ['이름', '강아지이름', '반려동물이름', 'name', 'dog_name'] }),
        F('species', '종', 'species', { alias: ['종', 'species'] }),
        F('breed', '품종', 'text', { alias: ['품종', 'breed'] }),
        F('birth', '생일', 'date', { alias: ['생일', '출생일', 'birth'] }),
        F('sex', '성별', 'text', { alias: ['성별', 'sex'] }),
        F('neutered', '중성화', 'bool', { alias: ['중성화', '중성화여부', 'neutered'] }),
        F('weight', '몸무게kg', 'number', { alias: ['몸무게kg', '몸무게', 'weight', 'weight_kg'] }),
        F('targetWeight', '목표몸무게kg', 'number', { alias: ['목표몸무게kg', '목표몸무게', 'target_weight', 'targetWeight'] }),
        F('allergies', '알러지', 'array', { alias: ['알러지', '알러전', 'allergies'] }),
        F('custom', '기타알러지', 'array', { alias: ['기타알러지', 'custom', 'custom_allergies'] }),
        F('conditions', '질환', 'array', { alias: ['질환', 'conditions'] })
      ],
      rows: function () { ensurePets(); return S.pets || []; },
      label3: function (r) { return r.name || ''; }
    },
    walks: {
      label: '산책 기록', key: 'walks', scope: 'pet',
      fields: [
        F('start', '산책시작', 'datetime', { required: true, alias: ['산책시작', '시작', '시작시간', 'start', 'start_at', 'walk_date', '날짜'] }),
        F('end', '산책종료', 'datetime', { alias: ['산책종료', '종료', '종료시간', 'end', 'end_at'] }),
        F('durationMin', '시간(분)', 'number', { alias: ['시간(분)', '산책시간(분)', '시간', 'duration_min', 'durationMinutes', 'duration'] }),
        F('distanceKm', '거리km', 'number', { alias: ['거리km', '거리', 'distance_km', 'distanceKm', 'distance'] }),
        F('place', '장소', 'text', { alias: ['장소', 'place'] }),
        F('intensity', '강도', 'text', { alias: ['강도', 'intensity'] }),
        F('weightKg', '몸무게kg', 'number', { alias: ['몸무게kg', '몸무게', 'weight_kg', 'weightKg'] }),
        F('note', '메모', 'text', { alias: ['메모', 'note', 'memo'] })
      ],
      rows: function () { return S.walks || []; },
      label3: function (r) { return [r.place || '', (r.durationMin || 0) + '분', (r.distanceKm || 0) + 'km'].filter(Boolean).join(' · '); }
    },
    weights: {
      label: '몸무게 기록', key: 'weights', scope: 'pet',
      fields: [
        F('date', '측정일', 'date', { required: true, alias: ['측정일', '날짜', 'date', 'measured_on'] }),
        F('kg', '몸무게kg', 'number', { required: true, alias: ['몸무게kg', '몸무게', 'kg', 'weight_kg'] }),
        F('bcs', 'BCS', 'number', { min: 1, max: 9, alias: ['BCS', 'bcs'] }),
        F('memo', '메모', 'text', { alias: ['메모', 'memo', 'note'] })
      ],
      rows: function () { return S.weights || []; },
      label3: function (r) { return (r.kg || 0) + 'kg' + (r.bcs ? ' · BCS ' + r.bcs : ''); }
    },
    poops: {
      label: '대변 기록', key: 'poops', scope: 'pet',
      fields: [
        F('ts', '배변시간', 'datetime', { required: true, alias: ['배변시간', '날짜·시간', '날짜', 'ts', 'datetime'] }),
        F('shape', '형태단계', 'shape', { required: true, alias: ['형태단계', '형태', '단단함', 'shape', '분변점수'] }),
        F('color', '색상', 'select', { options: POOP_COLORS, alias: ['색상', 'color'] }),
        F('mucus', '점액', 'bool', { alias: ['점액', '점액여부', 'mucus'] }),
        F('blood', '혈액', 'bool', { alias: ['혈액', '혈변', 'blood'] }),
        F('straining', '힘줌', 'bool', { alias: ['힘줌', '배변시힘을주는지', 'straining'] }),
        F('diarrhea', '설사', 'bool', { alias: ['설사', '설사여부', 'diarrhea'] }),
        F('photo', '사진URL', 'text', { alias: ['사진URL', '사진', 'photo'] }),
        F('memo', '메모', 'text', { alias: ['메모', '특이사항', 'memo', 'note'] })
      ],
      rows: function () { return S.poops || []; },
      label3: function (r) { return (SHAPES[(Number(r.shape) || 4) - 1] || '') + ' · ' + (r.color || ''); }
    },
    pees: {
      label: '소변 기록', key: 'pees', scope: 'pet',
      fields: [
        F('ts', '배뇨시간', 'datetime', { required: true, alias: ['배뇨시간', '날짜·시간', '날짜', 'ts', 'datetime'] }),
        F('color', '색상', 'select', { options: PEE_COLORS, alias: ['색상', '소변색상', 'color'] }),
        F('status', '배뇨상태', 'select', { options: PEE_STATUS, alias: ['배뇨상태', '상태', 'status'] }),
        F('amount', '소변량', 'text', { alias: ['소변량', 'amount'] }),
        F('discomfort', '불편함', 'bool', { alias: ['불편함', '불편함여부', 'discomfort'] }),
        F('memo', '메모', 'text', { alias: ['메모', '특이사항', 'memo', 'note'] })
      ],
      rows: function () { return S.pees || []; },
      label3: function (r) { return (r.color || '') + ' · ' + (r.status || ''); }
    },
    utests: {
      label: '소변 pH 검사', key: 'utests', scope: 'pet',
      fields: [
        F('ts', '검사시간', 'datetime', { required: true, alias: ['검사시간', '검사 날짜 및 시간', '날짜', 'ts'] }),
        F('ph', 'pH', 'number', { required: true, min: 1, max: 14, alias: ['pH', 'ph', '소변pH'] }),
        F('method', '검사방법', 'select', { options: UT_METHODS, alias: ['검사방법', 'method'] }),
        F('kit', '키트·제품', 'text', { alias: ['키트·제품', '검사제품', '검사키트', 'kit'] }),
        F('memo', '메모', 'text', { alias: ['메모', '특이사항', 'memo', 'note'] })
      ],
      rows: function () { return S.utests || []; },
      label3: function (r) { return 'pH ' + r.ph; }
    },
    waters: {
      label: '음수량 기록', key: 'waters', scope: 'pet',
      fields: [
        F('ts', '음수시간', 'datetime', { required: true, alias: ['음수시간', '날짜·시간', '날짜', 'ts'] }),
        F('ml', '음수량ml', 'number', { required: true, min: 0, alias: ['음수량ml', '음수량', 'ml', 'amount_ml'] }),
        F('method', '음수방식', 'select', { options: WATER_METHODS, alias: ['음수방식', '방식', 'method'] }),
        F('memo', '메모', 'text', { alias: ['메모', '특이사항', 'memo', 'note'] })
      ],
      rows: function () { return S.waters || []; },
      label3: function (r) { return (r.ml || 0) + 'ml' + (r.method ? ' · ' + r.method : ''); }
    },
    logs: {
      label: '급여 기록', key: 'logs', scope: 'pet',
      fields: [
        F('ts', '급여시간', 'datetime', { required: true, alias: ['급여시간', '날짜·시간', '날짜', 'ts'] }),
        F('name', '급여항목', 'text', { required: true, alias: ['급여항목', '이름', '사료명', 'name'] }),
        F('type', '종류', 'text', { alias: ['종류', '구분', 'type'] }),
        F('amount', '양', 'number', { min: 0, alias: ['양', '급여량', 'amount'] }),
        F('unit', '단위', 'text', { alias: ['단위', 'unit'] }),
        F('grams', '급여량g', 'number', { min: 0, alias: ['급여량g', '그램', 'grams'] }),
        F('memo', '메모', 'text', { alias: ['메모', 'memo', 'note'] })
      ],
      rows: function () { return S.logs || []; },
      label3: function (r) { return [r.name, r.amount != null ? (r.amount + (r.unit || 'g')) : ''].filter(Boolean).join(' · '); }
    },
    behaviors: {
      label: '행동 기록', key: 'behaviors', scope: 'pet',
      fields: [
        F('ts', '시간', 'datetime', { required: true, alias: ['시간', '날짜·시간', '날짜', 'ts'] }),
        F('kind', '행동', 'select', { required: true, options: BEHAV_KINDS, alias: ['행동', '종류', 'kind'] }),
        F('parts', '부위', 'array', { alias: ['부위', 'parts'] }),
        F('level', '정도', 'select', { options: ['가벼움', '보통', '심함'], alias: ['정도', 'level'] }),
        F('note', '메모', 'text', { alias: ['메모', 'note', 'memo'] })
      ],
      rows: function () { return S.behaviors || []; },
      label3: function (r) { return [r.kind, r.level].filter(Boolean).join(' · '); },
      post: function (r) { r.parts = r.parts || []; r.level = r.level || '보통'; r.note = r.note || ''; }
    },
    grooms: {
      label: '그루밍 기록', key: 'grooms', scope: 'pet',
      fields: [
        F('ts', '시간', 'datetime', { required: true, alias: ['시간', '날짜·시간', '날짜', 'ts'] }),
        F('kind', '그루밍', 'select', { required: true, options: ['목욕', '양치', '빗질', '발톱 정리'], alias: ['그루밍', '종류', 'kind'] }),
        F('how', '방법', 'text', { alias: ['방법', '어떻게', 'how'] }),
        F('shop', '미용실', 'text', { alias: ['미용실', '가게', 'shop'] }),
        F('cost', '비용', 'number', { min: 0, max: 10000000, alias: ['비용', '금액', 'cost'] }),
        F('products', '사용한 제품', 'array', { alias: ['사용한 제품', '제품', 'products'] }),
        F('note', '메모', 'text', { alias: ['메모', '특이사항', 'note', 'memo'] })
      ],
      rows: function () { return S.grooms || []; },
      label3: function (r) { return [GROOM_NAME[r.kind] || r.kind, r.how].filter(Boolean).join(' · '); },
      post: function (r) {
        r.kind = GROOM_KEY[r.kind] || r.kind || 'bath';
        if (!r.how && (r.kind === 'bath' || r.kind === 'nail')) r.how = r.shop ? '미용실 방문' : '보호자가 직접';
        r.shop = r.shop || ''; r.cost = +r.cost || 0; r.products = r.products || []; r.prodText = ''; r.withs = []; r.skin = []; r.gum = []; r.tartar = ''; r.note = r.note || '';
        if (r.kind === 'brush') { r.tangle = ''; r.shed = ''; r.eyeGunk = ''; r.tear = ''; r.ear = []; }
        if (r.kind === 'nail') { r.paws = []; r.nailLen = ''; r.bleed = ''; r.pad = []; r.toes = []; }
      }
    },
    meds: {
      label: '약', key: 'meds', scope: 'pet',
      fields: [
        F('name', '약 이름', 'text', { required: true, alias: ['약 이름', '약이름', '약', 'name'] }),
        F('dose', '1회 투여량', 'text', { alias: ['1회 투여량', '한 번에 먹이는 양', '양', '용량', 'dose'] }),
        F('times', '투약 시각', 'array', { required: true, alias: ['투약 시각', '먹이는 시각', '시각', '시간', 'times'] }),
        F('start', '시작한 날', 'date', { alias: ['시작한 날', '시작일', 'start'] }),
        F('end', '끝나는 날', 'date', { alias: ['끝나는 날', '종료일', 'end'] }),
        F('memo', '메모', 'text', { alias: ['메모', 'memo', 'note'] })
      ],
      rows: function () { return S.meds || []; },
      label3: function (r) { return [r.name, (r.times || []).join(' · ')].filter(Boolean).join(' · '); },
      post: function (r) {
        r.times = (r.times || []).map(function (t) { var m = String(t).match(/(\d{1,2}):(\d{2})/); return m ? pad(+m[1]) + ':' + m[2] : ''; }).filter(function (t, i, a) { return t && a.indexOf(t) === i; }).sort();
        r.dose = r.dose || ''; r.memo = r.memo || ''; r.end = r.end || ''; r.start = r.start || dkey(); r.hist = [];
      }
    },
    vax: {
      label: '접종 기록', key: 'vax', scope: 'pet',
      fields: [
        F('name', '접종 이름', 'text', { required: true, alias: ['접종 이름', '백신', '접종', 'name'] }),
        F('date', '접종일', 'date', { required: true, alias: ['접종일', '날짜', 'date'] }),
        F('dose', '차수', 'number', { min: 1, max: 20, alias: ['차수', 'dose'] }),
        F('hospital', '병원', 'text', { alias: ['병원', '동물병원', 'hospital'] }),
        F('nextDue', '다음 예정일', 'date', { alias: ['다음 예정일', '다음접종', 'nextDue', 'next'] }),
        F('note', '메모', 'text', { alias: ['메모', 'note', 'memo'] })
      ],
      rows: function () { return S.vax || []; },
      label3: function (r) { return [r.name, r.dose ? r.dose + '차' : ''].filter(Boolean).join(' · '); },
      post: function (r) {
        var defs = []; try { defs = (typeof VAX_DB !== 'undefined' && S.pet && VAX_DB[S.pet.species]) || []; } catch (e) {}
        var d = defs.filter(function (x) { return x.name === r.name; })[0] || defs.filter(function (x) { return r.name.indexOf(x.name) >= 0 || x.name.indexOf(r.name) >= 0; })[0];
        r.key = d ? d.key : 'custom-' + r.name; r.months = d ? d.months : 12; r.dose = +r.dose || 1;
        if (!r.nextDue) { try { r.nextDue = dkey(addMonths(dparse(r.date), r.months)); } catch (e) { r.nextDue = ''; } }
        r.hospital = r.hospital || ''; r.vet = ''; r.note = r.note || ''; r.photo = '';
      }
    },
    visits: {
      label: '병원 기록', key: 'visits', scope: 'pet',
      fields: [
        F('date', '진료일', 'date', { required: true, alias: ['진료일', '날짜', 'date'] }),
        F('hospital', '병원', 'text', { alias: ['병원', '동물병원', 'hospital'] }),
        F('reason', '진료 이유', 'text', { required: true, alias: ['진료 이유', '이유', 'reason'] }),
        F('diagnosis', '진단', 'text', { alias: ['진단', 'diagnosis'] }),
        F('cost', '진료비', 'number', { min: 0, max: 100000000, alias: ['진료비', '비용', '금액', 'cost'] }),
        F('note', '메모', 'text', { alias: ['메모', 'note', 'memo'] })
      ],
      rows: function () { return S.visits || []; },
      label3: function (r) { return [r.hospital, r.reason].filter(Boolean).join(' · '); },
      post: function (r) { r.hospital = r.hospital || ''; r.diagnosis = r.diagnosis || ''; r.cost = +r.cost || 0; r.note = r.note || ''; }
    },
  };
  const TYPE_ORDER = ['pets', 'walks', 'logs', 'waters', 'poops', 'pees', 'behaviors', 'meds', 'grooms', 'vax', 'weights', 'visits', 'utests'];

  /* ---------- 파서: JSON / CSV / 탭 구분 표 ---------- */
  function parseDelimited(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const firstLine = clean.split(/\r?\n/)[0] || '';
    const delim = firstLine.indexOf('\t') >= 0 ? '\t' : ',';
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (q) { if (ch === '"') { if (clean[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
      if (ch === '"') { q = true; continue; }
      if (ch === delim) { row.push(cell); cell = ''; continue; }
      if (ch === '\r') continue;
      if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; continue; }
      cell += ch;
    }
    if (cell.length > 0 || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(c => String(c).trim() !== ''));
  }
  function parseInput(text) {
    const t = String(text || '').trim();
    if (!t) return { kind: 'empty', objects: [] };
    if ((t[0] === '[' || t[0] === '{')) {
      try {
        let obj = JSON.parse(t);
        if (!Array.isArray(obj)) obj = [obj];
        if (obj.length && typeof obj[0] === 'object' && obj[0] !== null && !Array.isArray(obj[0])) return { kind: 'json', objects: obj };
        if (!obj.length) return { kind: 'json', objects: [] };
      } catch (e) { /* JSON이 아니면 표로 처리 */ }
    }
    const grid = parseDelimited(t);
    if (grid.length >= 1) {
      const head = grid[0].map(h => String(h).trim());
      const objects = grid.slice(1).map(r => { const o = {}; head.forEach((h, i) => { o[h] = (r[i] || '').trim(); }); return o; });
      return { kind: 'table', objects: objects, headers: head };
    }
    return { kind: 'empty', objects: [] };
  }

  /* ---------- 필드 매핑 · 값 정규화 ---------- */
  function fieldByHeader(type, header) {
    const h = String(header || '').trim().toLowerCase();
    const fs = TYPES[type].fields;
    let f = fs.find(f => f.header.toLowerCase() === h) || fs.find(f => f.alias.concat([f.k]).some(a => a.toLowerCase() === h));
    if (!f) f = fs.find(f => f.alias.concat([f.header]).some(a => h && a.toLowerCase().indexOf(h) >= 0 && h.length >= 2));
    return f || null;
  }
  const TRUTHY = ['y', 'yes', 'true', '1', 'o', '예', '참', '있음', '함'];
  const FALSY = ['n', 'no', 'false', '0', 'x', '아니오', '아니요', '없음', '아님', '-'];
  function normBool(raw) {
    const v = String(raw || '').trim().toLowerCase();
    if (!v) return { ok: true, val: false };
    if (TRUTHY.indexOf(v) >= 0) return { ok: true, val: true };
    if (FALSY.indexOf(v) >= 0) return { ok: true, val: false };
    return { ok: false, err: '예/아니오 형식' };
  }
  function normDate(raw) {
    if (raw instanceof Date && !isNaN(raw.getTime())) return { ok: true, val: raw.getFullYear() + '-' + pad(raw.getMonth() + 1) + '-' + pad(raw.getDate()) };
    const m = String(raw || '').trim().match(/^(\d{4})[.\-\/年]?(\d{1,2})[.\-\/月]?(\d{1,2})/);
    if (!m) return { ok: false, err: 'YYYY-MM-DD 형식' };
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (isNaN(d.getTime())) return { ok: false, err: 'YYYY-MM-DD 형식' };
    return { ok: true, val: d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) };
  }
  function normDateTime(raw) {
    if (raw instanceof Date && !isNaN(raw.getTime())) { const d = raw; return { ok: true, val: new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()).toISOString() }; }
    const s = String(raw || '').trim().replace('T', ' ');
    let m = s.match(/^(\d{4})[.\-\/]?(\d{1,2})[.\-\/]?(\d{1,2})(?:[ T\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) { const d2 = new Date(s); if (!isNaN(d2.getTime())) return { ok: true, val: d2.toISOString() }; return { ok: false, err: 'YYYY-MM-DD HH:MM 형식' }; }
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 0), Number(m[5] || 0), Number(m[6] || 0));
    if (isNaN(d.getTime())) return { ok: false, err: 'YYYY-MM-DD HH:MM 형식' };
    return { ok: true, val: d.toISOString() };
  }
  function normValue(f, raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (f.type === 'text') return { ok: true, val: s };
    if (f.type === 'number') { if (s === '') return f.required ? { ok: false, err: '필수 항목' } : { ok: true, val: null }; const v = Number(s.replace(/,/g, '')); if (!isFinite(v)) return { ok: false, err: '숫자 형식' }; if (f.min !== undefined && (v < f.min || v > f.max)) return { ok: false, err: f.min + '에서 ' + f.max + ' 사이 값' }; return { ok: true, val: v }; }
    if (f.type === 'bool') return normBool(s);
    if (f.type === 'date') { if (!s) return f.required ? { ok: false, err: '필수 항목' } : { ok: true, val: '' }; return normDate(s); }
    if (f.type === 'datetime') { if (!s) return f.required ? { ok: false, err: '필수 항목' } : { ok: true, val: '' }; return normDateTime(s); }
    if (f.type === 'species') {
      if (!s) return { ok: true, val: 'dog' };
      const hit = SPECIES_KEYS.find(k => k[0] === s.toLowerCase() || k[1] === s);
      return hit ? { ok: true, val: hit[0] } : { ok: false, err: '강아지·고양이·조류·토끼·햄스터·파충류·물고기·기타 중 선택' };
    }
    if (f.type === 'select') {
      if (!s) return { ok: true, val: '' };
      const hit = (f.options || []).find(o => o === s || o.replace(/[^가-힣]/g, '') === s.replace(/[^가-힣]/g, ''));
      return hit ? { ok: true, val: hit } : { ok: false, err: '허용값: ' + (f.options || []).join('/') };
    }
    if (f.type === 'shape') {
      if (s === '') return { ok: false, err: '필수 항목 (1~7)' };
      const n = Number(s);
      if (!isFinite(n) || n < 1 || n > 7) return { ok: false, err: '1~7 사이 숫자' };
      return { ok: true, val: n };
    }
    if (f.type === 'array') { if (!s) return { ok: true, val: [] }; return { ok: true, val: s.split(/[;|,、]/).map(x => x.trim()).filter(Boolean) }; }
    return { ok: true, val: s };
  }

  /* ---------- 행 분류: 신규 · 수정 · 변경 없음 · 중복 의심 · 오류 · 연결 필요 ---------- */
  let PLAN = null; // { type, rows:[{raw, rec, op, status, errs, include, petId, dupOf}], parsedKind, file, method }
  function sameVal(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function dupSuspect(type, rec) {
    const t = TYPES[type]; if (!t.key) return null;
    if (t.post) { rec = clone(rec); try { t.post(rec); } catch (e) {} }
    const list = t.rows() || [];
    const sig = function (r) {
      if (type === 'walks') return dtsIso(r.start);
      if (type === 'weights' || type === 'visits' || type === 'vax') return r.date;
      if (type === 'meds') return r.name;
      return dtsIso(r.ts);
    };
    const hit = list.find(x => x.id !== rec.id && sig(x) === sig(rec) && JSON.stringify(t.label3(x)) === JSON.stringify(t.label3(rec)));
    return hit ? hit.id : null;
  }
  function dtsIso(iso) { try { const d = new Date(iso); return isNaN(d.getTime()) ? '' : d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); } catch (e) { return ''; } }
  function classify(type, objects, file, method) {
    ensurePets();
    const t = TYPES[type];
    const seenIds = {}; let dupIdSeen = false;
    const rows = objects.map(raw => {
      const row = { raw: raw, rec: {}, errs: [], status: 'ok', op: 'insert', include: true, petId: null, dupOf: null, editable: true };
      // 1) ID
      const idRaw = Object.keys(raw).find(h => h.toLowerCase() === 'id' || h === '고유ID' || h === '아이디');
      const idVal = idRaw ? String(raw[idRaw] || '').trim() : '';
      if (idVal) { if (seenIds[idVal]) { row.errs.push('ID 중복(같은 파일)'); dupIdSeen = true; } seenIds[idVal] = 1; }
      // 2) 강아지 연결
      if (t.scope === 'pet') {
        const pk = Object.keys(raw).find(h => ['강아지', '강아지이름', '반려동물', '반려견', 'dog_name', 'pet', 'pet_name', 'dog'].indexOf(h.trim()) >= 0);
        const pv = pk ? String(raw[pk] || '').trim() : '';
        if (pv && S.pet && pv !== (S.pet.name || '')) {
          const other = (S.pets || []).find(p => (p.name || '') === pv);
          if (other && other.id !== S.activePetId) { row.petId = other.id; row.status = 'petneed'; }
          else if (!other) { row.errs.push('강아지 연결'); row.status = 'error'; }
        }
        row.petId = row.petId || S.activePetId;
      }
      // 3) 필드 변환
      const mapped = {};
      Object.keys(raw).forEach(h => { const f = fieldByHeader(type, h); if (f && !mapped[f.k]) { const r = normValue(f, raw[h]); if (r.ok) mapped[f.k] = r.val; else { row.errs.push(f.header + ': ' + r.err); } } });
      t.fields.forEach(f => { if (f.required && (mapped[f.k] === undefined || mapped[f.k] === '' || mapped[f.k] === null)) row.errs.push(f.header + ': 필수 항목'); });
      row.rec = mapped;
      // 4) 삭제 표시
      const dk = Object.keys(raw).find(h => h.trim() === '삭제' || h.trim().toLowerCase() === 'delete');
      const del = dk ? String(raw[dk] || '').trim() : '';
      if (del && !normBool(del).val && del !== '') { /* 값이 참이 아니면 무시 */ }
      if (del && normBool(del).val) row.op = 'delete';
      // 5) op 판정
      const exists = idVal ? (t.scope === 'global' ? (S.pets || []) : (t.rows() || [])).find(x => x.id === idVal) : null;
      if (exists) {
        row.exist = exists;
        if (row.op !== 'delete') {
          const t2 = TYPES[type];
          const changed = t2.fields.some(f => f.k in mapped && !sameVal(exists[f.k], mapped[f.k]));
          row.op = changed ? 'update' : 'same';
        }
        row.rec.id = idVal;
      } else {
        row.op = row.op === 'delete' ? 'error' : 'insert';
        if (row.op === 'error') row.errs.push('삭제 표시가 있지만 없는 ID');
        if (idVal) { row.rec.id = idVal; if (dupIdSeen && rows_dup_id(row)) {} }
        else row.rec.id = uid();
      }
      if (row.op === 'insert' && t.scope === 'pet') {
        const dup = dupSuspect(type, Object.assign({}, row.rec, { id: exists ? exists.id : row.rec.id }));
        if (dup) { row.dupOf = dup; row.status = 'dup'; }
      }
      if (row.errs.length) row.status = 'error';
      row.include = row.status !== 'error';
      return row;
    });
    PLAN = { type: type, rows: rows, file: file || '', method: method || '', ts: new Date().toISOString(), schemaVersion: SCHEMA_VERSION, activePet: (S.pet && S.pet.name) || '' };
    return PLAN;
  }
  function rows_dup_id() { return false; }

  const H = {};
  H.__test = { normValue: normValue, normDateTime: normDateTime, parseDelimited: parseDelimited, fieldByHeader: fieldByHeader };

/* ---------- 미리보기 ---------- */
  const ST_LABEL = { ok: '', dup: '중복 의심', petneed: '연결 필요', error: '오류' };
  function planCounts() {
    const p = PLAN; const c = { insert: 0, update: 0, same: 0, del: 0, dup: 0, petneed: 0, error: 0, apply: 0 };
    p.rows.forEach(r => {
      if (r.op === 'delete') c.del++;
      else if (r.op === 'insert') c.insert++;
      else if (r.op === 'update') c.update++;
      else c.same++;
      if (r.status === 'dup') c.dup++;
      if (r.status === 'petneed') c.petneed++;
      if (r.status === 'error') c.error++;
      if (r.include && r.status !== 'error' && r.op !== 'same') c.apply++;
    });
    return c;
  }
  function fieldInput(rowIdx, f, val) {
    const idv = 'bIn-' + rowIdx + '-' + f.k;
    if (f.type === 'bool') return '<label class="h-check"><input type="checkbox" data-bi="' + rowIdx + '" data-bf="' + f.k + '" id="' + idv + '" ' + (val ? 'checked' : '') + '> ' + f.header + '</label>';
    if (f.type === 'select' || f.type === 'species') {
      const opts = f.type === 'species' ? SPECIES_KEYS.map(k => [k[0], k[1]]) : (f.options || []).map(o => [o, o]);
      return '<select class="select" data-bi="' + rowIdx + '" data-bf="' + f.k + '" id="' + idv + '"><option value=""></option>' + opts.map(o => '<option value="' + o[0] + '" ' + (val === o[0] ? 'selected' : '') + '>' + o[1] + '</option>').join('') + '</select>';
    }
    const t = f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'datetime' ? 'datetime-local' : 'text';
    let v = val == null ? '' : val;
    if (f.type === 'datetime' && v) { try { const d = new Date(v); v = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); } catch (e) {} }
    if (f.type === 'array' && Array.isArray(v)) v = v.join(', ');
    return '<input class="input" type="' + t + '" data-bi="' + rowIdx + '" data-bf="' + f.k + '" id="' + idv + '" value="' + esc(String(v)) + '">';
  }
  function changedFields(r) {
    if (!r.exist) return [];
    return TYPES[PLAN.type].fields.filter(f => f.k in r.rec && !sameVal(r.exist[f.k], r.rec[f.k]));
  }
  function renderPreview() {
    if (!PLAN) return;
    const t = TYPES[PLAN.type], c = planCounts();
    const rows = PLAN.rows.map((r, i) => {
      const cf = changedFields(r);
      const badge = r.status === 'error' ? '<span class="b-badge err">오류</span>' : r.status === 'dup' ? '<span class="b-badge dup">중복 의심</span>' : r.status === 'petneed' ? '<span class="b-badge pet">연결 필요</span>' : r.op === 'delete' ? '<span class="b-badge del">삭제 예정</span>' : r.op === 'insert' ? '<span class="b-badge new">신규</span>' : r.op === 'update' ? '<span class="b-badge upd">수정</span>' : '<span class="b-badge same">변경 없음</span>';
      const petTxt = r.petId && S.pet && r.petId !== S.activePetId ? ((S.pets.find(p => p.id === r.petId) || {}).name || '다른 강아지') : '';
      const errs = r.errs.length ? '<div class="b-errs">' + esc(r.errs.join(' · ')) + '</div>' : '';
      const petSel = r.status === 'petneed' ? '<div class="field" style="margin-top:6px"><label>연결할 강아지</label><select class="select" data-bp="' + i + '">' + (S.pets || []).map(p => '<option value="' + p.id + '" ' + (p.id === r.petId ? 'selected' : '') + '>' + esc(p.name || '이름없음') + '</option>').join('') + '</select></div>' : '';
      const editable = r.status !== 'error' || r.errs.every(x => x.indexOf('필수') >= 0 || x.indexOf('형식') >= 0);
      return '<details class="b-row"><summary><label class="b-ck"><input type="checkbox" data-bck="' + i + '" ' + (r.include ? 'checked' : '') + '></label>'
        + badge + '<span class="b-lab">' + esc(t.label3(Object.assign({}, r.exist, r.rec)) || '(빈 행)') + '</span>'
        + (petTxt ? '<small>→ ' + esc(petTxt) + '</small>' : '')
        + (cf.length ? '<small>' + esc(cf.map(f => f.header).join(',')) + ' 변경</small>' : '') + errs + '</summary>'
        + '<div class="b-edit">' + (r.op === 'delete' ? '<div class="tiny muted">삭제 표시한 기록입니다. 내용을 바꾸려면 삭제 표시를 지워 주시길 바랍니다.</div>' : t.fields.map(f => '<div class="field" style="margin-top:6px"><label>' + f.header + (f.required ? ' · 필수' : '') + '</label>' + fieldInput(i, f, f.k in r.rec ? r.rec[f.k] : '') + '</div>').join('')) + petSel + '</div></details>';
    }).join('');
    openModal('<div class="m-head"><div><h3>미리보기 · ' + esc(t.label) + '</h3><div class="s">' + esc(PLAN.file || '붙여넣은 데이터') + ' · 스키마 ' + esc(PLAN.schemaVersion) + '</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>'
      + '<div class="m-body"><div class="b-counts">'
      + [['신규 등록', c.insert], ['기존 수정', c.update], ['변경 없음', c.same], ['중복 의심', c.dup], ['연결 필요', c.petneed], ['삭제 예정', c.del], ['오류', c.error]].map(x => '<div class="b-cnt' + (x[1] ? ' on' : '') + '"><b>' + x[1] + '건</b><span>' + x[0] + '</span></div>').join('')
      + '</div><div class="tiny muted" style="margin:8px 4px 2px">ID가 있는 행은 그 기록을 고치고, 없는 행은 새로 등록합니다. 오류가 있는 행은 펼쳐서 고치거나 제외할 수 있습니다. 오류 행은 선택해도 반영되지 않습니다.</div>'
      + '<div class="b-rows">' + (rows || '<div class="h-empty">읽을 데이터가 없습니다.</div>') + '</div></div>'
      + '<div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button><button class="btn btn-primary" style="flex:1" data-act="b-apply" ' + (c.apply || c.del ? '' : 'disabled') + '>선택 항목 반영 (' + c.apply + '건' + (c.del ? ' + 삭제 ' + c.del + '건' : '') + ')</button></div>', true);
  }
  function revalidateRow(i) {
    const r = PLAN.rows[i], t = TYPES[PLAN.type];
    r.errs = [];
    t.fields.forEach(f => {
      if (f.required && (r.rec[f.k] === undefined || r.rec[f.k] === '' || r.rec[f.k] === null)) r.errs.push(f.header + ': 필수 항목');
    });
    if (r.op === 'insert' && t.scope === 'pet') { const dup = dupSuspect(PLAN.type, Object.assign({}, r.rec, r.exist ? { id: r.exist.id } : {})); r.dupOf = dup; r.status = dup ? 'dup' : 'ok'; } else if (r.status !== 'error') r.status = 'ok';
    if (r.errs.length) r.status = 'error';
  }
  function applySelected() {
    const p = PLAN; if (!p) return;
    const counts = applyPlan(p);
    PLAN = null;
    save(); render(); closeModal();
    toast('일괄 반영을 마쳤습니다. 신규 ' + counts.ins + ' · 수정 ' + counts.upd + ' · 삭제 ' + counts.del + ' · 제외 ' + (counts.skip + (p.rows.length - counts.ins - counts.upd - counts.del)) + '건');
  }
  function applyPlan(p) {
    ensurePets();
    const t = TYPES[p.type], key = t.key;
    const changes = []; const counts = { ins: 0, upd: 0, del: 0, skip: 0 };
    p.rows.forEach(r => {
      if (!r.include || r.status === 'error') { if (r.status === 'error') counts.skip++; return; }
      if (r.op === 'same') { counts.skip++; return; }
      if (r.op === 'delete') {
        if (r.exist) {
          if (t.scope === 'global') { S.pets = (S.pets || []).filter(x => x.id !== r.exist.id); }
          else if (r.petId && r.petId !== S.activePetId) { const b = storeBucket(r.petId, key); S.store[r.petId][key] = b.filter(x => x.id !== r.exist.id); }
          else { S[key] = (S[key] || []).filter(x => x.id !== r.exist.id); }
          changes.push({ op: 'del', key: key, petId: r.petId || null, before: clone(r.exist) });
          counts.del++;
        }
        return;
      }
      const rec = Object.assign({}, r.rec); if (!rec.by) rec.by = '나';
      if (!r.exist && t.post) t.post(rec);
      if (r.exist) {
        const before = {}; Object.keys(rec).forEach(k => { before[k] = clone(r.exist[k]); });
        Object.assign(r.exist, rec);
        changes.push({ op: 'upd', key: key, petId: r.petId || null, id: r.exist.id, before: before });
        counts.upd++;
      } else {
        if (r.petId && r.petId !== S.activePetId) {
          const b = storeBucket(r.petId, key); rec.id = rec.id || uid(); b.push(rec);
          changes.push({ op: 'ins', key: key, petId: r.petId, id: rec.id });
        } else if (t.scope === 'global') {
          rec.id = rec.id || uid();
          S.pets = S.pets || []; S.pets.push(rec);
          S.store = S.store || {}; S.store[rec.id] = S.store[rec.id] || {};
          PET_KEYS.forEach(k2 => { S.store[rec.id][k2] = Array.isArray(S.store[rec.id][k2]) ? S.store[rec.id][k2] : (k2 === 'care' ? {} : []); });
          changes.push({ op: 'ins', key: null, petId: null, id: rec.id, pet: true });
        } else {
          rec.id = rec.id || uid(); S[key] = S[key] || []; S[key].push(rec);
          changes.push({ op: 'ins', key: key, petId: null, id: rec.id });
        }
        counts.ins++;
      }
    });
    ensurePets();
    S.bulkHistory = S.bulkHistory || [];
    S.bulkHistory.unshift({ id: uid(), ts: new Date().toISOString(), type: p.type, typeLabel: t.label, file: p.file, method: p.method, schemaVersion: p.schemaVersion, counts: counts, changes: changes.slice(0, 200) });
    if (S.bulkHistory.length > 50) S.bulkHistory.length = 50;
    return counts;
  }
  function storeBucket(petId, key) {
    S.store = S.store || {};
    S.store[petId] = S.store[petId] || {};
    if (!Array.isArray(S.store[petId][key])) S.store[petId][key] = [];
    return S.store[petId][key];
  }
  function rollback(hid) {
    const h = (S.bulkHistory || []).find(x => x.id === hid); if (!h) return;
    if (!window.confirm('이 작업(' + h.typeLabel + ' · ' + new Date(h.ts).toLocaleString() + ')을 되돌리시겠습니까? 이 변경만 취소됩니다.')) return;
    ensurePets();
    h.changes.slice().reverse().forEach(ch => {
      if (ch.op === 'ins') {
        if (ch.pet) { S.pets = (S.pets || []).filter(x => x.id !== ch.id); delete S.store[ch.id]; }
        else if (ch.petId) { if (S.store[ch.petId] && Array.isArray(S.store[ch.petId][ch.key])) S.store[ch.petId][ch.key] = S.store[ch.petId][ch.key].filter(x => x.id !== ch.id); }
        else if (S[ch.key]) S[ch.key] = S[ch.key].filter(x => x.id !== ch.id);
      } else if (ch.op === 'upd') {
        let arr = null;
        if (ch.petId && S.store[ch.petId]) arr = S.store[ch.petId][ch.key];
        else if (ch.petId === null && S[ch.key]) arr = S[ch.key];
        const it = arr && arr.find(x => x.id === ch.id);
        if (it) Object.keys(ch.before).forEach(k => { it[k] = clone(ch.before[k]); });
      } else if (ch.op === 'del') {
        if (ch.petId && ch.petId !== S.activePetId) { storeBucket(ch.petId, ch.key).push(clone(ch.before)); }
        else { S[ch.key] = S[ch.key] || []; S[ch.key].push(clone(ch.before)); }
      }
    });
    S.bulkHistory = (S.bulkHistory || []).filter(x => x.id !== hid);
    ensurePets(); save(); render();
    toast('되돌렸습니다. 이 일괄 작업을 취소했습니다');
  }

  /* ---------- 템플릿 · 엑셀 · 지시문 ---------- */
  const LABEL2TYPE = {}; TYPE_ORDER.forEach(k => { LABEL2TYPE[TYPES[k].label] = k; });
  function headersFor(type) { return TYPES[type].fields.map(f => f.header).concat(['ID', '강아지', '삭제']); }
  function objRow(type, rec) { return TYPES[type].fields.map(f => { let v = rec[f.k]; if (Array.isArray(v)) v = v.join(', '); return v == null ? '' : String(v); }).concat([rec.id || '', '', '']); }
  function dlBlob(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000); }
  function templateCsv(type) {
    const t = TYPES[type];
    const sample = {}; t.fields.forEach(f => { sample[f.k] = f.type === 'bool' ? '아니오' : f.type === 'select' ? (f.options[0] || '') : f.type === 'shape' ? 4 : ''; });
    const lines = [headersFor(type).map(csvCell).join(',')];
    if (t.scope === 'pet') lines.push(headersFor(type).map((h, i) => i === 0 ? csvCell({ walks: '2026-11-06 07:30', weights: '2026-11-06', poops: '2026-11-06 08:10', pees: '2026-11-06 08:10', utests: '2026-11-06 08:00' }[type] || '') : i === 1 ? csvCell({ weights: '5.2', poops: '4', pees: '옅은 노란색', utests: '6.5' }[type] || '') : csvCell('')).join(','));
    else lines.push(['몽치', 'dog', '말티즈', '2022-03-14', '남아', '예', '5.2', '5.0', '닭고기, 밀', '', '아토피성 피부염', '', '', ''].map(csvCell).join(','));
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }
  function csvCell(v) { const s = String(v == null ? '' : v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function hasXlsx() { return typeof ExcelJS !== 'undefined'; }
  /* 엑셀 도구(약 1MB)는 처음 화면에서 받지 않고, 엑셀을 쓸 때 한 번 받습니다(2026-11-25 대표 「로딩이 느리다」) */
  let xlsxP = null; const XBASE = ((document.currentScript && document.currentScript.src) || '').replace(/bulk\.js[^/]*$/, '');
  function needXlsx(fn) { return function () { const a = arguments, self = this; if (hasXlsx()) return fn.apply(self, a);
    if (!xlsxP) xlsxP = new Promise(function (ok, no) { const sc = document.createElement('script'); sc.src = XBASE + 'vendor/exceljs.min.js'; sc.onload = ok; sc.onerror = function () { xlsxP = null; no(); }; document.head.appendChild(sc); });
    toast('엑셀 기능을 불러오는 중입니다'); xlsxP.then(function () { fn.apply(self, a); }, function () { fn.apply(self, a); }); }; }
  const downloadXlsx = needXlsx(function downloadXlsx_(type) {
    if (!hasXlsx()) { toast('엑셀 기능을 불러오지 못했습니다. CSV 템플릿을 이용해 주시길 바랍니다'); return; }
    const t = TYPES[type], wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('데이터-' + type);
    ws.addRow(headersFor(type));
    (t.rows() || []).forEach(rec => ws.addRow(objRow(type, rec)));
    const code = wb.addWorksheet('코드·선택값');
    code.addRow(['기록 유형', '필드', '허용값 / 형식']);
    TYPE_ORDER.forEach(k => TYPES[k].fields.forEach(f => code.addRow([TYPES[k].label, f.header, f.type === 'select' ? (f.options || []).join(' / ') : f.type === 'shape' ? '1~7 (7단계 분변 점수)' : f.type === 'bool' ? '예 / 아니오' : f.type === 'datetime' ? 'YYYY-MM-DD HH:MM' : f.type === 'date' ? 'YYYY-MM-DD' : f.type === 'species' ? '강아지 / 고양이 / 조류 / 토끼 / 햄스터 / 파충류 / 물고기 / 기타' : f.type === 'array' ? '쉼표로 구분' : '자유 입력'])));
    const guide = wb.addWorksheet('안내');
    [['Pet 일괄 편집 파일 안내'], ['1. 데이터 시트의 기존 행을 고치면 그 기록이 바뀝니다 (ID 기준).'], ['2. 새 행을 추가하면 신규 기록으로 등록됩니다 (ID는 비워 두시길 바랍니다).'], ['3. 삭제는 데이터 시트의 삭제 열에 "예"라고 입력한 행만 처리됩니다. 행만 삭제해서는 기록이 삭제되지 않습니다.'], ['4. ID는 임의로 바꾸거나 지우지 마시길 바랍니다.'], ['5. 강아지 열에 지금 선택한 강아지가 아닌 이름을 입력하면 그 강아지의 기록으로 연결합니다.'], ['6. 재지 않은 값은 비워 두시길 바랍니다. 빈 값은 추정하지 않습니다.'], ['7. 반영 전에 미리보기에서 검증 결과를 확인하고 승인해야 저장됩니다.'], ['생성: ' + new Date().toISOString().slice(0, 10) + ' · 스키마 ' + SCHEMA_VERSION]].forEach(r => guide.addRow(r));
    wb.xlsx.writeBuffer().then(buf => dlBlob('datasmith-pet-' + type + '-' + new Date().toISOString().slice(0, 10) + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })));
  });
  const readXlsx = needXlsx(function readXlsx_(file, typeHint) {
    if (!hasXlsx()) { toast('엑셀 기능을 불러오지 못했습니다. CSV로 해 주시길 바랍니다'); return; }
    file.arrayBuffer().then(function (buf) { return wb.xlsx.load(buf); }).then(function () {
      let ws = wb.worksheets.find(w => /^데이터-/.test(w.name)) || wb.worksheets[0];
      const m = (ws.name || '').match(/^데이터-(\w+)$/); const type = (m && TYPES[m[1]] ? m[1] : typeHint) || '';
      if (!type || !TYPES[type]) { toast('유형을 먼저 고른 뒤 다시 해 주시길 바랍니다'); return; }
      const rows = [];
      ws.eachRow(function (row, rn) {
        if (rn === 1) return;
        const vals = []; row.values && row.values.slice(1).forEach(v => { vals.push(v instanceof Date ? fmtExcelDate(v) : v); });
        rows.push(vals);
      });
      const head = (ws.getRow(1).values || []).slice(1).map(v => String(v instanceof Date ? fmtExcelDate(v) : v || '').trim());
      const objects = rows.map(r => { const o = {}; head.forEach((h, i) => { o[h] = String(r[i] == null ? '' : r[i]).trim(); }); return o; }).filter(o => Object.keys(o).some(k => k && o[k] !== ''));
      if (!objects.length) { toast('읽을 데이터가 없습니다'); return; }
      classify(type, objects, file.name, 'XLSX 업로드'); renderPreview();
    }).catch(e => toast('엑셀을 읽지 못했습니다. ' + (e && e.message || '')));
  });
  function fmtExcelDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + (d.getHours() + d.getMinutes() ? ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) : ''); }
  function buildPrompt(type) {
    const t = TYPES[type];
    const L = [];
    L.push('당신은 반려동물 건강 기록 데이터를 정리하는 도우미입니다. 사용자가 제공한 자료(엑셀·CSV·문서·메모)에서 아래 규칙에 따라 Pet 등록용 JSON 배열만 출력하시길 바랍니다. 설명·주석 없이 JSON만 출력합니다.');
    L.push('');
    L.push('[출력 형식] JSON 배열. 각 행 예시: {"강아지": "몽치", "필드명": "값", ...}');
    L.push('[대상 유형] ' + t.label + ' (데이터 유형 키: ' + type + ' · 스키마 ' + SCHEMA_VERSION + ')');
    L.push('');
    L.push('[필드 정의] 각 행에 다음 필드를 사용하시길 바랍니다. 아래에 없는 필드를 새로 만들지 마시길 바랍니다.');
    t.fields.forEach(f => {
      const req = f.required ? '필수' : '선택';
      const fmt = f.type === 'datetime' ? 'YYYY-MM-DD HH:MM' : f.type === 'date' ? 'YYYY-MM-DD' : f.type === 'number' ? '숫자' : f.type === 'bool' ? '예/아니오' : f.type === 'select' ? '허용값: ' + (f.options || []).join('/') : f.type === 'shape' ? '1~7 숫자(7단계 분변 점수)' : f.type === 'species' ? '강아지/고양이/조류/토끼/햄스터/파충류/물고기/기타' : f.type === 'array' ? '쉼표 구분 목록' : '텍스트';
      L.push('- ' + f.header + ' (' + req + ', ' + fmt + ')');
    });
    L.push('- 강아지 (선택): 여러 강아지 자료가 섞여 있을 때만 행마다 표시. 한 강아지뿐이면 생략하시길 바랍니다.');
    L.push('- ID (선택): 원본 자료에 기존 기록 ID가 있을 때만. 새 기록은 비웁니다.');
    L.push('');
    L.push('[규칙]');
    L.push('1. 원본 자료에 실제로 있는 값만 옮기시길 바랍니다. 없는 값을 추정·생성하지 마시길 바랍니다.');
    L.push('2. 색상·상태·방법 등은 위 허용값 중 가장 가까운 것으로만 표기하고, 대응값이 없으면 비워 두시길 바랍니다.');
    L.push('3. 날짜 형식은 반드시 표기된 형식으로 통일하시길 바랍니다.');
    L.push('4. 판단이 어려운 행은 해당 필드를 비워 두고 {"확인필요": "내용"} 하나만 추가하시길 바랍니다.');
    L.push('5. 개인 식별 정보(이메일·전화번호 등)는 제거하시길 바랍니다.');
    return L.join('\n');
  }
  /* ---------- AI로 한 번에 입력(2026-11-19 대표 지시: 산책 · 밥/간식 · 물 · 대변 · 소변 · 행동 · 약 · 그루밍 · 접종 · 몸무게 · 병원을 한 번에) ----------
     가진 파일 + 복사한 명령어를 AI에 올리고, AI가 돌려준 JSON 하나를 붙여 넣으면 유형마다 나눠 미리 보기 → 「넣기」 한 번으로 모두 새 기록으로 더합니다.
     기존 기록은 고치거나 지우지 않습니다(ID·삭제 표시는 이 길에서 쓰지 않음). 같은 시각·내용의 기록이 이미 있으면 빼고 넣습니다. */
  const AI_TYPES = ['walks', 'logs', 'waters', 'poops', 'pees', 'behaviors', 'meds', 'grooms', 'vax', 'weights', 'visits', 'utests'];
  function fieldFmt(f) {
    return f.type === 'datetime' ? 'YYYY-MM-DD HH:MM' : f.type === 'date' ? 'YYYY-MM-DD' : f.type === 'number' ? '숫자' : f.type === 'bool' ? '예/아니오' : f.type === 'select' ? (f.options || []).join('/') + ' 중 하나' : f.type === 'shape' ? '1~7 숫자(1 매우 딱딱함 ~ 7 물설사)' : f.type === 'array' ? '목록(배열)' : '글';
  }
  function buildPromptAll() {
    const L = [];
    L.push('함께 올린 자료(엑셀 · CSV · 사진 · 메모 · 문서)에서 반려동물 기록을 찾아, 아래 형식의 JSON 하나로만 답해 주시길 바랍니다. 설명 없이 JSON만, 코드 블록 하나로 답합니다.');
    L.push('');
    L.push('[형식] 기록 종류 이름을 키로, 그 종류의 기록 배열을 값으로 둡니다. 자료에 없는 종류는 빼도 됩니다.');
    L.push('{ "산책 기록": [ { "산책시작": "2026-11-01 07:30", "시간(분)": 35, "거리km": 2.4 } ], "몸무게 기록": [ { "측정일": "2026-11-01", "몸무게kg": 5.2 } ] }');
    L.push('');
    L.push('[기록 종류와 칸] 칸 이름은 아래 그대로 씁니다. 「필수」 칸이 없는 기록은 넣지 않습니다.');
    AI_TYPES.forEach(function (k) {
      const t = TYPES[k];
      L.push('■ ' + t.label);
      t.fields.forEach(function (f) { if (f.k === 'photo') return; L.push('  - ' + f.header + ' (' + (f.required ? '필수' : '선택') + ', ' + fieldFmt(f) + ')'); });
    });
    L.push('');
    L.push('[반려동물이 여럿일 때] 각 기록에 "반려동물": "이름" 칸을 더합니다. 한 마리뿐이면 빼도 됩니다.');
    L.push('');
    L.push('[규칙]');
    L.push('1. 자료에 실제로 있는 값만 옮깁니다. 없는 값을 짐작해서 채우지 않습니다.');
    L.push('2. 고를 수 있는 값이 정해진 칸은 위 보기 중 가장 가까운 것으로만 적고, 맞는 것이 없으면 그 칸을 뺍니다.');
    L.push('3. 밥 · 간식은 「급여 기록」, 물은 「음수량 기록」에 넣습니다. 시간을 모르면 그날 12:00으로 적습니다.');
    L.push('4. 숫자에는 단위 · 쉼표를 붙이지 않습니다(예: 2.4, 35000).');
    L.push('5. 전화번호 · 주소 · 이메일 같은 개인 정보는 옮기지 않습니다.');
    return L.join('\n');
  }
  const AI_ALIAS = { '밥': 'logs', '간식': 'logs', '밥·간식': 'logs', '급여': 'logs', '물': 'waters', '음수': 'waters', '산책': 'walks', '대변': 'poops', '소변': 'pees', '행동': 'behaviors', '약': 'meds', '투약': 'meds', '그루밍': 'grooms', '목욕': 'grooms', '접종': 'vax', '예방접종': 'vax', '몸무게': 'weights', '체중': 'weights', '병원': 'visits', '진료': 'visits', '소변 pH': 'utests', 'pH': 'utests' };
  function typeOfKey(k) {
    k = String(k || '').trim(); if (TYPES[k]) return k;
    const hit = TYPE_ORDER.filter(function (x) { return TYPES[x].label === k; })[0]; if (hit) return hit;
    const k2 = k.replace(/\s*기록$/, ''); if (AI_ALIAS[k2]) return AI_ALIAS[k2];
    const near = TYPE_ORDER.filter(function (x) { return TYPES[x].label.replace(/\s*기록$/, '') === k2; })[0];
    return near || '';
  }
  function parseAll(text) {
    let t = String(text || '').trim();
    const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i); if (fence) t = fence[1].trim();
    const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) return null;
    let obj; try { obj = JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
    const groups = {}, unknown = [];
    Object.keys(obj || {}).forEach(function (k) {
      const v = obj[k]; if (!Array.isArray(v)) return;
      const ty = typeOfKey(k); if (!ty || ty === 'pets') { unknown.push(k); return; }
      groups[ty] = (groups[ty] || []).concat(v.filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x); }).map(function (x) {
        const o = {}; Object.keys(x).forEach(function (h) { if (/^(id|ID|고유ID|삭제|delete)$/.test(h)) return; o[h === '반려동물' ? '강아지' : h] = Array.isArray(x[h]) ? x[h].join(', ') : x[h]; }); return o; }));
    });
    return { groups: groups, unknown: unknown };
  }
  let MULTI = null;
  function classifyAll(parsed) {
    const plans = [];
    TYPE_ORDER.forEach(function (ty) {
      const rows = parsed.groups[ty]; if (!rows || !rows.length) return;
      const p = classify(ty, rows.slice(0, 2000), 'AI 결과', 'AI로 한꺼번에');
      p.rows.forEach(function (r) { if (r.status === 'dup') r.include = false; });
      plans.push(p);
    });
    PLAN = null; MULTI = { plans: plans, unknown: parsed.unknown };
    return MULTI;
  }
  function renderMulti() {
    if (!MULTI) return;
    let total = 0;
    const lines = MULTI.plans.map(function (p) {
      const t = TYPES[p.type]; let n = 0, dup = 0, err = 0; const errs = [];
      p.rows.forEach(function (r) { if (r.status === 'error') { err++; if (errs.length < 3) errs.push(r.errs.join(' · ')); } else if (!r.include) dup++; else n++; });
      total += n;
      const sample = p.rows.filter(function (r) { return r.include && r.status !== 'error'; }).slice(0, 3).map(function (r) { return esc(t.label3(r.rec) || ''); }).filter(Boolean).join(' / ');
      return '<div class="bp-mrow"><div class="bp-mh"><b>' + esc(t.label) + '</b><span class="bp-n">' + n + '건</span></div>'
        + (sample ? '<div class="tiny muted">' + sample + (n > 3 ? ' …' : '') + '</div>' : '')
        + (dup ? '<div class="tiny muted">이미 있는 기록과 같아 뺌 ' + dup + '건</div>' : '')
        + (err ? '<div class="b-errs">읽지 못해 뺌 ' + err + '건 — ' + esc(errs.join(' / ')) + '</div>' : '') + '</div>';
    }).join('');
    const unk = MULTI.unknown.length ? '<div class="b-errs" style="margin-top:8px">알 수 없는 종류라 뺌: ' + esc(MULTI.unknown.join(', ')) + '</div>' : '';
    openModal('<div class="m-head"><div><h3>넣을 기록 확인</h3><div class="s">AI가 돌려준 결과를 종류마다 나눴습니다</div></div><button class="icon-btn x" data-act="close-modal">✕</button></div>'
      + '<div class="m-body">' + (lines || '<div class="h-empty">읽을 기록이 없습니다. AI의 답을 그대로 붙여 넣었는지 확인해 주시길 바랍니다.</div>') + unk
      + '<div class="tiny muted" style="margin:10px 4px 0">모두 새 기록으로 더하며, 있던 기록은 수정하거나 삭제하지 않습니다. 넣은 뒤에도 아래 「처리 기록」에서 종류마다 되돌릴 수 있습니다.</div></div>'
      + '<div class="m-foot"><button class="btn btn-line" data-act="close-modal">취소</button><button class="btn btn-primary" style="flex:1" data-act="b-apply-all" ' + (total ? '' : 'disabled') + '>' + total + '건 넣기</button></div>', true);
  }
  function applyAll() {
    if (!MULTI) return;
    const sum = { ins: 0, skip: 0 };
    MULTI.plans.forEach(function (p) { p.rows.forEach(function (r) { if (r.op !== 'insert') r.include = false; }); const c = applyPlan(p); sum.ins += c.ins; sum.skip += c.skip; });
    MULTI = null; PLAN = null;
    save(); render(); closeModal();
    toast(sum.ins + '건을 넣었습니다');
  }
  function runAll(text) {
    const parsed = parseAll(text);
    if (!parsed) { toast('AI의 답에서 JSON을 찾지 못했습니다. 답 전체를 복사해 붙여 넣어 주시길 바랍니다'); return; }
    classifyAll(parsed); renderMulti();
  }
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(() => toast('AI 변환 지시문을 복사했습니다. 자료와 함께 AI에 붙여 넣어 주시길 바랍니다')).catch(() => fallbackCopy(txt)); }
    else fallbackCopy(txt);
  }
  function fallbackCopy(txt) {
    const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast('지시문을 복사했습니다'); } catch (e) { toast('복사하지 못했습니다. 지시문을 직접 선택해서 복사해 주시길 바랍니다'); }
    document.body.removeChild(ta);
  }

  /* ---------- 일괄 관리 화면 ---------- */
  function ensureCss() {
    if (window.__dsPetBulkCss) return; window.__dsPetBulkCss = 1;
    const st = document.createElement('style');
    /* 일괄 관리(2026-11-19 대표 지시 「시각화 이쁘게 · 버튼 가운데」): 장부와 같은 카드 — 안쪽 여백 · 흰 카드 · 단계 제목에 색 점 · 버튼은 글자 가운데 */
    st.textContent = [
      '.bp-card{background:var(--u-surf)!important;border:1px solid var(--u-hair)!important;border-radius:18px!important;box-shadow:none!important;padding:18px 20px!important;overflow:visible!important}',
      '.bp-card.bp-lead{background:var(--u-soft)!important;border-color:transparent!important;padding:16px 20px!important}',
      '.bp-card.bp-lead .tiny{font-size:13.5px!important;color:var(--u-ink)!important;line-height:1.75!important}',
      '.bp-card .chip-wrap{display:flex;flex-wrap:wrap;gap:8px}',
      '.bp-card .chip{display:inline-flex!important;align-items:center;justify-content:center;text-align:center;min-height:44px;padding:0 18px!important;border-radius:999px!important;border:1.5px solid var(--u-hair2)!important;background:var(--u-surf)!important;color:var(--u-ink)!important;font-size:14.5px!important;font-weight:650;line-height:1.2}',
      '.bp-card .chip:hover{border-color:var(--u-acc)!important;color:var(--u-acc)!important}',
      '.bp-card .chip:first-child{background:var(--u-acc)!important;border-color:var(--u-acc)!important;color:var(--u-on)!important}',
      '.bp-card .tiny.muted{font-size:13px!important;color:var(--u-ink2)!important;line-height:1.7!important}',
      '.bp-card .field label{font-size:13px;font-weight:700;color:var(--u-ink2);margin-bottom:8px;display:block}',
      '.bp-card .btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px}',
      '.bp-page .sec-head{margin:30px 0 12px!important}',
      '.bp-page .sec-head h2{display:flex;align-items:center;gap:10px}',
      '.bp-page .sec-head h2::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--u-acc);flex:none}',
      '.bp-page .sec-head svg,.bp-page .sec-head .sec-ic{display:none!important}',
      '@media(min-width:900px){.bp-steps{display:grid;grid-template-columns:1fr 1fr;column-gap:16px}.bp-steps>.bp-wide{grid-column:1/-1}}',
      '.bp-ai{border:1.5px solid var(--u-acc)!important}',
      '.bp-ai-h{display:flex;flex-direction:column;gap:4px;margin-bottom:12px}.bp-ai-h b{font-size:17px;font-weight:800;color:var(--u-ink)}.bp-ai-h span{font-size:13px;color:var(--u-ink2);line-height:1.6}',
      '.bp-steps{list-style:none;counter-reset:bs;margin:0 0 14px;padding:0;display:grid;gap:10px}',
      '.bp-steps li{counter-increment:bs;display:grid;grid-template-columns:30px 1fr;column-gap:10px;align-items:start}',
      '.bp-steps li::before{content:counter(bs);grid-row:1/3;width:30px;height:30px;border-radius:50%;background:var(--u-soft);color:var(--u-acc);font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}',
      '.bp-steps b{font-size:14.5px;color:var(--u-ink)}.bp-steps span{font-size:13px;color:var(--u-ink2);line-height:1.6}',
      '.bp-more{margin-top:22px}.bp-more>summary{cursor:pointer;font-size:14px;font-weight:700;color:var(--u-ink2);padding:12px 4px;list-style:none}.bp-more>summary::before{content:"＋ "}.bp-more[open]>summary::before{content:"－ "}',
      '.bp-mrow{padding:12px 2px;border-bottom:1px solid var(--u-hair)}.bp-mrow:last-of-type{border-bottom:0}.bp-mh{display:flex;justify-content:space-between;align-items:center;margin-bottom:4px}.bp-mh b{font-size:15px}.bp-n{font-weight:800;color:var(--u-acc)}',
      '@media(max-width:480px){.bp-card{padding:16px!important}.bp-card .chip{flex:1 1 100%}}'
    ].join('');
    document.head.appendChild(st);
  }
  function view() {
    ensurePets(); ensureCss();
    if (!S.pets.length || !(S.pet && (S.pet.name || '').trim())) return '<div class="page-head"><div><h1>일괄 관리</h1></div></div><div class="card bp-card"><div class="h-empty">먼저 반려동물 프로필을 만들어 주시길 바랍니다.</div><div style="margin-top:10px"><button class="btn btn-line btn-sm" data-act="route" data-v="profile">프로필로 가기</button></div></div>';
    const hist = (S.bulkHistory || []).map(h => {
      const c = h.counts || {};
      return '<div class="act-row"><div class="act-ic">' + petIc('bulk') + '</div><div style="flex:1;min-width:0"><div style="font-size:13px;font-weight:600">' + esc(h.typeLabel) + ' · ' + esc(h.method || '') + '</div><div class="tiny" style="color:var(--ink-3)">' + esc(new Date(h.ts).toLocaleString()) + ' · ' + esc(h.file || '붙여넣기') + ' · 신규 ' + (c.ins || 0) + ' · 수정 ' + (c.upd || 0) + ' · 삭제 ' + (c.del || 0) + (c.skip ? ' · 제외 ' + c.skip : '') + '</div></div><button class="linkbtn" data-act="b-rollback" data-v="' + h.id + '" style="color:var(--signal)">되돌리기</button></div>';
    }).join('');
    return '<div class="page-head"><div><div class="eyebrow">Bulk data · ' + esc(S.pet.name || '') + '</div><h1>일괄 관리</h1></div></div>'
      + '<div class="bp-page">'
      + '<div class="card bp-card bp-ai" data-ds-new="2026-11-19"><div class="bp-ai-h"><b>AI로 한 번에 입력</b><span>산책 · 밥/간식 · 물 · 대변 · 소변 · 행동 · 약 · 그루밍 · 접종 · 몸무게 · 병원</span></div>'
      + '<ol class="bp-steps"><li><b>명령어 복사</b><span>아래 단추를 누릅니다</span></li><li><b>AI 도구에 첨부</b><span>가지고 있는 파일(엑셀 · 사진 · 메모)과 복사한 명령어를 함께 AI 도구에 첨부합니다</span></li><li><b>결과 붙여 넣기</b><span>AI가 돌려준 결과(.json)를 붙여 넣고 「등록」을 누르면 완료됩니다</span></li></ol>'
      + '<div class="chip-wrap"><button class="chip" data-act="b-copy-all">명령어 복사</button><button class="chip" data-act="b-pick-all">결과 파일(.json) 선택</button></div><input type="file" accept=".json,.txt,application/json,text/plain" id="bAllFile" style="display:none">'
      + '<textarea class="input" id="bAll" rows="5" style="font-family:var(--mono);font-size:12px;margin-top:12px" placeholder="AI가 돌려준 결과를 여기에 붙여 넣습니다"></textarea>'
      + '<div style="margin-top:10px"><button class="btn btn-primary" data-act="b-parse-all" style="width:100%">확인 후 입력</button></div>'
      + '<div class="tiny muted" style="margin-top:10px">붙여 넣으면 종류마다 나눠 보여 주고, 「넣기」를 눌러야 저장됩니다. 있던 기록은 수정하거나 삭제하지 않고, 같은 기록이 이미 있으면 빼고 넣습니다. 복사한 명령어와 올린 파일은 가록이 아니라 내가 선택한 AI 서비스로 보내지며 그 서비스의 정책을 따릅니다. 이름 · 연락처 · 주소는 삭제하고 올리시길 바랍니다.</div></div>'
      + '<details class="bp-more"><summary>다른 방법 — CSV · 엑셀 · 한 가지씩</summary><div class="card bp-card bp-lead"><div class="tiny">반려동물 프로필 · 산책 · 몸무게 · 대변 · 소변 · 소변 pH 검사 기록을 한 번에 등록하거나 수정할 수 있습니다. 유형을 선택하고 CSV 올리기 / 엑셀 내려받아 다시 올리기 / AI 붙여넣기 중 편한 방법을 쓰시길 바랍니다. 어떤 방법이든 미리보기에서 확인하고 승인해야 반영됩니다. 기존 기록이 마음대로 덮이거나 삭제되지 않습니다.</div></div>'
      + '<div class="sec-head"><h2>반영 대상 유형</h2><span class="rule"></span></div>'
      + '<div class="card bp-card"><div class="field"><label>유형 선택</label><select class="select" id="bTypeSel">' + TYPE_ORDER.map(k => '<option value="' + k + '">' + TYPES[k].label + '</option>').join('') + '</select>'
      + '<div class="tiny muted" style="margin-top:6px">현재 선택: <b>' + esc(S.pet.name || '') + '</b> · 행마다 강아지 열에 이름을 입력하면 다른 강아지 기록으로 넣을 수 있습니다. 강아지별 기록은 섞이지 않습니다.</div></div></div>'
      + '<div class="sec-head"><h2>1 · CSV 파일 올리기</h2><span class="rule"></span></div>'
      + '<div class="card bp-card"><div class="chip-wrap"><button class="chip" data-act="b-csv">CSV 파일 선택</button><button class="chip" data-act="b-tpl">빈 템플릿 내려받기 (CSV)</button></div><input type="file" accept=".csv,text/csv" id="bCsvFile" style="display:none"><div class="tiny muted" style="margin-top:8px">UTF-8(한글 포함) · 여러 행 한 번에 등록 · 날짜·숫자·선택값 자동 검증</div></div>'
      + '<div class="sec-head"><h2>2 · 엑셀(XLSX) 내려받기 · 다시 올리기</h2><span class="rule"></span></div>'
      + '<div class="card bp-card"><div class="chip-wrap"><button class="chip" data-act="b-dl-xlsx">현재 데이터 엑셀로 내려받기 (편집용)</button><button class="chip" data-act="b-dl-xlsx-all">전체 데이터 엑셀로 내려받기</button><button class="chip" data-act="b-xlsx">엑셀 파일 다시 올리기</button></div><input type="file" accept=".xlsx" id="bXlsxFile" style="display:none"><div class="tiny muted" style="margin-top:8px">파일 구성: 데이터 시트(기록) + 안내 시트 + 코드·선택값 시트 · ID로 기존 기록을 수정하고, ID가 없는 행은 새로 등록됩니다. 행만 삭제해서는 기록이 삭제되지 않습니다(삭제 열에 "예").</div></div>'
      + '<div class="sec-head"><h2>3 · AI 데이터 붙여넣기</h2><span class="rule"></span></div>'
      + '<div class="card bp-card"><div class="chip-wrap"><button class="chip" data-act="b-copy-prompt">AI 데이터 변환 지시문 복사</button></div>'
      + '<div class="field" style="margin-top:10px"><label>AI가 정리한 데이터 붙여넣기 (JSON · CSV · 탭 표)</label><textarea class="input" id="bPaste" rows="7" style="font-family:var(--mono);font-size:12px" placeholder=\'[{"강아지":"몽치","산책시작":"2026-11-01 07:30","시간(분)":35,"거리km":2.4,"몸무게kg":5.2}]\'></textarea></div>'
      + '<div style="margin-top:8px"><button class="btn btn-primary btn-sm" data-act="b-parse">데이터 검증 · 미리보기</button></div>'
      + '<div class="tiny muted" style="margin-top:8px">기존 엑셀·CSV·문서를 위 지시문과 함께 AI에 넣어 정리하면, 그 결과를 붙여넣고 미리보기를 거쳐 한 번에 등록할 수 있습니다. 붙여넣기만으로는 저장되지 않습니다. 복사한 내용은 가록이 아니라 내가 선택한 AI 서비스로 직접 보내지며, 그 서비스의 정책(학습 활용·해외 저장 등)을 따릅니다. 이름·연락처·계좌·주민번호는 삭제하고 붙여 넣으시길 바랍니다.</div></div>'
      + '</details>'
      + '<div class="sec-head"><h2>처리 기록</h2><span class="rule"></span></div>'
      + '<div class="card bp-card">' + (hist || '<div class="h-empty">아직 일괄 처리 기록이 없습니다.</div>') + '</div></div>';
  }

  /* ---------- 이벤트 ---------- */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act, v = el.dataset.v;
    switch (act) {
      case 'b-open': e.preventDefault(); S.route = 'bulk'; save(); render(); if (v) setTimeout(function () { const s = document.getElementById('bTypeSel'); if (s) s.value = v; }, 30); break;
      case 'b-csv': e.preventDefault(); { const f = document.getElementById('bCsvFile'); if (f) f.click(); } break;
      case 'b-tpl': e.preventDefault(); { const t = curType(); dlBlob('datasmith-pet-' + t + '-template.csv', new Blob([templateCsv(t)], { type: 'text/csv;charset=utf-8' })); } break;
      case 'b-dl-xlsx': e.preventDefault(); downloadXlsx(curType()); break;
      case 'b-dl-xlsx-all': e.preventDefault(); downloadAllXlsx(); break;
      case 'b-xlsx': e.preventDefault(); { const f = document.getElementById('bXlsxFile'); if (f) f.click(); } break;
      case 'b-parse': e.preventDefault(); { const txt = (document.getElementById('bPaste') || {}).value || ''; const t = curType(); let parsed = parseInput(txt); if (!parsed.objects.length) { toast('붙여넣은 데이터를 읽지 못했습니다. JSON 배열이나 표 형식인지 확인해 주시길 바랍니다'); break; } let type = t; if (parsed.objects.length && parsed.objects[0]._type && TYPES[parsed.objects[0]._type]) type = parsed.objects[0]._type; classify(type, parsed.objects, '붙여넣은 데이터', 'AI 붙여넣기'); renderPreview(); } break;
      case 'b-copy-prompt': e.preventDefault(); copyText(buildPrompt(curType())); break;
      case 'b-copy-all': e.preventDefault(); copyText(buildPromptAll()); break;
      case 'b-parse-all': e.preventDefault(); runAll((document.getElementById('bAll') || {}).value || ''); break;
      case 'b-pick-all': e.preventDefault(); { const f = document.getElementById('bAllFile'); if (f) f.click(); } break;
      case 'b-apply-all': e.preventDefault(); applyAll(); break;
      case 'b-apply': e.preventDefault(); applySelected(); break;
      case 'b-rollback': e.preventDefault(); rollback(v); break;
    }
  });
  document.addEventListener('change', function (e) {
    const el = e.target;
    if (el && el.id === 'bCsvFile' && el.files && el.files[0]) {
      const t = curType(); el.files[0].text().then(function (txt) {
        const parsed = parseInput(txt);
        if (!parsed.objects.length) { toast('CSV에서 데이터를 읽지 못했습니다'); return; }
        classify(t, parsed.objects, el.files[0].name, 'CSV 업로드'); renderPreview(); el.value = '';
      });
      return;
    }
    if (el && el.id === 'bXlsxFile' && el.files && el.files[0]) { readXlsx(el.files[0], curType()); el.value = ''; return; }
    if (el && el.id === 'bAllFile' && el.files && el.files[0]) { const f0 = el.files[0]; el.value = ''; f0.text().then(function (txt) { const ta = document.getElementById('bAll'); if (ta) ta.value = txt; runAll(txt); }); return; }
    if (el && el.dataset && el.dataset.bck !== undefined) { const i = Number(el.dataset.bck); if (PLAN && PLAN.rows[i]) { PLAN.rows[i].include = !!el.checked; renderPreview(); } return; }
    if (el && el.dataset && el.dataset.bp !== undefined) { const i = Number(el.dataset.bp); if (PLAN && PLAN.rows[i]) { PLAN.rows[i].petId = el.value; PLAN.rows[i].status = PLAN.rows[i].status === 'petneed' ? 'ok' : PLAN.rows[i].status; revalidateRow(i); renderPreview(); } return; }
    if (el && el.dataset && el.dataset.bi !== undefined && el.dataset.bf) {
      const i = Number(el.dataset.bi), f = TYPES[PLAN.type].fields.find(x => x.k === el.dataset.bf);
      if (!PLAN || !f) return;
      const raw = el.type === 'checkbox' ? (el.checked ? '예' : '아니오') : el.value;
      const r = normValue(f, raw);
      if (r.ok) PLAN.rows[i].rec[f.k] = r.val;
      revalidateRow(i); renderPreview();
      return;
    }
  });
  document.addEventListener('paste', function (e) { const el = e.target; if (el && el.id === 'bAll') setTimeout(function () { if (el.value.trim()) runAll(el.value); }, 60); });
  function curType() { const s = document.getElementById('bTypeSel'); return (s && s.value) || 'walks'; }
  const downloadAllXlsx = needXlsx(function downloadAllXlsx_() {
    if (!hasXlsx()) { toast('엑셀 기능을 불러오지 못했습니다. CSV 템플릿을 이용해 주시길 바랍니다'); return; }
    const wb = new ExcelJS.Workbook();
    TYPE_ORDER.forEach(function (type) {
      const t = TYPES[type], ws = wb.addWorksheet('데이터-' + type);
      ws.addRow(headersFor(type));
      (t.rows() || []).forEach(rec => ws.addRow(objRow(type, rec)));
    });
    const code = wb.addWorksheet('코드·선택값'); code.addRow(['기록 유형', '필드', '허용값 / 형식']);
    TYPE_ORDER.forEach(k => TYPES[k].fields.forEach(f => code.addRow([TYPES[k].label, f.header, f.type === 'select' ? (f.options || []).join(' / ') : '...'])));
    wb.xlsx.writeBuffer().then(buf => dlBlob('datasmith-pet-all-' + new Date().toISOString().slice(0, 10) + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })));
  });

  H.parseInput = parseInput; H.classify = classify; H.TYPES = TYPES; H.TYPE_ORDER = TYPE_ORDER; H.SCHEMA_VERSION = SCHEMA_VERSION;
  H.plan = () => PLAN;
  H.view = view; H.buildPromptAll = buildPromptAll; H.parseAll = parseAll; H.runAll = runAll; H.applyAll = applyAll; H.renderPreview = renderPreview; H.applySelected = applySelected; H.rollback = rollback; H.buildPrompt = buildPrompt; H.revalidateRow = revalidateRow;
  return H;
})();
