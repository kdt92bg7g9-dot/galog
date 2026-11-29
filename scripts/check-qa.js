#!/usr/bin/env node
/* 홈 「한 줄로 바로 적기」 분류 점검(v3.50.0) — docs/qa-cases.json 의 문장을 datasmith-qa.js 로 읽어 기대한 곳·금액·분류가 나오는지 봅니다.
   하나라도 틀리면 실패합니다. 규칙을 바꿔 결과가 달라지는 것이 맞다면 qa-cases.json 의 기대값도 함께 고칩니다. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'datasmith-qa.js'), 'utf8');
const C = JSON.parse(fs.readFileSync(path.join(root, 'docs/qa-cases.json'), 'utf8'));
const store = { 'pet.v1.check': JSON.stringify({ pets: [{ name: '보리' }] }) };
const ls = { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }, key: i => Object.keys(store)[i], get length() { return Object.keys(store).length; } };
const win = { localStorage: ls, document: { readyState: 'complete', getElementById: () => null, addEventListener() {}, querySelector: () => null }, addEventListener() {}, navigator: {}, setTimeout: () => 0, clearTimeout() {}, location: { pathname: '/' } };
win.window = win; vm.createContext(win); vm.runInContext(fs.readFileSync(path.join(root, 'datasmith-ocr.js'), 'utf8'), win); vm.runInContext(src, win);
const Q = win.DS_QA; let bad = 0, n = 0;
for (const set of ['dev', 'held']) for (const c of C[set]) {
  n++; const r = Q.classify(c.t), t = r.top, e = c.e, why = [];
  if (e.svc && t.svc !== e.svc) why.push('곳 ' + t.svc);
  if (e.act && t.act !== e.act) why.push('종류 ' + t.act);
  if (e.amt !== undefined && (t.amt || 0) !== e.amt) why.push('금액 ' + (t.amt || 0));
  if (e.cat && t.cat !== e.cat) why.push('분류 ' + t.cat);
  if (e.inst !== undefined && (t.inst || 0) !== e.inst) why.push('할부 ' + (t.inst || 0));
  if (e.part !== undefined && (t.part || '') !== e.part) why.push('부위 ' + (t.part || '없음'));
  if (e.day !== undefined && (t.day || '') !== e.day) why.push('요일 ' + (t.day || '없음'));
  if (e.amb !== undefined && r.ambiguous !== e.amb) why.push('묻기 ' + r.ambiguous);
  if (e.n && r.list.filter(x => x.svc === 'asset').length !== e.n) why.push('건수 ' + r.list.filter(x => x.svc === 'asset').length);
  if (e.at) { const at = t.at_time || (t.at ? new Date(t.at).toTimeString().slice(0, 5) : ''); if (at !== e.at) why.push('시각 ' + at); }
  if (why.length) { bad++; console.log('  ✗ ' + c.t + ' → ' + why.join(', ')); }
}
for (const c of (C.photo || [])) {
  n++; const r = Q._photo(c.text), got = r ? r.list.filter(x => x.svc === 'asset').map(x => x.amt) : [];
  if (JSON.stringify(got) !== JSON.stringify(c.e.amts)) { bad++; console.log('  ✗ 사진(카드 알림) → ' + JSON.stringify(got)); }
}
/* 영어판(/en): 영어 한 줄 — datasmith-qa-en.js 를 거쳐 같은 엔진으로 읽음(2026-11-16) */
vm.runInContext(fs.readFileSync(path.join(root, 'datasmith-qa-en.js'), 'utf8'), win);
const EN = win.DS_QA_EN.wrap(win.DS_QA._core);
store['pet.v1.check'] = JSON.stringify({ pets: [{ name: 'Bori' }] });
const CE = JSON.parse(fs.readFileSync(path.join(root, 'docs/qa-cases-en.json'), 'utf8'));
for (const c of CE.dev) {
  n++; const r = EN(c.t), t = r.top, e = c.e, why = [];
  if (e.svc && t.svc !== e.svc) why.push('곳 ' + t.svc);
  if (e.act && t.act !== e.act) why.push('종류 ' + t.act);
  if (e.amt !== undefined && (t.amt || 0) !== e.amt) why.push('금액 ' + (t.amt || 0));
  if (e.cat && t.cat !== e.cat) why.push('분류 ' + t.cat);
  if (e.part !== undefined && (t.part || '') !== e.part) why.push('부위 ' + (t.part || '없음'));
  if (e.day !== undefined && (t.day || '') !== e.day) why.push('요일 ' + (t.day || '없음'));
  if (e.n && r.list.filter(x => x.svc === 'asset').length !== e.n) why.push('건수 ' + r.list.filter(x => x.svc === 'asset').length);
  if (e.at) { const at = t.at_time || (t.at ? new Date(t.at).toTimeString().slice(0, 5) : ''); if (at !== e.at) why.push('시각 ' + at); }
  if (/[\uac00-\ud7a3]/.test((t.label || '') + (t.memo || '') + (t.title || '') + (t.body || ''))) why.push('한글 남음: ' + t.label);
  if (why.length) { bad++; console.log('  ✗ [en] ' + c.t + ' → ' + why.join(', ') + '  | ' + win.DS_QA_EN.toEngine(c.t).s); }
}
/* 「?」 명령어 모음(datasmith-qa.js CMDS): 보여 주는 예가 모두 실제로 그곳으로 가는지(한국어·영어) */
for (const g of win.DS_QA._cmds) for (const r of g[2]) {
  const [ko, en, , svc, act] = r; if (!svc) continue;
  n++; store['pet.v1.check'] = JSON.stringify({ pets: [{ name: '보리' }] }); store['ds.proj.list'] = JSON.stringify([{ id: 'p1', title: '출산 준비', kind: 'baby' }]);
  let x = win.DS_QA._core(ko).top; if (x.svc !== svc || (act && x.act !== act)) { bad++; console.log('  ✗ [명령어] ' + ko + ' → ' + x.svc + ' ' + x.act); }
  n++; store['pet.v1.check'] = JSON.stringify({ pets: [{ name: 'Bori' }] }); store['ds.proj.list'] = JSON.stringify([{ id: 'p1', title: 'Baby prep', kind: 'baby' }]);
  x = EN(en).top; if (x.svc !== svc) { bad++; console.log('  ✗ [명령어 en] ' + en + ' → ' + x.svc + ' ' + x.act); }
  else if (/[\uac00-\ud7a3]/.test((x.label || '') + (x.task || '') + (x.memo || '') + (x.title || ''))) { bad++; console.log('  ✗ [명령어 en] 한글 남음: ' + en + ' → ' + x.label + ' / ' + (x.task || '')); }
}
/* 내 기록 찾아가기(2026-11-16 「QC45 처분」): 이 기기의 기록 이름 + 처분·고치기·지우기·덧붙이기·보기 → 그 기록의 그 화면 */
{
  const REC = {
    ko: { 'assetly.u.U1.assets': [{ id: 'a1', name: 'QC45' }, { id: 'a2', name: '노트북 15인치' }], 'assetly.u.U1.book': [{ id: 'k1', type: 'entry', memo: '점심 국수', date: '2026-11-16', updatedAt: '2026-11-16' }, { id: 'k0', type: 'entry', memo: '점심 백반', date: '2026-11-03', updatedAt: '2026-11-03' }],
          'pet.v1.x': { pets: [{ id: 'p1', name: '보리' }], meds: [{ id: 'm1', name: '넥스가드' }] }, 'ds.proj.list': [{ id: 'j1', title: '가을 이사' }],
          'ds.idx.v1': { uid: 'U1', at: Date.now(), items: [{ s: 'envelope', n: '김민수', id: 'e1', k: '경조사' }, { s: 'business', n: '동네 꽃집', id: 'b1', k: '거래처', t: 'partner' }, { s: 'business', n: '원두', id: 'b2', k: '품목', t: 'item' }, { s: 'ptask', n: '인터넷 이전 신청', id: 't1', k: '할 일', proj: 'j1' }, { s: 'cal', n: '치과', id: 'c9', k: '일정', day: '2026-11-18' }, { s: 'cv', n: '데이터 분석가', id: 'i1', k: '이력서 항목' }] } },
    cases: [['QC45 처분', 'nav', '/asset/disposals/new/?assetId=a1'], ['QC45 사진 추가', 'nav', '/asset/assets/edit/?id=a1'], ['노트북 처분할래', 'nav', '/asset/disposals/new/?assetId=a2'],
      ['점심 수정', 'nav', '/asset/book/?edit=k1'], ['김민수 축의금 수정', 'envelope', 'edit'], ['동네 꽃집 정보 수정', 'business', 'edit'], ['가을 이사 계획 수정', 'project', 'edit'],
      ['넥스가드 투약 기록 보기', 'pet', 'view'], ['보리 급여 수정', 'pet', 'view'], ['오늘 운동 고치기', 'workout', 'edit'], ['가계부 고치기', 'nav', '/asset/book/'],
      ['11월 3일 점심 수정', 'nav', '/asset/book/?edit=k0'],
      ['치과 일정 수정', 'nav', '&edit=c9'], ['인터넷 이전 신청 완료', 'project', 'done'], ['식비 예산 30만원', 'nav', 'budget=1&cat=food&amt=300000'], ['이번 달 얼마 썼어', 'nav', '/asset/book/'], ['알림 꺼줘', 'nav', '#notif-prefs-root'], ['점심 먹었음', 'memo', ''], ['치과 금요일로 미뤄', 'nav', '&to='], ['치과 일정 지워', 'nav', '&del=1'], ['데이터 분석가 경력 수정', 'cv', 'screen'], ['내일 3시 치과', 'cal', ''], ['치과 3만원', 'asset', ''],
      ['가계부 예산 정하기', 'nav', '/asset/book/?budget=1'], ['비밀번호 변경', 'nav', '#pw-card'], ['알림 끄기', 'nav', '#notif-prefs-root'], ['처분 목록', 'nav', '/asset/disposals/'],
      ['이력서 보기 코드', 'cv', 'screen'], ['누가 내 이력서 봤어', 'cv', 'screen'], ['재고 보기', 'business', 'screen'], ['부가세 계산', 'business', 'screen'], ['식단 기록', 'workout', 'screen'],
      ['루틴 짜기', 'workout', 'screen'], ['주소록', 'envelope', 'screen'], ['반려동물 추가', 'pet', 'screen'], ['계획 목록', 'project', 'screen'], ['글자 크게', 'set', 'font'],
      ['물건 여러 개 등록', 'nav', '/asset/assets/bulk/'], ['탈퇴하고 싶어', 'nav', '#wd-card'],
      /* 상황별 한 줄(2026-11-17, docs/ONELINE-SCENARIOS.md) */
      ['가계부 가족과 함께 보기', 'nav', '/asset/book/?share=1'], ['음악 구독 해지', 'nav', '/asset/'], ['공동 일정', 'nav', '/family/'], ['가계부 어떻게 써', 'help', ''],
      ['보리 산책 끝', 'pet', 'walk-stop'], ['보리 급여', 'pet', 'food'], ['보리 소변 검사', 'pet', 'utest'], ['보리 알레르기 닭고기', 'pet', 'allergy'], ['넥스가드 먹였어', 'pet', 'meds'], ['반려동물 지우기', 'pet', 'screen'], ['보리 기록 공유', 'pet', 'screen'], ['내일 일정 뭐야', 'nav', '/?cal=1&day='], ['챌린지 확인', 'tip', ''], ['가을 이사 끝', 'project', 'done'], ['이사 날짜 바꾸기', 'project', 'edit'], ['이사 계획 수정', 'project', 'edit'], ['동네 꽃집 20만원 받음', 'business', 'edit'], ['노트북 120만원에 샀음', 'asset', 'expense'],
      ['이력서 메일로 보내기', 'cv', 'screen'], ['이력서 영어로', 'cv', 'screen'], ['운동 끝', 'workout', 'finish'],
      ['김민수 결혼식 초대받음 다음달 12일', 'envelope', 'recout'], ['사람 추가 이영희', 'envelope', 'screen'], ['경조사 엑셀 내려받기', 'envelope', 'screen'], ['어제 축의금 수정', 'envelope', 'edit'],
      ['원두 2kg 입고', 'business', 'in'], ['원두 3개 사용', 'business', 'use'], ['매출 엑셀', 'business', 'screen'],
      ['여행 계획 만들기', 'project', 'screen'], ['가을 이사 예산 이사업체 80만원', 'project', 'cost'], ['가을 이사 함께 계획', 'project', 'share'], ['함께 계획하기', 'project', 'screen'],
      ['고정비 추가 월세 100만원', 'asset', 'fixed'], ['다크 모드', 'set', 'theme'], ['사업소득 300만원', 'asset', 'income'], ['가게 소모품 내 카드로 3만원 결제', 'asset', 'expense'], ['운영비 5000원', 'asset', 'expense'], ['이번 달 순이익 가계부에 넣어줘', 'nav', '/asset/'], ['로그아웃', 'nav', '#pw-card'],
      ['점심 9000원', 'asset', ''], ['김민수 축의금 추가 10만원', 'envelope', ''], ['점심 기록', 'memo', '']]
  };
  win.DS_HOME = { uid: 'U1' };
  for (const k in REC.ko) store[k] = JSON.stringify(REC.ko[k]);
  for (const [t, svc, want] of REC.cases) {
    n++; const x = Q.classify(t).top, got = x.href || x.recop || x.act || '';
    if (x.svc !== svc || (want && got.indexOf(want) < 0 && x.recop !== want && x.act !== want)) { bad++; console.log('  ✗ [내 기록] ' + t + ' → ' + x.svc + ' ' + got); }
  }
  for (const k in REC.ko) delete store[k]; delete win.DS_HOME;
}
/* 부모님 한 줄(2026-11-27) → 2026-11-28 어르신 걷어냄: 기록장이 있어도 어르신 화면으로 보내지 않음 */
{
  const SN = [['어머니 혈압 130/85', 'senior'], ['공복 혈당 110', 'senior'], ['어머니 아침 약 드심', 'senior'], ['요양보호사 3시간 방문', 'senior'], ['점심 국수 9000원', 'asset']];
  store['ds.senior.sum.U1'] = JSON.stringify({ ppl: [{ id: 's1', name: '어머니' }] }); store['pet.v1.check'] = JSON.stringify({ pets: [{ name: '보리' }] });
  for (const [t, svc] of SN) { n++; const x = win.DS_QA._core(t).top; if (svc === 'senior' ? x.svc === 'senior' : x.svc !== svc) {   /* 2026-11-28 어르신 걷어냄 — 이제는 어르신 화면으로 가면 안 됨 */ bad++; console.log('  ✗ [부모님] ' + t + ' → ' + x.svc + ' ' + x.act); } }
  delete store['ds.senior.sum.U1']; n++; if (win.DS_QA._core('어머니 혈압 130/85').top.svc === 'senior') { bad++; console.log('  ✗ [부모님] 기록장이 없는데 부모님으로 감'); }
}
if (bad) { console.log('✗ 한 줄 기록 분류: ' + (n - bad) + '/' + n + ' 맞음'); process.exit(1); }
console.log('✓ 한 줄 기록 분류: ' + n + '/' + n + ' 맞음');
