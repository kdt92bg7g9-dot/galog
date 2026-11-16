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
if (bad) { console.log('✗ 한 줄 기록 분류: ' + (n - bad) + '/' + n + ' 맞음'); process.exit(1); }
console.log('✓ 한 줄 기록 분류: ' + n + '/' + n + ' 맞음');
