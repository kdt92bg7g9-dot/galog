/* 공개 「업데이트 소식」(UPDATES.md) 점검 — OPERATING_RULES 21
   ① 맨 위 판 번호가 VERSION 과 같다 ② 판마다 줄은 4개 이하 ③ 내부 정보(서버 구조·보안 세부·관리 도구·이용자 기록)가 없다 */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const txt = fs.readFileSync(path.join(root, 'UPDATES.md'), 'utf8');
const ver = fs.readFileSync(path.join(root, 'VERSION'), 'utf8').trim();
let bad = 0; const say = m => { bad++; console.log('  · ' + m); };
const secs = txt.split(/^## /m).slice(1);
if (!secs.length) say('판이 하나도 없어요');
const top = (secs[0] || '').split('\n')[0];
if (!top.startsWith('v' + ver + ' ')) say(`맨 위 판(${top.split(' ')[0]})이 VERSION(v${ver})과 달라요 — CHANGELOG.md 와 UPDATES.md 에 함께 적어 주세요`);
const BAN = /\b(SQL|RPC|RLS|anon|service_role|security ?definer|search_path|Supabase|GitHub|Cloudflare|eu-west|schema|스키마|rollback)\b|취약|우회|함수|스테이징|운영 서버|최고관리자|Super ?Admin|ADMIN CONSOLE|관리자 화면|\b1[01]\d\d\b|\bds_[a-z_]+|[a-z_]+\(\)/i;
secs.forEach(s => {
  const lines = s.split('\n'), title = lines[0];
  const items = lines.filter(l => /^- /.test(l));
  if (items.length > 4) say(`${title.split(' ')[0]}: 줄이 ${items.length}개예요(4개 이하)`);
  lines.forEach(l => { const m = l.match(BAN); if (m) say(`${title.split(' ')[0]}: 공개하면 안 되는 말 「${m[0]}」 — ${l.slice(0, 60)}`); });
});
if (bad) { console.log(`\n업데이트 소식 점검: 고칠 곳 ${bad}개`); process.exit(1); }
console.log(`업데이트 소식 점검: 통과 (판 ${secs.length}개, 맨 위 v${ver})`);
