-- ============================================================
-- 1078-rename-cnc-objects.sql  (v3.6.0)
-- 내부 저장 이름 변경 3차 (Envelope):  cnc_…  →  envelope_…
--   표(cnc_contacts, cnc_entries) · 함수(cnc_export·cnc_import·cnc_has_school·cnc_due_notifications·cnc_*_guard)
--   · 인덱스 · 제약 · 트리거 · 정책 · 가드 오류 이름(cnc_limit_reach 등) 모두
-- · 데이터·권한·정책 내용은 그대로입니다(이름표만 교체, 이동·복사 없음). 표·함수는 번호(OID)로 연결돼 있어 따라옵니다.
-- · 함수 본문 안의 옛 이름과 백업 파일 표지(datasmith-cnc → datasmith-envelope)도 새 이름으로 치환·재등록합니다.
-- · 한 번에 전부 성공하거나 전부 취소. 이미 바뀐 상태면 아무것도 하지 않습니다. 여러 번 실행해도 안전.
-- · 무엇을 바꿨는지는 표 public._ds_rename_1078 에 기록됩니다(되돌리기용, 일반 사용자 접근 불가).
-- · 되돌리기: 1078-rename-cnc-objects-rollback.sql
-- · 반드시 1077 실행 후, 화면(클라이언트) 배포와 같은 시간대에.
-- ============================================================
do $ren$
declare
  r record; d text; m text; n int := 0; nf int := 0;
  schemas text[];
  toks text[];          -- 옛 이름 전체(긴 것부터)
  left_n int; left_tok text;
begin
  -- 0) 이미 변경됐는지 / 전제
  if to_regclass('public._ds_rename_1078') is not null then
    raise notice '이미 변경되어 있습니다(기록 표 존재). 아무것도 하지 않습니다.'; return;
  end if;
  schemas := array['public'];

  create table public._ds_rename_1078 (
    id serial primary key, kind text not null, obj_oid oid not null, old_name text not null, new_name text not null,
    nsp text, parent text, done_at timestamptz not null default now());
  alter table public._ds_rename_1078 enable row level security;      -- 정책 없음 = API 로는 아무도 못 봄
  revoke all on public._ds_rename_1078 from anon, authenticated;

  -- 1) 대상 수집 (이름에 cnc_ 가 들어 있는 것)
  --    표·순번·뷰
  insert into public._ds_rename_1078 (kind, obj_oid, old_name, new_name, nsp)
  select case c.relkind when 'S' then 'sequence' when 'v' then 'view' when 'm' then 'matview' else 'table' end,
         c.oid, c.relname, replace(c.relname, 'cnc_', 'envelope_'), n.nspname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = any (schemas) and c.relname like '%cnc\_%' and c.relkind in ('r', 'p', 'S', 'v', 'm', 'f');
  --    제약에 딸리지 않은 인덱스
  insert into public._ds_rename_1078 (kind, obj_oid, old_name, new_name, nsp)
  select 'index', c.oid, c.relname, replace(c.relname, 'cnc_', 'envelope_'), n.nspname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = any (schemas) and c.relname like '%cnc\_%' and c.relkind in ('i', 'I')
     and not exists (select 1 from pg_constraint k where k.conindid = c.oid);
  --    제약(기본키·고유키는 딸린 인덱스 이름도 함께 바뀜)
  insert into public._ds_rename_1078 (kind, obj_oid, old_name, new_name, nsp, parent)
  select 'constraint', k.oid, k.conname, replace(k.conname, 'cnc_', 'envelope_'), n.nspname, k.conrelid::regclass::text
    from pg_constraint k join pg_namespace n on n.oid = k.connamespace
   where n.nspname = any (schemas) and k.conname like '%cnc\_%' and k.conrelid <> 0;
  --    트리거
  insert into public._ds_rename_1078 (kind, obj_oid, old_name, new_name, nsp, parent)
  select 'trigger', t.oid, t.tgname, replace(t.tgname, 'cnc_', 'envelope_'), n.nspname, t.tgrelid::regclass::text
    from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
   where not t.tgisinternal and n.nspname = any (schemas) and t.tgname like '%cnc\_%';
  --    정책
  insert into public._ds_rename_1078 (kind, obj_oid, old_name, new_name, nsp, parent)
  select 'policy', p.oid, p.polname, replace(p.polname, 'cnc_', 'envelope_'), n.nspname, p.polrelid::regclass::text
    from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = any (schemas) and p.polname like '%cnc\_%';
  --    함수·프로시저
  insert into public._ds_rename_1078 (kind, obj_oid, old_name, new_name, nsp)
  select case p.prokind when 'p' then 'procedure' else 'function' end, p.oid, p.proname, replace(p.proname, 'cnc_', 'envelope_'), n.nspname
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = any (schemas) and p.proname like '%cnc\_%';

  select count(*) into n from public._ds_rename_1078;
  if n = 0 then
    drop table public._ds_rename_1078;
    raise notice '바꿀 cnc_ 이름이 없습니다. 아무것도 하지 않습니다.'; return;
  end if;

  -- 2) 충돌 확인 (새 이름이 이미 있으면 전체 취소)
  for r in select * from public._ds_rename_1078 where kind in ('table', 'sequence', 'view', 'matview', 'index') loop
    if exists (select 1 from pg_class c where c.relnamespace = r.nsp::regnamespace and c.relname = r.new_name) then
      raise exception '새 이름 %.% 가 이미 있습니다. 중단합니다(아무것도 바뀌지 않음).', r.nsp, r.new_name; end if;
  end loop;
  for r in select * from public._ds_rename_1078 where kind in ('function', 'procedure') loop
    if exists (select 1 from pg_proc p where p.pronamespace = r.nsp::regnamespace and p.proname = r.new_name) then
      raise exception '새 함수 이름 %.% 가 이미 있습니다. 중단합니다(아무것도 바뀌지 않음).', r.nsp, r.new_name; end if;
  end loop;
  if exists (select 1 from public._ds_rename_1078 where length(new_name) > 63) then
    raise exception '새 이름이 63자를 넘는 항목이 있습니다. 중단합니다.'; end if;

  -- 3) 함수 정의를 바꾸기 전에 보관(본문 치환용) — 이름 변경 전에 읽어 둠
  create temp table _ds_fn1078 on commit drop as
    select p.oid as oid, pg_get_functiondef(p.oid) as def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = any (schemas) and p.prokind in ('f', 'p')
       and p.proname not like 'ds\_svc\_norm%'
       and (p.prosrc ~ '\mcnc_' or p.prosrc like '%datasmith-cnc%' or array_to_string(p.proconfig, ',') ~ 'cnc_' or p.proname like '%cnc\_%');

  -- 4) 이름 변경: 표·순번·뷰 → 인덱스 → 제약 → 트리거 → 정책 → 함수
  for r in select * from public._ds_rename_1078 where kind in ('table', 'sequence', 'view', 'matview') order by id loop
    execute format('alter %s %I.%I rename to %I',
      case r.kind when 'sequence' then 'sequence' when 'view' then 'view' when 'matview' then 'materialized view' else 'table' end,
      r.nsp, r.old_name, r.new_name);
  end loop;
  for r in select * from public._ds_rename_1078 where kind = 'index' order by id loop
    execute format('alter index %I.%I rename to %I', r.nsp, r.old_name, r.new_name);
  end loop;
  for r in select * from public._ds_rename_1078 where kind = 'constraint' order by id loop
    execute format('alter table %s rename constraint %I to %I',
      (select conrelid::regclass::text from pg_constraint where oid = r.obj_oid), r.old_name, r.new_name);
  end loop;
  for r in select * from public._ds_rename_1078 where kind = 'trigger' order by id loop
    execute format('alter trigger %I on %s rename to %I', r.old_name, (select tgrelid::regclass::text from pg_trigger where oid = r.obj_oid), r.new_name);
  end loop;
  for r in select * from public._ds_rename_1078 where kind = 'policy' order by id loop
    execute format('alter policy %I on %s rename to %I', r.old_name, (select polrelid::regclass::text from pg_policy where oid = r.obj_oid), r.new_name);
  end loop;
  for r in select * from public._ds_rename_1078 where kind in ('function', 'procedure') order by id loop
    execute format('alter %s %s rename to %I', r.kind,
      (select format('%I.%I(%s)', r.nsp, p.proname, pg_get_function_identity_arguments(p.oid)) from pg_proc p where p.oid = r.obj_oid), r.new_name);
  end loop;

  -- 5) 함수 본문 치환 후 재등록 (「옛 이름」 낱말만, 하이픈 표기·서비스 구분값은 건드리지 않음)
  select array_agg(old_name order by length(old_name) desc) into toks from public._ds_rename_1078;
  for r in select * from _ds_fn1078 loop
    d := r.def;
    for m in select unnest(toks) loop
      if position(m in d) > 0 then
        d := regexp_replace(d, '\m' || m || '\M', replace(m, 'cnc_', 'envelope_'), 'g');
      end if;
    end loop;
    -- 이름에 안 걸린 낱말(가드 오류 이름 cnc_limit_reach 등)·백업 파일 표지도 치환
    d := regexp_replace(d, '\mcnc_', 'envelope_', 'g');
    if (select p.proname from pg_proc p where p.oid = r.oid) <> 'admin_growth_summary' then
      d := replace(d, 'datasmith-cnc', 'datasmith-envelope');   -- 접속 기록 분석 함수는 옛 주소 기록도 읽어야 해서 제외
    end if;
    execute d; nf := nf + 1;
  end loop;

  -- 6) 예약 작업(pg_cron)이 있으면 명령문 안의 이름도 치환
  if to_regclass('cron.job') is not null then
    for r in select * from public._ds_rename_1078 where kind in ('function', 'table') loop
      execute format('update cron.job set command = regexp_replace(command, %L, %L, ''g'') where command ~ %L', '\m' || r.old_name || '\M', r.new_name, '\m' || r.old_name || '\M');
    end loop;
  end if;

  -- 7) API 설정 다시 읽기
  perform pg_notify('pgrst', 'reload schema');

  -- 8) 검산: 옛 이름 개체가 남았거나, 함수 본문에 옛 이름이 남으면 전체 취소
  select count(*) into left_n from public._ds_rename_1078 l
   where (l.kind in ('table', 'sequence', 'view', 'matview', 'index') and exists (select 1 from pg_class c where c.oid = l.obj_oid and c.relname = l.old_name))
      or (l.kind in ('function', 'procedure') and exists (select 1 from pg_proc p where p.oid = l.obj_oid and p.proname = l.old_name));
  if left_n > 0 then raise exception '옛 이름이 그대로인 개체가 %개 있어 전체 취소합니다.', left_n; end if;
  select p.proname into left_tok from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = any (schemas) and p.proname not like 'ds\_svc\_norm%' and p.prosrc ~ '\mcnc_' limit 1;
  if left_tok is not null then raise exception '함수 %의 본문에 옛 이름(cnc_)이 남아 있어 전체 취소합니다.', left_tok; end if;
  raise notice '완료: 이름 %개 변경(표·함수·인덱스·제약·트리거·정책), 함수 본문 %개 갱신', n, nf;
end
$ren$;
