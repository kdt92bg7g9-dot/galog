/* 「노는 기록 항목이 없게」 점검(2026-11-15 대표 지시)
   서비스의 기록을 만드는 코드(rec = { … } 처럼 저장할 칸을 모아 두는 곳)에서 칸 이름을 읽어,
   그 서비스 분석 파일(insight.js)의 FIELDS 목록에 빠진 칸이 있으면 실패로 알립니다.
   FIELDS 값이 '-' 로 시작하면 「분석에 쓰지 않는 이유가 있는 칸」(사진·내부 번호·가게 이름 등)입니다.
   서버 표에 저장하는 서비스(CV·Workout·Envelope·Business)는 docs/insight-schema.json 의 칸 목록 + sql/*.sql 의 add column 으로,
   Asset 은 datasmith-asset-src/lib/types.ts·book.ts 의 타입 칸으로 맞춰 봅니다. 표 전체를 쓰지 않으면 FIELDS[표] = { '*': '-:이유' }. */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const SERVICES = [
  { key: 'asset', insight: 'asset-insight.js', types: { Asset: 'lib/types.ts', DisposalCase: 'lib/types.ts', DisposalMoney: 'lib/types.ts', DisposalTransaction: 'lib/types.ts', BookEntry: 'lib/book.ts' }, mapTo: { DisposalMoney: 'DisposalCase' } },
  { key: 'pet', dir: 'pet/js', insight: 'pet/js/insight.js', alias: { 'list()': 'behaviors', 'logs()': 'medLogs', 'meds()': 'meds' }, fileCol: { 'groom.js': 'grooms', 'behavior.js': 'behaviors', 'walksigns.js': 'signs' } },
  { key: 'cv', insight: 'cv/insight.js', db: 'cv' },
  { key: 'workout', insight: 'workout/insight.js', db: 'workout' },
  { key: 'envelope', insight: 'envelope/insight.js', db: 'envelope' },
  { key: 'business', insight: 'business/insight.js', db: 'business' },
  { key: 'project', insight: 'project/insight.js', db: 'project' }
];
let bad = 0;
function fieldsOf(file) {
  const src = fs.readFileSync(path.join(root, file), 'utf8'), m = /var FIELDS = (\{[\s\S]*?\n  \});/.exec(src);
  if (!m) return null; return Function('return ' + m[1])();
}
function blocks(src) {
  const out = [], re = /(?:(?:const|var|let)\s+(?:rec|wrec|r)\s*=\s*|S\.(\w+)\.(?:push|unshift)\()\{/g; let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length, depth = 1; while (i < src.length && depth) { const c = src[i++]; if (c === '{') depth++; else if (c === '}') depth--; }
    const body = src.slice(m.index + m[0].length, i - 1), after = src.slice(i, i + 700);
    /* 맨 바깥 칸 이름만(안쪽 객체 무시) */
    let d = 0, top = ''; for (const c of body) { if (c === '{' || c === '(' || c === '[') d++; else if (c === '}' || c === ')' || c === ']') d--; else if (!d) top += c; if (d && (c === '{' || c === '(' || c === '[')) top += ' '; }
    const keys = [...(',' + top).matchAll(/[,{]\s*([a-zA-Z_]\w*)\s*(?=[:,}]|$)/g)].map(x => x[1]).concat([...after.matchAll(/\brec\.(\w+)\s*=(?!=)/g)].map(x => x[1]));
    out.push({ keys, after, inline: m[1] });
  }
  return out;
}
for (const s of SERVICES) {
  if (!s.insight) { console.log(`  · ${s.key}: 조합 분석 준비 중(분석 파일 없음)`); continue; }
  const F = fieldsOf(s.insight); if (!F) { bad++; console.log(`  · ${s.key}: ${s.insight} 에 FIELDS 목록이 없어요`); continue; }
  if (s.db) {   /* 서버 표: 칸 목록 + 뒤에 더한 칸(sql 파일) */
    const SC = JSON.parse(fs.readFileSync(path.join(root, 'docs/insight-schema.json'), 'utf8'))[s.db] || {};
    const sqlDir = path.join(root, 'sql'); const extra = {};
    for (const f of fs.readdirSync(sqlDir).filter(f => f.endsWith('.sql') && !/rollback/.test(f))) { const t = fs.readFileSync(path.join(sqlDir, f), 'utf8'); for (const m of t.matchAll(/alter\s+table\s+(?:if\s+exists\s+)?(?:\w+\.)?(\w+)\s+add\s+column\s+(?:if\s+not\s+exists\s+)?(\w+)/gi)) (extra[m[1]] = extra[m[1]] || []).push(m[2]); }
    for (const t of Object.keys(SC)) { const cols = SC[t].concat(extra[t] || []); if (!F[t]) { bad++; console.log(`  · ${s.key}: 표 ${t} 가 FIELDS 에 없어요`); continue; } if (F[t]['*']) continue; const miss = cols.filter(c => !(c in F[t])); if (miss.length) { bad++; console.log(`  · ${s.key}: 표 ${t} 의 칸 ${[...new Set(miss)].join(', ')} 이(가) FIELDS 에 없어요`); } }
    for (const t of Object.keys(extra)) if (!SC[t] && F[t] && !F[t]['*']) { const miss = extra[t].filter(c => !(c in F[t])); if (miss.length) { bad++; console.log(`  · ${s.key}: 표 ${t} 의 칸 ${miss.join(', ')} 이(가) FIELDS 에 없어요`); } }
  }
  if (s.types) {   /* Asset: 타입 칸 */
    for (const T in s.types) { const src = fs.readFileSync(path.join(root, 'datasmith-asset-src', s.types[T]), 'utf8'), m = new RegExp('export type ' + T + ' = \\{([\\s\\S]*?)\\n\\};').exec(src); if (!m) { bad++; console.log(`  · asset: 타입 ${T} 를 찾지 못했어요`); continue; }
      const cols = [...m[1].matchAll(/^\s{2}(\w+)\??:/gm)].map(x => x[1]), tgt = (s.mapTo && s.mapTo[T]) || T; if (!F[tgt]) { bad++; console.log(`  · asset: FIELDS 에 ${tgt} 가 없어요`); continue; }
      const miss = cols.filter(c => !(c in F[tgt])); if (miss.length) { bad++; console.log(`  · asset: ${T} 의 칸 ${miss.join(', ')} 이(가) FIELDS 에 없어요`); } }
  }
  const files = s.dir ? fs.readdirSync(path.join(root, s.dir)).filter(f => f.endsWith('.js') && f !== 'insight.js') : [];
  for (const f of files) {
    const src = fs.readFileSync(path.join(root, s.dir, f), 'utf8');
    for (const b of blocks(src)) {
      let col = b.inline || (/S\.(\w+)\.(?:push|unshift)\(/.exec(b.after) || /S\.(\w+)\s*=\s*S\.\1\s*\|\|/.exec(b.after) || [])[1];
      if ((!col || !F[col]) && s.fileCol && s.fileCol[f]) col = s.fileCol[f];
      if (!col && s.alias) for (const a in s.alias) if (b.after.includes(a + '.push(')) col = s.alias[a];
      if (!col || !F[col]) continue;
      const miss = b.keys.filter(k => !(k in F[col]));
      if (miss.length) { bad++; console.log(`  · ${s.key}: ${s.dir}/${f} 의 ${col} 기록 칸 ${miss.join(', ')} 이(가) 분석 목록(FIELDS)에 없어요 — 분석에 쓰거나 '-:이유' 로 적어 주세요`); }
    }
  }
  const src = fs.readFileSync(path.join(root, s.insight), 'utf8');
  const body = src.replace(/var FIELDS = \{[\s\S]*?\n  \};/, '');
  for (const col in F) for (const k in F[col]) { if (k === '*' || String(F[col][k]).startsWith('-')) continue; if (!new RegExp('\\b' + k + '\\b').test(body)) { bad++; console.log(`  · ${s.key}: FIELDS 의 ${col}.${k} 를 쓴다고 적었지만 분석 코드에서 읽지 않아요`); } }
}
console.log(bad ? `\n분석 항목 점검: 고칠 곳 ${bad}개` : '분석 항목 점검: 통과');
process.exit(bad ? 1 : 0);
