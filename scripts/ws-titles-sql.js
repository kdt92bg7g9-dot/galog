#!/usr/bin/env node
/* 칭호 목록(workshop/ws-titles.js) → 서버 값표 함수(sql/1153-titles-catalog.sql). 목록을 바꾸면 다시 돌리고 스테이징 → 운영 순서로 실행합니다. */
const path = require('path'), fs = require('fs');
const T = require(path.join(__dirname, '..', 'workshop', 'ws-titles.js'));
const map = {}; T.LIST.forEach(t => { map[t.k] = [t.st, t.t, t.n, t.tier, t.g]; });
const json = JSON.stringify(map).replace(/'/g, "''");
fs.writeFileSync(path.join(__dirname, '..', 'sql', '1153-titles-catalog.sql'), `-- ============================================================
-- [1153a] 기록 칭호 값표 (자동 생성: node scripts/ws-titles-sql.js — 손으로 고치지 않습니다). 칭호 ${T.LIST.length}개. 재실행 안전.
-- ============================================================
create or replace function public._ds_title_cat() returns jsonb
language sql immutable set search_path = public, pg_temp as $cat$
  select '${json}'::jsonb
$cat$;
revoke all on function public._ds_title_cat() from public, anon, authenticated;
`);
console.log('칭호 ' + T.LIST.length + '개 → sql/1153-titles-catalog.sql');
