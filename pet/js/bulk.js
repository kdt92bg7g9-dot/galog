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
  };
  const TYPE_ORDER = ['pets', 'walks', 'weights', 'poops', 'pees', 'utests', 'waters', 'logs'];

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
    const list = t.rows() || [];
    const sig = function (r) {
      if (type === 'walks') return dtsIso(r.start);
      if (type === 'weights') return r.date;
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
    PLAN = null;
    save(); render(); closeModal();
    toast('일괄 반영을 마쳤습니다. 신규 ' + counts.ins + ' · 수정 ' + counts.upd + ' · 삭제 ' + counts.del + ' · 제외 ' + (counts.skip + (p.rows.length - counts.ins - counts.upd - counts.del)) + '건');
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
  function downloadXlsx(type) {
    if (!hasXlsx()) { toast('엑셀 기능을 불러오지 못했습니다. CSV 템플릿을 이용해 주시길 바랍니다'); return; }
    const t = TYPES[type], wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('데이터-' + type);
    ws.addRow(headersFor(type));
    (t.rows() || []).forEach(rec => ws.addRow(objRow(type, rec)));
    const code = wb.addWorksheet('코드·선택값');
    code.addRow(['기록 유형', '필드', '허용값 / 형식']);
    TYPE_ORDER.forEach(k => TYPES[k].fields.forEach(f => code.addRow([TYPES[k].label, f.header, f.type === 'select' ? (f.options || []).join(' / ') : f.type === 'shape' ? '1~7 (7단계 분변 점수)' : f.type === 'bool' ? '예 / 아니오' : f.type === 'datetime' ? 'YYYY-MM-DD HH:MM' : f.type === 'date' ? 'YYYY-MM-DD' : f.type === 'species' ? '강아지 / 고양이 / 조류 / 토끼 / 햄스터 / 파충류 / 물고기 / 기타' : f.type === 'array' ? '쉼표로 구분' : '자유 입력'])));
    const guide = wb.addWorksheet('안내');
    [['Pet 일괄 편집 파일 안내'], ['1. 데이터 시트의 기존 행을 고치면 그 기록이 바뀝니다 (ID 기준).'], ['2. 새 행을 추가하면 신규 기록으로 등록됩니다 (ID는 비워 두시길 바랍니다).'], ['3. 삭제는 데이터 시트의 삭제 열에 "예"라고 적은 행만 처리됩니다. 행만 지워서는 기록이 삭제되지 않습니다.'], ['4. ID는 임의로 바꾸거나 지우지 마시길 바랍니다.'], ['5. 강아지 열에 지금 선택한 강아지가 아닌 이름을 적으면 그 강아지의 기록으로 연결합니다.'], ['6. 재지 않은 값은 비워 두시길 바랍니다. 빈 값은 추정하지 않습니다.'], ['7. 반영 전에 미리보기에서 검증 결과를 확인하고 승인해야 저장됩니다.'], ['생성: ' + new Date().toISOString().slice(0, 10) + ' · 스키마 ' + SCHEMA_VERSION]].forEach(r => guide.addRow(r));
    wb.xlsx.writeBuffer().then(buf => dlBlob('datasmith-pet-' + type + '-' + new Date().toISOString().slice(0, 10) + '.xlsx', new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })));
  }
  function readXlsx(file, typeHint) {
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
  }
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
      + '<div class="bp-page"><div class="card bp-card bp-lead"><div class="tiny">반려동물 프로필 · 산책 · 몸무게 · 대변 · 소변 · 소변 pH 검사 기록을 한 번에 등록하거나 고칠 수 있습니다. 유형을 고르고 CSV 올리기 / 엑셀 내려받아 다시 올리기 / AI 붙여넣기 중 편한 방법을 쓰시길 바랍니다. 어떤 방법이든 미리보기에서 확인하고 승인해야 반영됩니다. 기존 기록이 마음대로 덮이거나 삭제되지 않습니다.</div></div>'
      + '<div class="sec-head"><h2>반영 대상 유형</h2><span class="rule"></span></div>'
      + '<div class="card bp-card"><div class="field"><label>유형 선택</label><select class="select" id="bTypeSel">' + TYPE_ORDER.map(k => '<option value="' + k + '">' + TYPES[k].label + '</option>').join('') + '</select>'
      + '<div class="tiny muted" style="margin-top:6px">현재 선택: <b>' + esc(S.pet.name || '') + '</b> · 행마다 강아지 열에 이름을 적으면 다른 강아지 기록으로 넣을 수 있습니다. 강아지별 기록은 섞이지 않습니다.</div></div></div>'
      + '<div class="sec-head"><h2>1 · CSV 파일 업로드</h2><span class="rule"></span></div>'
      + '<div class="card bp-card"><div class="chip-wrap"><button class="chip" data-act="b-csv">CSV 파일 선택</button><button class="chip" data-act="b-tpl">빈 템플릿 내려받기 (CSV)</button></div><input type="file" accept=".csv,text/csv" id="bCsvFile" style="display:none"><div class="tiny muted" style="margin-top:8px">UTF-8(한글 포함) · 여러 행 한 번에 등록 · 날짜·숫자·선택값 자동 검증</div></div>'
      + '<div class="sec-head"><h2>2 · 엑셀(XLSX) 다운로드 · 재업로드</h2><span class="rule"></span></div>'
      + '<div class="card bp-card"><div class="chip-wrap"><button class="chip" data-act="b-dl-xlsx">현재 데이터 엑셀로 내려받기 (편집용)</button><button class="chip" data-act="b-dl-xlsx-all">전체 데이터 엑셀로 내려받기</button><button class="chip" data-act="b-xlsx">엑셀 파일 재업로드</button></div><input type="file" accept=".xlsx" id="bXlsxFile" style="display:none"><div class="tiny muted" style="margin-top:8px">파일 구성: 데이터 시트(기록) + 안내 시트 + 코드·선택값 시트 · ID로 기존 기록을 고치고, ID가 없는 행은 새로 등록됩니다. 행만 지워서는 기록이 삭제되지 않아요(삭제 열에 "예").</div></div>'
      + '<div class="sec-head"><h2>3 · AI 데이터 붙여넣기</h2><span class="rule"></span></div>'
      + '<div class="card bp-card"><div class="chip-wrap"><button class="chip" data-act="b-copy-prompt">AI 데이터 변환 지시문 복사</button></div>'
      + '<div class="field" style="margin-top:10px"><label>AI가 정리한 데이터 붙여넣기 (JSON · CSV · 탭 표)</label><textarea class="input" id="bPaste" rows="7" style="font-family:var(--mono);font-size:12px" placeholder=\'[{"강아지":"몽치","산책시작":"2026-11-01 07:30","시간(분)":35,"거리km":2.4,"몸무게kg":5.2}]\'></textarea></div>'
      + '<div style="margin-top:8px"><button class="btn btn-primary btn-sm" data-act="b-parse">데이터 검증 · 미리보기</button></div>'
      + '<div class="tiny muted" style="margin-top:8px">기존 엑셀·CSV·문서를 위 지시문과 함께 AI에 넣어 정리하면, 그 결과를 붙여넣고 미리보기를 거쳐 한 번에 등록할 수 있습니다. 붙여넣기만으로는 저장되지 않습니다. 복사한 내용은 가록이 아니라 내가 고른 AI 서비스로 직접 보내지며, 그 서비스의 정책(학습 활용·해외 저장 등)을 따릅니다. 이름·연락처·계좌·주민번호는 지우고 붙여 넣으시길 바랍니다.</div></div>'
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
  function curType() { const s = document.getElementById('bTypeSel'); return (s && s.value) || 'walks'; }
  function downloadAllXlsx() {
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
  }

  H.parseInput = parseInput; H.classify = classify; H.TYPES = TYPES; H.TYPE_ORDER = TYPE_ORDER; H.SCHEMA_VERSION = SCHEMA_VERSION;
  H.plan = () => PLAN;
  H.view = view; H.renderPreview = renderPreview; H.applySelected = applySelected; H.rollback = rollback; H.buildPrompt = buildPrompt; H.revalidateRow = revalidateRow;
  return H;
})();
