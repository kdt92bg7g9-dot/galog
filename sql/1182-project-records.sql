-- ============================================================
-- [1182] 계획서(PROJECT)도 「기록」으로 세기 (2026-11-16 대표 지시 「계획서 관련 미뤄 둔 일 다 이어서」)
--   · 계획서에 할 일·예산·메모를 적거나 고치면 다른 서비스처럼 기록한 날(ds_engage_days)·기록 수(ds_rec_progress·ds_rec_days)에 들어갑니다.
--     → 기록 챌린지(「모든 서비스」), 공방 칭호(계획서 칭호 7개 새로), 한 해 돌아보기, 기록 크레딧이 계획서도 셉니다.
--   · 이용자 데이터는 바꾸거나 지우지 않습니다. 허용 목록(check·함수 안의 서비스 목록)에 'project' 를 더할 뿐입니다.
--   · 바꾸기 전 함수 정의를 backup_1182_fn 에 남깁니다. 재실행 안전(이미 project 가 있으면 다시 더하지 않음).
--   · 되돌리기: 1182-project-records-rollback.sql
-- ============================================================
create table if not exists public.backup_1182_fn (sig text primary key, def text not null, saved_at timestamptz not null default now());
alter table public.backup_1182_fn enable row level security;
revoke all on public.backup_1182_fn from public, anon, authenticated;

do $do$
declare r record; d text; n text;
begin
  for r in select p.oid, p.oid::regprocedure::text sig from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.oid::regprocedure::text in
      ('ds_engage_set(text,integer)', 'ds_engage_mark(text)', 'ds_engage_state(text)', 'ds_rec_state()', 'ds_rec_add(text)', '_ds_title_stats(uuid)', '_ds_rec_name(text)', '_ds_title_cat()')
  loop
    d := pg_get_functiondef(r.oid);
    insert into public.backup_1182_fn(sig, def) values (r.sig, d) on conflict (sig) do nothing;
    if position('''project''' in d) > 0 then continue; end if;
    n := d;
    n := replace(n, $q$'asset','pet','cv','business','workout','envelope'$q$, $q$'asset','pet','cv','business','workout','envelope','project'$q$);
    n := replace(n, $q$'asset','pet','cv','workout','envelope','business'$q$, $q$'asset','pet','cv','workout','envelope','business','project'$q$);
    n := replace(n, $q$when 'business' then '매출·손익'$q$, $q$when 'business' then '매출·손익' when 'project' then '계획서'$q$);
    if n <> d then execute n; end if;
  end loop;
end $do$;

-- 공방 칭호: 계획서 7개(다른 서비스와 같은 단계 1·10·30·50·100·300·1000)
do $do$ declare j jsonb := public._ds_title_cat() || '{
  "s_project_1":["svc_project",1,"첫 계획 한 줄",1,"계획서"],
  "s_project_10":["svc_project",10,"준비 열 줄",1,"계획서"],
  "s_project_30":["svc_project",30,"차근차근 준비꾼",2,"계획서"],
  "s_project_50":["svc_project",50,"계획 정리가",2,"계획서"],
  "s_project_100":["svc_project",100,"백 줄 계획서",3,"계획서"],
  "s_project_300":["svc_project",300,"큰일 해결사",4,"계획서"],
  "s_project_1000":["svc_project",1000,"천 줄의 계획서",5,"계획서"]}'::jsonb;
begin
  execute format('create or replace function public._ds_title_cat() returns jsonb language sql immutable set search_path = public, pg_temp as %L', 'select ' || quote_literal(j::text) || '::jsonb');
end $do$;
revoke all on function public._ds_title_cat() from public, anon, authenticated;

-- 허용 목록(check)에 project
do $do$
declare t text; c text;
begin
  foreach t in array array['ds_engage_days', 'ds_engage_goals', 'ds_dwell_days'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    select conname into c from pg_constraint where conrelid = ('public.' || t)::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%''envelope''%' limit 1;
    if c is not null and (select pg_get_constraintdef(oid) from pg_constraint where conrelid = ('public.' || t)::regclass and conname = c) not ilike '%''project''%' then
      execute format('alter table public.%I drop constraint %I', t, c);
      execute format('alter table public.%I add constraint %I check (service = any (array[''asset'',''pet'',''cv'',''business'',''workout'',''envelope'',''project'']))', t, c);
    end if;
  end loop;
  if to_regclass('public.ds_rec_progress') is not null then
    select conname into c from pg_constraint where conrelid = 'public.ds_rec_progress'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%''envelope''%' limit 1;
    if c is not null and (select pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.ds_rec_progress'::regclass and conname = c) not ilike '%''project''%' then
      execute format('alter table public.ds_rec_progress drop constraint %I', c);
      execute format('alter table public.ds_rec_progress add constraint %I check (svc = any (array[''asset'',''pet'',''cv'',''workout'',''envelope'',''business'',''project'']))', c);
    end if;
  end if;
end $do$;
