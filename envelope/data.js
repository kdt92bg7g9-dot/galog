/* Envelope — 데이터 규칙·불러오기 변환·경조사비 참고 (화면 코드 app.js 와 분리)
   · 이 파일은 외부 서버·AI 를 호출하지 않습니다. 모든 계산은 이용자 기기 안에서 이루어집니다. */
(function () {
  'use strict';
  var KINDS = [['wedding', '결혼'], ['funeral', '장례'], ['baby', '돌잔치·출산'], ['birthday', '생신·환갑'], ['housewarm', '집들이·개업'], ['etc', '기타']];
  var RELS = [['family', '가족'], ['relative', '친척'], ['friend', '친구'], ['school', '학교'], ['work', '직장'], ['acquaint', '지인'], ['etc', '기타']];
  var GIFTS = [['cash', '현금'], ['gift', '선물'], ['wreath', '화환·조화'], ['etc', '기타']];
  var DIRS = [['out', '보낸 경조사비'], ['in', '받은 경조사비']];
  function nameOf(list, k) { for (var i = 0; i < list.length; i++) if (list[i][0] === k) return list[i][1]; return k; }
  var KO = { kind: function (k) { return nameOf(KINDS, k); }, kindOf: function (r) { if (r && r.kind === 'etc') { if (r.kind_label) return r.kind_label; var m = /^\[([^\]]{1,20})\]/.exec(r.memo || ''); if (m) return m[1]; } return nameOf(KINDS, r && r.kind); }, rel: function (k) { return nameOf(RELS, k); }, gift: function (k) { return nameOf(GIFTS, k); }, giftOf: function (r) { return r && r.gift === 'etc' && r.gift_label ? r.gift_label : nameOf(GIFTS, (r && r.gift) || 'cash'); }, dir: function (k) { return nameOf(DIRS, k); } };

  /* ---------- 값 해석 (한글·영문·약어 모두 허용) ---------- */
  function has(s, words) { for (var i = 0; i < words.length; i++) if (s.indexOf(words[i]) >= 0) return true; return false; }
  function norm(s) { return String(s == null ? '' : s).replace(/[\s·.,\-_/]/g, '').toLowerCase(); }
  function pKind(v) {
    var s = norm(v); if (!s) return null;
    if (['wedding', 'funeral', 'baby', 'birthday', 'housewarm', 'etc'].indexOf(s) >= 0) return s;
    if (has(s, ['결혼', '축의', '혼례', '청첩', '웨딩', '예식', '약혼'])) return 'wedding';
    if (has(s, ['장례', '조의', '부고', '부의', '상가', '발인', '빈소', '상가', '상중', '별세', '조문'])) return 'funeral';
    if (has(s, ['돌', '돌잔치', '백일', '출산', '탄생', '산후', '아기', '첫돌'])) return 'baby';
    if (has(s, ['생일', '생신', '환갑', '칠순', '팔순', '고희', '회갑', '희수', '미수', '산수'])) return 'birthday';
    if (has(s, ['집들이', '개업', '입주', '이사', '오픈', '창업', '승진', '취임', '입학', '졸업'])) return 'housewarm';
    return 'etc';
  }
  function pRel(v) {
    var s = norm(v); if (!s) return 'etc';
    if (['family', 'relative', 'friend', 'school', 'work', 'acquaint', 'etc'].indexOf(s) >= 0) return s;
    if (has(s, ['가족', '부모', '형제', '자매', '남매', '아버지', '어머니', '아빠', '엄마', '누나', '언니', '오빠', '형', '동생', '자녀', '배우자'])) return 'family';
    if (has(s, ['친척', '삼촌', '이모', '고모', '사촌', '외삼촌', '조카', '숙부', '숙모', '조부', '조모', '할아버지', '할머니', '큰아버지', '작은아버지', '처가', '시댁', '시가'])) return 'relative';
    if (has(s, ['학교', '동문', '동창', '선생', '교수', '스승', '제자', '학우', '급우', '반친구', '교우'])) return 'school';
    if (has(s, ['친구', '절친', '벗', '동기', '선후배', '후배', '선배'])) return 'friend';
    if (has(s, ['직장', '회사', '동료', '상사', '팀장', '부장', '거래처', '업무', '사업', '거래', '팀원', '대표'])) return 'work';
    if (has(s, ['지인', '이웃', '아는', '모임', '동호회', '교회', '성당', '학부모', '커뮤니티'])) return 'acquaint';
    return 'etc';
  }
  function pDir(v) {
    var s = norm(v); if (!s) return 'out';
    if (['in', 'receive', 'received', 'income'].indexOf(s) >= 0) return 'in';
    if (['out', 'give', 'gave', 'send', 'sent', 'expense'].indexOf(s) >= 0) return 'out';
    if (has(s, ['받', '수입', '들어', '수령', '입금', '축하받', '조의받'])) return 'in';
    return 'out';
  }
  function pGift(v) {
    var s = norm(v); if (!s) return 'cash';
    if (['cash', 'gift', 'wreath', 'etc'].indexOf(s) >= 0) return s;
    if (has(s, ['현금', '부조', '축의금', '조의금', '부의금', '봉투', '계좌', '송금', '이체'])) return 'cash';
    if (has(s, ['선물', '상품권', '물품', '답례'])) return 'gift';
    if (has(s, ['화환', '조화', '근조', '축하화환', '꽃'])) return 'wreath';
    return 'etc';
  }
  function pBool(v) {
    if (typeof v === 'boolean') return v;
    var s = norm(v); if (!s) return true;
    if (has(s, ['불참', '미참', '못', '안감', '안갔', '참석x', '참석안', 'no', 'false', '아니', '결석', 'n', '✗', '✕', 'x', '×'])) return false;
    return true;
  }
  function pInv(v) {
    if (typeof v === 'boolean') return v;
    var s = norm(v); if (!s) return true;
    if (has(s, ['미초대', '초대안', '초대x', '초대하지', '초대받지', '초대못', '안받', '불청', '아니', 'no', 'false', 'n', 'x', '✗', '×', '0'])) return false;
    return true;
  }
  function pAmount(v) {
    if (typeof v === 'number') return isFinite(v) ? Math.round(v) : null;
    var s = String(v == null ? '' : v).replace(/[₩\s,원]/g, '').trim(); if (!s) return 0;
    var m = /^(\d+(?:\.\d+)?)(억|천만|백만|십만|만|천|백)?(?:(\d+)(만|천|백)?)?$/.exec(s);
    if (!m) return null;
    var U = { '억': 1e8, '천만': 1e7, '백만': 1e6, '십만': 1e5, '만': 1e4, '천': 1e3, '백': 100 };
    var n = parseFloat(m[1]) * (m[2] ? U[m[2]] : 1);
    if (m[3]) n += parseFloat(m[3]) * (m[4] ? U[m[4]] : 1);
    return Math.round(n);
  }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function validYMD(y, m, d) { var t = new Date(y, m - 1, d); return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d; }
  function pDate(v) {
    if (v == null || v === '') return null;
    if (v instanceof Date) return v.getFullYear() + '-' + p2(v.getMonth() + 1) + '-' + p2(v.getDate());
    var s = String(v).trim(), m, y, mo, d;
    if (/^\d{5}(\.\d+)?$/.test(s) && +s > 20000 && +s < 80000) { var t = new Date(Math.round((+s - 25569) * 864e5)); return t.getUTCFullYear() + '-' + p2(t.getUTCMonth() + 1) + '-' + p2(t.getUTCDate()); }   // 엑셀 날짜 숫자
    if ((m = /^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*일?/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})\.?$/.exec(s))) { y = 2000 + +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{4})(\d{2})(\d{2})$/.exec(s))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else return null;
    if (!validYMD(y, mo, d)) return null;
    return y + '-' + p2(mo) + '-' + p2(d);
  }

  /* ---------- 한 건 검증·변환 ---------- */
  var UNK = '1990-01-01';   /* 「날짜 모름」 표시용 고정 날짜(DB 허용 범위의 가장 이른 날) */
  function today() { var d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function build(raw) {
    var err = [], warn = [], e = {};
    var rd = raw.date == null ? '' : String(raw.date).trim();
    if (rd === '' || /^(날짜\s*모름|모름|미상|불명|unknown|\?+)$/i.test(rd)) { e.date = UNK; e.unk = true; warn.push('날짜 모름으로 저장됩니다. 월별 분류·분석이 정확하지 않을 수 있습니다'); }
    else e.date = pDate(raw.date);
    if (!e.date) err.push('날짜를 읽지 못했습니다');
    else if (!e.unk) { var y = +e.date.slice(0, 4); if (y < 1990 || y > new Date().getFullYear() + 2) err.push('날짜 범위(1990~내후년)를 벗어났습니다'); }
    e.person = String(raw.person == null ? '' : raw.person).replace(/\s+/g, ' ').trim();
    if (!e.person) err.push('이름이 비었습니다'); else if (e.person.length > 30) { e.person = e.person.slice(0, 30); warn.push('이름이 길어 30자로 줄였습니다'); }
    var a = pAmount(raw.amount);
    if (a === null) { err.push('금액을 읽지 못했습니다'); a = 0; }
    else if (a < 0 || a > 1e9) { err.push('금액 범위를 벗어났습니다'); a = 0; }
    else if (a > 0 && a < 1000) warn.push('금액이 ' + a + '원입니다. 만원 단위가 맞습니까?');
    e.amount = a;
    e.direction = pDir(raw.direction); e.kind = pKind(raw.kind) || 'etc'; (function () { var lab = String(raw.kind_label || '').trim(); if (!lab && e.kind === 'etc') { var t = String(raw.kind == null ? '' : raw.kind).trim(); if (t && !/^(etc|기타|그외|그 외|기타 경조사)$/i.test(t)) lab = t; } e.kind_label = e.kind === 'etc' && lab ? lab.replace(/\s+/g, ' ').slice(0, 20) : ''; })(); e.relation = pRel(raw.relation); e.gift = pGift(raw.gift); e.gift_label = e.gift === 'etc' ? String(raw.gift_label || '').replace(/\s+/g, ' ').trim().slice(0, 20) : ''; e.attended = pBool(raw.attended); e.invited = pInv(raw.invited);
    var memo = String(raw.memo == null ? '' : raw.memo).replace(/\s+/g, ' ').trim();
    if (memo.length > 200) { memo = memo.slice(0, 200); warn.push('메모가 길어 200자로 줄였습니다'); }
    e.memo = memo;
    return { entry: e, errors: err, warns: warn };
  }
  function dupKey(e) { return [e.direction, e.kind, e.date || e.event_date, String(e.person).replace(/\s/g, ''), e.amount].join('|'); }

  /* ---------- 표(CSV/TSV) 읽기 ---------- */
  function splitRows(text) {
    text = String(text || '').replace(/^﻿/, '');
    var first = text.split(/\r?\n/, 1)[0] || '';
    var delim = (first.split('\t').length > 1) ? '\t' : (first.split(';').length > first.split(',').length ? ';' : ',');
    var rows = [], row = [], cell = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"' && cell === '') q = true;
      else if (c === delim) { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); cell = ''; if (row.some(function (x) { return String(x).trim() !== ''; })) rows.push(row); row = []; }
      else cell += c;
    }
    row.push(cell); if (row.some(function (x) { return String(x).trim() !== ''; })) rows.push(row);
    return rows;
  }
  var HEAD = {
    date: ['날짜', '일자', '일시', '날', 'date', '경조사일', '행사일'],
    direction: ['방향', '보냄받음', '구분(보냄', '입출', '입출금', 'direction', '수입지출', '주고받음', '보낸받은'],
    kind: ['구분', '종류', '경조사', '행사', '경조', 'kind', 'type', '분류', '내용'],
    person: ['이름', '성명', '상대', '상대방', '대상', '이름(상대', 'person', 'name', '누구', '분'],
    relation: ['관계', 'relation', '사이'],
    amount: ['금액', '액수', '부조', '부조금', '축의금', '조의금', '경조사비', 'amount', '비용', '돈'],
    gift: ['형태', '방식', '수단', 'gift', '품목', '선물'],
    attended: ['참석', '참석여부', '참여', 'attended', '출석'],
    invited: ['초대', '초대여부', '초대받음', 'invited', '미초대'],
    memo: ['메모', '비고', '참고', 'memo', 'note', '기타']
  };
  function headKey(h) {
    var s = norm(h); if (!s) return null;
    var order = ['direction', 'invited', 'attended', 'relation', 'person', 'amount', 'date', 'gift', 'memo', 'kind'];
    for (var i = 0; i < order.length; i++) { var k = order[i], L = HEAD[k]; for (var j = 0; j < L.length; j++) if (s === norm(L[j]) || (norm(L[j]).length >= 2 && s.indexOf(norm(L[j])) === 0)) return k; }
    return null;
  }
  var DEFAULT_ORDER = ['date', 'direction', 'kind', 'person', 'relation', 'amount', 'gift', 'attended', 'memo'];
  function parseTable(text) {
    var rows = splitRows(text); if (!rows.length) return { items: [], header: false };
    var map = rows[0].map(headKey), hits = map.filter(Boolean).length, header = hits >= 2;
    var order = header ? map : DEFAULT_ORDER, body = header ? rows.slice(1) : rows;
    if (header) { var seen = {}; order = order.map(function (k) { if (!k || seen[k]) return null; seen[k] = 1; return k; }); }
    var items = body.map(function (r, idx) {
      var raw = {}; order.forEach(function (k, i) { if (k && r[i] !== undefined) raw[k] = r[i]; });
      var b = build(raw); b.line = idx + (header ? 2 : 1); b.raw = r.join(' | ').slice(0, 80); return b;
    });
    return { items: items, header: header, unknown: header ? rows[0].filter(function (h, i) { return !map[i] && String(h).trim(); }) : [] };
  }
  function parseJsonText(text) {
    var s = String(text || '').trim(), m = /```(?:json)?\s*([\s\S]*?)```/i.exec(s); if (m) s = m[1].trim();
    var a = s.indexOf('{'), b = s.lastIndexOf('}'), c = s.indexOf('['), d = s.lastIndexOf(']');
    var cand = [];
    if (c >= 0 && d > c && (a < 0 || c < a)) cand.push(s.slice(c, d + 1));
    if (a >= 0 && b > a) cand.push(s.slice(a, b + 1));
    var data = null; for (var i = 0; i < cand.length && data == null; i++) { try { data = JSON.parse(cand[i]); } catch (e) {} }
    if (data == null) return { error: '붙여넣은 내용에서 JSON을 찾지 못했습니다. AI 답변 전체를 그대로 붙여넣어 주시길 바랍니다.' };
    var list = Array.isArray(data) ? data : (data.entries || data.items || data.records || data.data);
    if (!Array.isArray(list)) return { error: 'entries 목록이 보이지 않습니다. 안내문대로 AI에게 다시 요청해 보시길 바랍니다.' };
    if (list.length > 5000) return { error: '한 번에 5,000건까지 불러올 수 있습니다.' };
    return { items: list.map(function (o, i) { var b = build({ date: o.date || o.event_date || o['날짜'], direction: o.direction || o['방향'], kind: o.kind || o['구분'], kind_label: o.kind_label, person: o.person || o.name || o['이름'], relation: o.relation || o['관계'], amount: o.amount != null ? o.amount : o['금액'], gift: o.gift || o['형태'], attended: o.attended != null ? o.attended : o['참석'], invited: o.invited != null ? o.invited : o['초대'], memo: o.memo || o['메모'] }); b.line = i + 1; b.raw = JSON.stringify(o).slice(0, 80); return b; }) };
  }

  /* ---------- 내려받기용 ---------- */
  function csvCell(v) { var s = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }   // 엑셀 수식 실행 방지(' 접두)
  function toCsv(rows) {
    var head = ['날짜', '방향', '구분', '이름', '관계', '금액', '형태', '참석', '초대', '메모'];
    var lines = [head.join(',')].concat(rows.map(function (r) { return [r.event_date === UNK ? '' : r.event_date, KO.dir(r.direction), KO.kindOf(r), r.person, KO.rel(r.relation), r.amount, KO.giftOf(r), r.attended ? '참석' : '불참', r.invited === false ? '미초대' : '초대', r.memo || ''].map(csvCell).join(','); }));
    return '﻿' + lines.join('\r\n');
  }
  var TEMPLATE = '﻿날짜,방향,구분,이름,관계,금액,형태,참석,메모\r\n2024-05-18,보냄,결혼,김민준,친구,100000,현금,참석,대학 동기\r\n2024-09-02,보냄,장례,박서연,직장,50000,현금,불참,팀 동료 부친상\r\n2025-03-09,받음,결혼,이지우,친척,300000,현금,참석,내 결혼식\r\n';

  var AI_PROMPT = [
    '아래 "원본 자료"는 내가 정리해 둔 경조사(결혼·장례·돌잔치 등) 주고받은 기록입니다.',
    '이 자료를 아래 JSON 형식 하나로만 바꿔 주시길 바랍니다. 설명이나 인사말 없이 JSON만 출력하시길 바랍니다.',
    '',
    '{"entries":[{"date":"YYYY-MM-DD","direction":"out 또는 in","kind":"wedding|funeral|baby|birthday|housewarm|etc","person":"이름","relation":"family|relative|friend|school|work|acquaint|etc","amount":숫자(원 단위),"gift":"cash|gift|wreath|etc","attended":true 또는 false,"invited":true 또는 false,"memo":"짧은 메모"}]}',
    '',
    '규칙',
    '- direction: 내가 낸(보낸) 것은 "out", 내가 받은 것은 "in". 불분명하면 "out".',
    '- kind: 결혼·축의=wedding, 장례·부의·조의=funeral, 돌잔치·백일·출산=baby, 생신·환갑·칠순=birthday, 집들이·개업=housewarm, 그 외=etc.',
    '- relation: 가족=family, 친척=relative, 친구=friend, 학교·동창·선생님=school, 직장·거래처=work, 지인=acquaint, 그 외=etc.',
    '- invited: 초대받았거나 내가 초대한 경우 true, 초대 없이 부조만 주고받은 경우 false. 모르면 true.',
    '- amount: 원 단위 숫자만 (예: 10만원 → 100000). 모르면 0.',
    '- date: 연도가 없으면 자료의 문맥으로 추정하고, 끝내 모르면 해당 행은 빼고 마지막에 "빠진 행:" 으로 따로 알려 주시길 바랍니다.',
    '- 전화번호·계좌번호·주소 등 연락처 정보는 절대 넣지 마세요(이름·관계·금액·날짜만).',
    '- 원본에 없는 내용은 지어내지 마시길 바랍니다.',
    '',
    '원본 자료:',
    '(여기에 엑셀 내용을 붙여넣으시길 바랍니다)'
  ].join('\n');

  /* ---------- 경조사비 참고 (일반적으로 많이 쓰이는 범위, 단위: 만원) ---------- */
  var GUIDE = {
    wedding:   { family: [30, 100], relative: [10, 30], friend: [5, 10], school: [5, 10], work: [5, 10], acquaint: [5, 5], etc: [5, 5] },
    funeral:   { family: [10, 30], relative: [10, 20], friend: [5, 10], school: [5, 10], work: [5, 10], acquaint: [5, 5], etc: [5, 5] },
    baby:      { family: [10, 30], relative: [5, 10], friend: [3, 5], school: [3, 5], work: [3, 5], acquaint: [3, 3], etc: [3, 3] },
    birthday:  { family: [10, 30], relative: [5, 10], friend: [5, 5], school: [5, 5], work: [5, 5], acquaint: [3, 5], etc: [3, 5] },
    housewarm: { family: [5, 10], relative: [5, 10], friend: [3, 5], school: [3, 5], work: [3, 5], acquaint: [3, 5], etc: [3, 5] },
    etc:       { family: [5, 10], relative: [5, 10], friend: [3, 5], school: [3, 5], work: [3, 5], acquaint: [3, 5], etc: [3, 5] }
  };
  function roundWon(n) { if (n <= 0) return 0; var step = n >= 50000 ? 50000 : 10000; return Math.max(10000, Math.round(n / step) * step); }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); }
  function key(s) { return String(s || '').replace(/\s/g, '').toLowerCase(); }
  /* rows: 내 전체 기록, q: {kind, relation, person} → 참고 결과 */
  function advise(rows, q) {
    var out = { notes: [], mine: null, back: null, last: null, guide: null, suggest: 0, basis: '' };
    var g = (GUIDE[q.kind] || GUIDE.etc)[q.relation] || [3, 5]; out.guide = { lo: g[0] * 10000, hi: g[1] * 10000 };
    var same = rows.filter(function (r) { return r.direction === 'out' && r.kind === q.kind && r.relation === q.relation && r.amount > 0; });
    if (same.length) { var am = same.map(function (r) { return r.amount; }); out.mine = { n: same.length, med: median(am), min: Math.min.apply(null, am), max: Math.max.apply(null, am) }; }
    var pk = key(q.person);
    if (pk) {
      var back = rows.filter(function (r) { return r.direction === 'in' && key(r.person) === pk && r.amount > 0; }).sort(function (a, b) { return a.event_date < b.event_date ? 1 : -1; });
      var sentTo = rows.filter(function (r) { return r.direction === 'out' && key(r.person) === pk; }).sort(function (a, b) { return a.event_date < b.event_date ? 1 : -1; });
      if (back.length) { var bk = back.filter(function (r) { return r.kind === q.kind; })[0] || back[0]; out.back = { amount: bk.amount, kind: bk.kind, date: bk.event_date, sameKind: bk.kind === q.kind }; }
      if (sentTo.length) out.last = { amount: sentTo[0].amount, kind: sentTo[0].kind, date: sentTo[0].event_date };
    }
    if (out.back && out.back.sameKind) { out.suggest = roundWon(out.back.amount); out.basis = '이분이 같은 종류의 경조사에 보내 주신 금액'; }
    else if (out.mine && out.mine.n >= 2) { out.suggest = roundWon(out.mine.med); out.basis = '내가 같은 관계·종류에 보낸 금액의 중간값'; }
    else if (out.back) { out.suggest = roundWon(out.back.amount); out.basis = '이분이 다른 경조사에 보내 주신 금액'; }
    else if (out.mine) { out.suggest = roundWon(out.mine.med); out.basis = '내가 같은 관계·종류에 보낸 기록'; }
    else { out.suggest = roundWon((out.guide.lo + out.guide.hi) / 2); out.basis = '많이 쓰는 금액 범위의 가운데(참고값)'; }
    return out;
  }
  window.ENVELOPE_DATA = { UNK: UNK, KINDS: KINDS, RELS: RELS, GIFTS: GIFTS, DIRS: DIRS, KO: KO, build: build, dupKey: dupKey, parseTable: parseTable, parseJsonText: parseJsonText, toCsv: toCsv, TEMPLATE: TEMPLATE, AI_PROMPT: AI_PROMPT, GUIDE: GUIDE, advise: advise, today: today, pAmount: pAmount, pDate: pDate, key: key, splitRows: splitRows, pRel: pRel };
})();
