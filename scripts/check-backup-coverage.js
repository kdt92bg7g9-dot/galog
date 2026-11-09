#!/usr/bin/env node
/* 통합 백업 누락 점검: sql/ 안의 모든 테이블이 ds_export_complete(1040)의 규칙 중 하나에 들어가는지 확인.
   (자동 포함 = 사용자 컬럼 보유 / SPECIAL 관계 규칙 / EXCLUDED 사유 기록) — 어디에도 안 들어가면 실패. */
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'sql');
const fn = fs.readFileSync(path.join(dir, '1040-complete-backup.sql'), 'utf8');
const arr = (re) => { const m = fn.match(re); return m ? [...m[1].matchAll(/'([a-z_]+\.[a-z_0-9]+)'/g)].map(x => x[1]) : []; };
const EXC = arr(/ex_names text\[\] := array\[([\s\S]*?)\];/);
const SPEC = [...fn.matchAll(/'((?:public|livfolio|moapet|resume_archive)\.[a-z_0-9]+)'\s*,\s*'/g)].map(x => x[1]);
const OWN = ['user_id','owner_id','author_id','created_by','host_id','requester_id','member_id','from_user','to_user','target_user','actor_id','uid','profile_user_id'];
const tabs = {};
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.sql') || /rollback|^BUNDLE|^_bk/.test(f)) continue;
  const t = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of t.matchAll(/create table(?: if not exists)?\s+((?:[a-z_]+\.)?[a-z_0-9]+)\s*\(([\s\S]*?)\n\)\s*;/gi)) {
    let n = m[1]; if (!n.includes('.')) n = 'public.' + n; if (/\._bk_/.test(n)) continue;
    const cols = m[2].split('\n').map(l => l.trim()).filter(l => l && !/^(--|primary|unique|constraint|foreign|check)/i.test(l)).map(l => l.split(/\s+/)[0].replace(/[",]/g, ''));
    tabs[n] = cols;
  }
}
const bad = [];
for (const [n, cols] of Object.entries(tabs)) if (!EXC.includes(n) && !SPEC.includes(n) && !cols.some(c => OWN.includes(c))) bad.push(n);
/* 나중에 ALTER 로 사용자 컬럼이 붙는 테이블은 실행 시 meta.unmapped 로 드러나며, 여기서는 알려진 것만 허용 */
const ALTERED = ['resume_archive.profile','resume_archive.sections','resume_archive.items','resume_archive.access_codes','resume_archive.signup_requests','public.svc_users'];
const miss = bad.filter(n => !ALTERED.includes(n));
console.log('테이블 ' + Object.keys(tabs).length + '개 점검 — 자동포함/관계규칙/제외사유 중 하나에 들어가야 함');
if (miss.length) { console.error('✗ 백업 규칙이 없는 테이블: ' + miss.join(', ') + '\n  → sql/1040-complete-backup.sql 의 SPECIAL 또는 EXCLUDED 에 추가하세요 (docs/ADDING-A-SERVICE.md 백업 항목)'); process.exit(1); }
console.log('✓ 모든 테이블이 통합 백업 규칙에 포함됨' + (bad.length ? ' (실행 시 확인: ' + bad.filter(n => ALTERED.includes(n)).join(', ') + ')' : ''));
