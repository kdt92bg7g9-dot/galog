#!/usr/bin/env node
/* 공방 아이템 목록(workshop/ws-catalog.js) → 서버 값표 함수(sql/1148-workshop-catalog.sql)
   값(크레딧)·관리자 전용·분류는 서버가 이 함수로 판단합니다. 목록을 바꾸면 이 스크립트를 다시 돌리고 SQL 을 스테이징→운영 순서로 실행합니다. */
const path = require('path'), fs = require('fs');
const C = require(path.join(__dirname, '..', 'workshop', 'ws-catalog.js'));
const map = {};
C.ITEMS.forEach(i => { map[i.k] = [i.p | 0, i.a ? 1 : 0, i.c, i.s || 0, i.walk ? 1 : 0]; });   /* [값, 관리자 전용, 분류, 서비스, 걸어 다님] */
const json = JSON.stringify(map).replace(/'/g, "''");
const kits = {}; C.THEMES.forEach(t => { kits[t.k] = C.kit(t.k); });   /* 추구미별 처음 기본 세트(sql/1150) */
const kjson = JSON.stringify(kits).replace(/'/g, "''");
const out = `-- ============================================================
-- [1148b] 공방 아이템 값표 (자동 생성: node scripts/ws-catalog-sql.js — 손으로 고치지 않습니다)
--   아이템 ${C.ITEMS.length}개의 값(크레딧)·슈퍼어드민 전용 여부·분류. 1148-workshop.sql 보다 먼저 또는 함께 실행. 재실행 안전.
-- ============================================================
create or replace function public._ds_ws_cat() returns jsonb
language sql immutable set search_path = public, pg_temp as $cat$
  select '${json}'::jsonb
$cat$;
revoke all on function public._ds_ws_cat() from public, anon, authenticated;

-- 추구미별 처음 기본 세트(공방을 열 때 한 번 받음 — sql/1150)
create or replace function public._ds_ws_kit(p_theme text) returns text[]
language sql immutable set search_path = public, pg_temp as $kit$
  select coalesce(array(select jsonb_array_elements_text('${kjson}'::jsonb -> p_theme)), '{}'::text[])
$kit$;
revoke all on function public._ds_ws_kit(text) from public, anon, authenticated;
`;
fs.writeFileSync(path.join(__dirname, '..', 'sql', '1148-workshop-catalog.sql'), out);
console.log('아이템 ' + C.ITEMS.length + '개 → sql/1148-workshop-catalog.sql');
