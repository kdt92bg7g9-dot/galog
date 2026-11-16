-- [1182] 되돌리기 — 계획서를 기록으로 세지 않게 돌립니다.
-- 주의: 허용 목록(check)을 되돌리려면 계획서 기록 줄(service/svc = 'project')이 없어야 합니다.
--       아래는 그 줄을 먼저 backup_1182_rows_* 표로 옮겨 둔 뒤(OPERATING_RULES 18) 지웁니다. 1182 를 다시 실행한 뒤 옮겨 둔 줄을 insert 로 되살릴 수 있습니다.
--       받은 크레딧·칭호는 되돌리지 않습니다(이미 준 혜택은 그대로).
create table if not exists public.backup_1182_rows_engage as select * from public.ds_engage_days where false;
insert into public.backup_1182_rows_engage select * from public.ds_engage_days where service = 'project';
create table if not exists public.backup_1182_rows_progress as select * from public.ds_rec_progress where false;
insert into public.backup_1182_rows_progress select * from public.ds_rec_progress where svc = 'project';
alter table public.backup_1182_rows_engage enable row level security; alter table public.backup_1182_rows_progress enable row level security;
revoke all on public.backup_1182_rows_engage, public.backup_1182_rows_progress from public, anon, authenticated;
delete from public.ds_engage_days where service = 'project';
delete from public.ds_rec_progress where svc = 'project';
do $do$ begin
  if to_regclass('public.ds_engage_goals') is not null then
    create table if not exists public.backup_1182_rows_goals as select * from public.ds_engage_goals where false;
    insert into public.backup_1182_rows_goals select * from public.ds_engage_goals where service = 'project';
    alter table public.backup_1182_rows_goals enable row level security; revoke all on public.backup_1182_rows_goals from public, anon, authenticated;
    delete from public.ds_engage_goals where service = 'project'; end if;
  if to_regclass('public.ds_dwell_days') is not null then
    create table if not exists public.backup_1182_rows_dwell as select * from public.ds_dwell_days where false;
    insert into public.backup_1182_rows_dwell select * from public.ds_dwell_days where service = 'project';
    alter table public.backup_1182_rows_dwell enable row level security; revoke all on public.backup_1182_rows_dwell from public, anon, authenticated;
    delete from public.ds_dwell_days where service = 'project'; end if;
end $do$;
do $do$
declare t text; c text;
begin
  foreach t in array array['ds_engage_days', 'ds_engage_goals', 'ds_dwell_days'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    select conname into c from pg_constraint where conrelid = ('public.' || t)::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%''project''%' limit 1;
    if c is not null then
      execute format('alter table public.%I drop constraint %I', t, c);
      execute format('alter table public.%I add constraint %I check (service = any (array[''asset'',''pet'',''cv'',''business'',''workout'',''envelope'']))', t, c);
    end if;
  end loop;
  select conname into c from pg_constraint where conrelid = 'public.ds_rec_progress'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%''project''%' limit 1;
  if c is not null then
    execute format('alter table public.ds_rec_progress drop constraint %I', c);
    execute format('alter table public.ds_rec_progress add constraint %I check (svc = any (array[''asset'',''pet'',''cv'',''workout'',''envelope'',''business'']))', c);
  end if;
end $do$;
do $do$ declare r record; begin for r in select def from public.backup_1182_fn loop execute r.def; end loop; end $do$;
revoke all on function public._ds_title_cat() from public, anon, authenticated;
