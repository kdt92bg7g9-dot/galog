#!/usr/bin/env node
/* 장부 계산 자동 시험(2026-11-23 대표 「자동 시험 늘리기」): ledger/app.js 에서 계산 함수만 꺼내 정해 둔 예로 돌려 봅니다.
   배포 전에 돌고(pages.yml), 하나라도 틀리면 배포를 멈춥니다. 화면 · 서버는 건드리지 않습니다.
   함수를 고치거나 새 계산을 넣으면 여기에 예를 하나 더하시길 바랍니다. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'ledger', 'app.js'), 'utf8');
function grabFn(name) {
  const re = new RegExp('\\n  (?:async )?function ' + name + '\\s*\\('); const m = re.exec(SRC); if (!m) throw new Error('함수 없음: ' + name);
  const line = SRC.indexOf('\n', m.index + 1), first = SRC.slice(m.index + 1, line);
  if (/\}\s*$/.test(first) && (first.match(/\{/g) || []).length === (first.match(/\}/g) || []).length) return first;   /* 한 줄짜리 */
  const end = SRC.indexOf('\n  }\n', m.index + 1); if (end < 0) throw new Error('끝 없음: ' + name);
  return SRC.slice(m.index + 1, end + 4);
}
function grabVar(name) { const re = new RegExp('\\n  var ' + name + ' = '); const m = re.exec(SRC); if (!m) throw new Error('값 없음: ' + name);
  let end = SRC.indexOf(';\n', m.index + 1); while (end > 0) { const t = SRC.slice(m.index + 1, end + 1); try { new vm.Script(t); return t; } catch (e) { end = SRC.indexOf(';\n', end + 1); } } throw new Error('끝 없음: ' + name); }
const YM = '2026-11', NOW = new Date('2026-11-23T12:00:00');
const ctx = { console, YM, NOW, UID: 'u-test', X: { book: [], assets: [], biz: [], fixinc: [], cats: [] }, S: {}, localStorage: { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } },
  W: n => '₩' + Math.round(n).toLocaleString('ko-KR'), esc: s => String(s == null ? '' : s), inYM: (d, ym) => d && d.slice(0, 7) === (ym || YM),
  monthStart: (ym, back) => { const y = +ym.slice(0, 4), m = +ym.slice(5, 7) - back; const dt = new Date(y, m - 1, 1); return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-01'; },
  isFixed: a => a.category === 'fixedcost' || a.category === 'subscription', pmByName: () => null, pmList: () => [], pmNorm: b => b, catKind: () => 'expense' };
ctx.ymBack = n => ctx.monthStart(YM, n).slice(0, 7);
vm.createContext(ctx);
['EXP', 'NOSPEND', 'BEN_SYN', 'PMAI_MAP'].forEach(v => vm.runInContext(grabVar(v), ctx));
vm.runInContext('var PMAI_CATS = EXP.filter(function (c) { return c[0] !== "bizexp"; });', ctx);
['benSyn', 'benTok', 'benRuleHit', 'pmAiWords', 'pmAiLabel', 'pmAiParse', 'fixIncDone', 'fixIncLines', 'fixIncSum', 'myEntrySpend', 'mySaving', 'goalDep', 'goalTotal', 'goalBefore', 'fxHints', 'fxHintIgnKey', 'dupPairs', 'dupIgn', 'dupIgnKey'].forEach(f => vm.runInContext(grabFn(f), ctx));
let fail = 0, n = 0; const ok = (c, msg) => { n++; if (!c) { fail++; console.log('✗ ' + msg); } };
const run = s => vm.runInContext(s, ctx);
/* 1. AI 카드 혜택 — 둥근 따옴표 · 끝 쉼표 · 긴 이름 · 가게 종류 낱말 */
const P = run(`pmAiParse('{\\u201Ctype\\u201D: \\u201Cdiscount\\u201D, \\u201Crules\\u201D: [{\\u201Clabel\\u201D: \\u201C\\uc628\\ub77c\\uc778\\uc1fc\\ud551\\ubab0/\\ubc30\\ub2ec\\uc571 7% \\uacb0\\uc81c\\uc77c\\ud560\\uc778\\u201D, \\u201Ckind\\u201D: \\u201Cpct\\u201D, \\u201Cval\\u201D: 7, \\u201Cmatch\\u201D: \\u201Ccats\\u201D, \\u201Ccats\\u201D: [\\u201Cliving\\u201D], \\u201Cwords\\u201D: [\\u201C\\ubc30\\ub2ec\\uc571\\u201D],}]}')`);
ok(P.ben.rules.length === 1, 'AI 혜택: 둥근 따옴표 · 끝 쉼표를 읽어야 함');
ok(P.ben.rules[0].label.length <= 16 && !/%|결제일/.test(P.ben.rules[0].label), 'AI 혜택: 이름을 짧게 줄여야 함 — ' + P.ben.rules[0].label);
ok(P.ben.rules[0].words.indexOf('배달') >= 0 && P.ben.rules[0].cats.indexOf('living') < 0, 'AI 혜택: 「배달앱」→ 배달, 짐작 분류(생활용품)는 빼야 함');
/* 2. 혜택 판정 — 가게 이름 넓혀 읽기 · 카드별로 고른 낱말 */
const R = { label: '배달', match: 'cats', cats: [], words: ['배달'] };
ok(run('benRuleHit')(R, { memo: '요기요 치킨', category: 'food' }, null), '혜택 판정: 배달 가게 이름이면 배달로 셈');
ok(!run('benRuleHit')(R, { memo: '치킨집', category: 'food' }, null), '혜택 판정: 모르는 가게는 셈하지 않음');
ok(run('benRuleHit')(R, { memo: '치킨집 야식', category: 'food' }, { learn: { '치킨집': '배달' } }), '혜택 판정: 고른 낱말(learn)은 셈');
/* 3. 고정 수입 · 저축 */
ctx.X.fixinc = [{ id: 'f1', name: '월급', amount: 3000000, day: 25, cat: 'salary', start: '2026-09' }];
ok(run('fixIncSum')('2026-10') === 3000000, '고정 수입: 지난달은 셈');
ok(run('fixIncSum')('2026-11') === 0, '고정 수입: 이번 달은 받는 날(25일) 전이면 셈하지 않음');
ok(run('fixIncSum')('2026-08') === 0, '고정 수입: 시작 달 전은 셈하지 않음');
ctx.X.book = [{ id: 'b1', kind: 'income', category: 'salary', date: '2026-10-25', amount: 2900000 }];
ok(run('fixIncSum')('2026-10') === 0, '고정 수입: 그 달에 같은 분류 수입을 직접 기록했으면 겹치지 않게 뺌');
/* 3-1. 지원금 · 수당(2026-11-23): 한 분류에 여러 줄 — 이름이 메모에 든 기록만 그 줄을 대신함 */
ctx.X.fixinc = [{ id: 's1', name: '부모급여', amount: 1000000, day: 25, cat: 'support', start: '2026-09' }, { id: 's2', name: '아동수당', amount: 100000, day: 25, cat: 'support', start: '2026-09' }];
ctx.X.book = [];
ok(run('fixIncSum')('2026-10') === 1100000, '지원금 · 수당: 두 줄 모두 셈');
ctx.X.book = [{ id: 'b2', kind: 'income', category: 'support', date: '2026-10-15', amount: 500000, memo: '출산축하금' }];
ok(run('fixIncSum')('2026-10') === 1100000, '지원금 · 수당: 다른 지원금을 기록해도 고정 수입 두 줄은 그대로 셈');
ctx.X.book = [{ id: 'b3', kind: 'income', category: 'support', date: '2026-10-25', amount: 1000000, memo: '부모 급여 들어옴' }];
ok(run('fixIncSum')('2026-10') === 100000, '지원금 · 수당: 부모급여를 직접 기록한 달은 그 줄만 빼고(띄어쓰기 무시) 아동수당은 셈');
ctx.X.fixinc = [{ id: 'f1', name: '월급', amount: 3000000, day: 25, cat: 'salary', start: '2026-09' }];
ctx.X.book = [{ id: 'b4', kind: 'income', category: 'salary', date: '2026-10-25', amount: 2900000, memo: '상여' }];
ok(run('fixIncSum')('2026-10') === 0, '고정 수입: 급여 등 다른 분류는 예전처럼 같은 분류 기록이 있으면 뺌');
ctx.X.book = [{ id: 'e1', kind: 'expense', category: 'saving', date: '2026-11-02', amount: 500000 }, { id: 'e2', kind: 'expense', category: 'food', date: '2026-11-03', amount: 12000 }];
ok(run('myEntrySpend')('2026-11') === 12000, '저축: 지출 합계에서 뺌');
ok(run('mySaving')('2026-11') === 500000, '저축: 따로 셈');
/* 4. 목표 — 이번 달 실제 저축 */
const G = { saved: 2000000, dep: { '2026-10': 1000000, '2026-11': 3000000 } };
ok(run('goalTotal')(G) === 6000000 && run('goalBefore')(G) === 3000000, '목표: 모은 돈 = 처음 + 달마다, 이번 달 넣기 전 금액');
/* 5. 고정비 찾기 */
ctx.X.book = ['2026-08-10', '2026-09-10', '2026-10-10', '2026-11-10'].map((d, i) => ({ id: 'n' + i, kind: 'expense', category: 'housing', date: d, amount: 55000 + i * 500, memo: '통신비' }));
ctx.X.assets = [];
ok(run('fxHints')().length === 1, '고정비 찾기: 매달 비슷한 지출을 찾아야 함');
ctx.X.assets = [{ category: 'fixedcost', name: '통신비' }];
ok(run('fxHints')().length === 0, '고정비 찾기: 이미 있는 고정비는 빼야 함');
/* 6. 겹친 기록 */
ctx.X.assets = []; ctx.X.pid = 'p1';
ctx.X.book = [{ id: 'k1', kind: 'expense', category: 'food', date: '2026-11-05', amount: 30000, memo: '장보기' }];
ctx.X.biz = [{ id: 'z1', category_id: 'c', entry_date: '2026-11-05', amount: 30000, memo: '장보기' }];
ok(run('dupPairs')().length === 1, '겹친 기록: 같은 날 · 같은 금액을 찾아야 함');
ctx.X.biz[0].source_ref = 'book:k1';
ok(run('dupPairs')().length === 0, '겹친 기록: 공유로 이어진 줄은 빼야 함');
console.log(fail ? '✗ 장부 계산 시험: ' + fail + '/' + n + ' 틀림' : '✓ 장부 계산 시험: ' + n + '/' + n + ' 맞음');
process.exit(fail ? 1 : 0);
