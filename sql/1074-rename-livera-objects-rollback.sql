-- ============================================================
-- 1074-rename-livera-objects-rollback.sql — 1074 되돌리기 (datasmith_… → livera_…)
-- · 1074 가 남긴 기록 표(public._ds_rename_1074)에 있는 항목만 정확히 되돌립니다(원래부터 datasmith_ 였던 것은 건드리지 않음).
-- · 함수 본문도 같은 규칙으로 되돌려 재등록. 한 번에 전부 성공하거나 전부 취소. 기록 표가 없으면 아무것도 하지 않습니다.
-- · 되돌린 뒤 화면 스위치 scripts/db-names.<환경> 를 old 로 바꿔 재배포하세요.
-- ============================================================
do $rb$
declare
  r record; d text; m text; n int := 0; nf int := 0; schemas text[]; toks text[];
begin
  if to_regclass('public._ds_rename_1074') is null then
    raise notice '1074 기록이 없습니다(이미 되돌렸거나 적용 전). 아무것도 하지 않습니다.'; return;
  end if;
  schemas := array['public'] || coalesce(array(
    select s from unnest(array['livfolio','moapet','resume_archive','datasmith_asset','datasmith_pet','datasmith_cv']) s
     where to_regnamespace(s) is not null), '{}');

  create temp table _ds_fn1074b on commit drop as
    select p.oid as oid, pg_get_functiondef(p.oid) as def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = any (schemas) and p.prokind in ('f', 'p')
       and (p.prosrc ~ 'datasmith_' or array_to_string(p.proconfig, ',') ~ 'datasmith_' or p.oid in (select obj_oid from public._ds_rename_1074 where kind in ('function','procedure')));

  -- 이름 되돌리기: 함수 → 정책 → 트리거 → 제약 → 인덱스 → 표 (적용의 반대 순서)
  for r in select * from public._ds_rename_1074 where kind in ('function', 'procedure') order by id desc loop
    execute format('alter %s %s rename to %I', r.kind,
      (select format('%I.%I(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid)) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where p.oid = r.obj_oid), r.old_name);
  end loop;
  for r in select * from public._ds_rename_1074 where kind = 'policy' order by id desc loop
    execute format('alter policy %I on %s rename to %I', r.new_name, (select polrelid::regclass::text from pg_policy where oid = r.obj_oid), r.old_name);
  end loop;
  for r in select * from public._ds_rename_1074 where kind = 'trigger' order by id desc loop
    execute format('alter trigger %I on %s rename to %I', r.new_name, (select tgrelid::regclass::text from pg_trigger where oid = r.obj_oid), r.old_name);
  end loop;
  for r in select * from public._ds_rename_1074 where kind = 'constraint' order by id desc loop
    execute format('alter table %s rename constraint %I to %I', (select conrelid::regclass::text from pg_constraint where oid = r.obj_oid), r.new_name, r.old_name);
  end loop;
  for r in select * from public._ds_rename_1074 where kind = 'index' order by id desc loop
    execute format('alter index %I.%I rename to %I', r.nsp, r.new_name, r.old_name);
  end loop;
  for r in select * from public._ds_rename_1074 where kind in ('table', 'sequence', 'view', 'matview') order by id desc loop
    execute format('alter %s %I.%I rename to %I',
      case r.kind when 'sequence' then 'sequence' when 'view' then 'view' when 'matview' then 'materialized view' else 'table' end,
      r.nsp, r.new_name, r.old_name);
  end loop;

  -- 함수 본문 되돌리기
  select array_agg(new_name order by length(new_name) desc) into toks from public._ds_rename_1074;
  for r in select * from _ds_fn1074b loop
    d := r.def;
    for m in select unnest(toks) loop
      if position(m in d) > 0 then
        d := regexp_replace(d, '\m' || m || '\M', replace(m, 'datasmith_', 'livera_'), 'g');
      end if;
    end loop;
    execute d; nf := nf + 1;
  end loop;

  if to_regclass('cron.job') is not null then
    for r in select * from public._ds_rename_1074 where kind in ('function', 'table') loop
      execute format('update cron.job set command = regexp_replace(command, %L, %L, ''g'') where command ~ %L', '\m' || r.new_name || '\M', r.old_name, '\m' || r.new_name || '\M');
    end loop;
  end if;

  select count(*) into n from public._ds_rename_1074;
  drop table public._ds_rename_1074;
  perform pg_notify('pgrst', 'reload schema');
  raise notice '되돌림 완료: 이름 %개, 함수 본문 %개', n, nf;
end
$rb$;
