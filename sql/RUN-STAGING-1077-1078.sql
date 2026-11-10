-- ============================================================
-- RUN-STAGING-1077-1078.sql — 서비스 이름 통일 + Envelope 이름 변경 (스테이징 전용 묶음)
-- 순서: 1077(서비스 구분값) → 1078(cnc_→envelope_). 각각 한 번에 전부 성공하거나 전부 취소. 여러 번 실행해도 안전.
-- 실행 시점: 스테이징 화면 배포(Build staging site)가 끝난 직후.
-- 되돌리기: 1078-rename-cnc-objects-rollback.sql → 1077-service-keys-rollback.sql 순서.
-- ============================================================
-- ============================================================
-- 1077-service-keys.sql  (v3.6.0) — 서비스 구분값 통일:  livfolio→asset · moapet→pet · resume→cv · cnc→envelope
-- 하는 일(모두 한 트랜잭션: 하나라도 실패하면 전부 취소 / 이미 했으면 아무것도 안 함):
--  ① 저장된 값 변환: 알림·멤버십·서비스 목록·알림 설정·서비스 공유·계정 연결·피드백·오류 보고·문의·집계 표의 서비스 칸
--     (예: 'livfolio'→'asset', 알림 중복 방지 키 'livfolio:warranty:…'→'asset:warranty:…', 이용자 설정 JSON 안의 서비스 이름)
--     행을 지우거나 옮기지 않고 칸의 글자만 바꿉니다. 바꾼 칸은 기록 표 public._ds_svcmig_1077 에 남겨 되돌릴 수 있습니다.
--  ② 허용 목록(CHECK)을 새 이름으로 교체, 정책(RLS)·함수 본문 안의 옛 이름도 새 이름으로 치환·재등록(원본은 보관)
--  ③ 옛 화면(새로고침 전 열려 있는 탭)이 옛 이름으로 저장·호출해도 새 이름으로 자동 변환(트리거·함수 입구 변환) — 오류 없이 동작
--  ④ 불변 기록(관리자 활동 기록 datasmith_admin_audit)은 수정하지 않습니다(수정 금지 장치가 있는 기록).
-- 시작 시 자동 점검: 변환 후 기본키가 겹치게 되는 행이 있으면 아무것도 바꾸지 않고 중단합니다.
-- 반드시 화면(클라이언트) 배포와 같은 시간대에. 되돌리기: 1077-service-keys-rollback.sql
-- ============================================================
begin;
do $m$
declare
  tr record; r record; cc record; d text; cnt bigint; nf int := 0; np int := 0; ncons int := 0; nrows bigint := 0;
  pkc text[]; pkexpr text; newexpr text; fq text; colexpr text; cond text;
  cols jsonb := jsonb_build_array(
    -- [표, 칸, 종류]  종류: exact(값 전체) · prefix(앞부분 'livfolio:'·'resume.'·'svc:livfolio') · arr(text[]) · json(JSON 안 이름) · path(주소)
    jsonb_build_array('datasmith_entitlements','service_key','exact'),
    jsonb_build_array('datasmith_notif_events','service','exact'),
    jsonb_build_array('datasmith_notif_events','event_key','prefix'),
    jsonb_build_array('datasmith_notif_prefs','service','exact'),
    jsonb_build_array('datasmith_notif_prefs','event_key','prefix'),
    jsonb_build_array('datasmith_notifications','svc','exact'),
    jsonb_build_array('datasmith_notifications','dedupe_key','prefix'),
    jsonb_build_array('datasmith_notifications','href','path'),
    jsonb_build_array('datasmith_services','key','exact'),
    jsonb_build_array('ds_dwell_days','service','exact'),
    jsonb_build_array('ds_engage_days','service','exact'),
    jsonb_build_array('ds_engage_goals','service','exact'),
    jsonb_build_array('ds_event_daily','service','exact'),
    jsonb_build_array('ds_traffic_hourly','service','exact'),
    jsonb_build_array('ds_traffic_hourly','path','path'),
    jsonb_build_array('ds_traffic_exit','service','exact'),
    jsonb_build_array('svc_users','service','exact'),
    jsonb_build_array('svc_users','first_app','exact'),
    jsonb_build_array('ds_link_shares','service_key','exact'),
    jsonb_build_array('community_reports','service','exact'),
    jsonb_build_array('ds_chat_conversations','service','exact'),
    jsonb_build_array('ds_error_reports','service','exact'),
    jsonb_build_array('ds_feedback','service','exact'),
    jsonb_build_array('ds_feedback_backup','service','exact'),
    jsonb_build_array('datasmith_admin_grants','before_services','arr'),
    jsonb_build_array('datasmith_admin_grants','after_services','arr'),
    jsonb_build_array('datasmith_orders','services','arr'),
    jsonb_build_array('datasmith_redeem_uses','services','json'),
    jsonb_build_array('datasmith_user_prefs','prefs','json'),
    jsonb_build_array('site_controls','key','prefix'));
  e jsonb; tn text; cn text; kd text; dup bigint; trg record; trgs text[] := '{}'; tbls text[] := '{}';
begin
  if to_regclass('public._ds_svcmig_1077') is not null then raise notice '이미 변환되어 있습니다(기록 표 존재). 아무것도 하지 않습니다.'; return; end if;

  -- 0) 변환 함수(모두 새 이름은 그대로 통과 — 여러 번 실행·옛/새 혼재 안전)
  create or replace function public.ds_svc_norm(t text) returns text language sql immutable set search_path = public as
  $f$ select case t when 'livfolio' then 'asset' when 'moapet' then 'pet' when 'resume' then 'cv' when 'cnc' then 'envelope' else t end $f$;
  create or replace function public.ds_svc_norm_text(t text) returns text language sql immutable set search_path = public as
  $f$ select case when t is null then null else
       regexp_replace(regexp_replace(regexp_replace(regexp_replace(
       regexp_replace(regexp_replace(regexp_replace(regexp_replace(t,
         '^(svc:)?livfolio(?=[:._]|$)', '\1asset'), '^(svc:)?moapet(?=[:._]|$)', '\1pet'), '^(svc:)?resume(?=[:._]|$)', '\1cv'), '^(svc:)?cnc(?=[:._]|$)', '\1envelope'),
         ':livfolio(?=[:._]|$)', ':asset', 'g'), ':moapet(?=[:._]|$)', ':pet', 'g'), ':resume(?=[:._]|$)', ':cv', 'g'), ':cnc(?=[:._]|$)', ':envelope', 'g') end $f$;
  create or replace function public.ds_svc_norm_path(t text) returns text language sql immutable set search_path = public as
  $f$ select case when t is null then null else
       regexp_replace(regexp_replace(regexp_replace(regexp_replace(t,
         '^/(datasmith-)?livfolio(?=[/?#]|$)', '/datasmith-asset'), '^/(datasmith-)?moapet(?=[/?#]|$)', '/datasmith-pet'), '^/(datasmith-)?resume(?=[/?#]|$)', '/datasmith-cv'), '^/datasmith-cnc(?=[/?#]|$)', '/datasmith-envelope') end $f$;
  create or replace function public.ds_svc_norm_arr(a text[]) returns text[] language sql immutable set search_path = public as
  $f$ select case when a is null then null else array(select public.ds_svc_norm(x) from unnest(a) with ordinality u(x, o) order by o) end $f$;
  create or replace function public.ds_svc_norm_json(j jsonb) returns jsonb language sql immutable set search_path = public as
  $f$ select case when j is null then null else
       replace(replace(replace(replace(j::text, '"livfolio"', '"asset"'), '"moapet"', '"pet"'), '"resume"', '"cv"'), '"cnc"', '"envelope"')::jsonb end $f$;

  -- 1) 기록 표
  create table public._ds_svcmig_1077 (id serial primary key, tbl text, col text, kind text, pk_new jsonb, old_val jsonb);
  create table public._ds_svcmig_1077_fn (oid oid primary key, def text not null);
  create table public._ds_svcmig_1077_pol (id serial primary key, tbl text, polname text, qual text, wcheck text);
  create table public._ds_svcmig_1077_con (id serial primary key, tbl text, conname text, def text, validated boolean);
  create table public._ds_svcmig_1077_trg (id serial primary key, tbl text, tgname text);
  alter table public._ds_svcmig_1077 enable row level security;  alter table public._ds_svcmig_1077_fn enable row level security;
  alter table public._ds_svcmig_1077_pol enable row level security; alter table public._ds_svcmig_1077_con enable row level security;
  alter table public._ds_svcmig_1077_trg enable row level security;
  revoke all on public._ds_svcmig_1077, public._ds_svcmig_1077_fn, public._ds_svcmig_1077_pol, public._ds_svcmig_1077_con, public._ds_svcmig_1077_trg from anon, authenticated;

  -- 2) 변환 전 점검: 기본키 충돌, 기본키 없는 표
  for e in select * from jsonb_array_elements(cols) loop
    tn := e->>0; cn := e->>1; kd := e->>2;
    if to_regclass('public.' || tn) is null then continue; end if;
    if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = tn and column_name = cn) then continue; end if;
    select array_agg(a.attname::text order by a.attnum) into pkc from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
     where i.indrelid = ('public.' || tn)::regclass and i.indisprimary;
    colexpr := case kd when 'exact' then format('public.ds_svc_norm(%I)', cn) when 'prefix' then format('public.ds_svc_norm_text(%I)', cn)
                       when 'path' then format('public.ds_svc_norm_path(%I)', cn) when 'arr' then format('public.ds_svc_norm_arr(%I)', cn)
                       else format('public.ds_svc_norm_json(%I)', cn) end;
    if pkc is not null and cn = any (pkc) then
      pkexpr := (select string_agg(case when k = cn then colexpr else format('%I', k) end, ', ') from unnest(pkc) k);
      execute format('select count(*) from (select %s from public.%I group by %s having count(*) > 1) x', pkexpr, tn, pkexpr) into dup;
      if dup > 0 then raise exception '표 %.% 변환 후 기본키가 겹치는 행이 %건 있어 중단합니다(아무것도 바뀌지 않음).', tn, cn, dup; end if;
    end if;
  end loop;

  -- 3) CHECK 허용 목록: 옛 이름이 든 것을 새 이름으로 교체(원본 정의 보관)
  for cc in select conrelid::regclass::text tbl, conname, pg_get_constraintdef(oid) def, convalidated from pg_constraint
            where contype = 'c' and connamespace = 'public'::regnamespace and pg_get_constraintdef(oid) ~ $$'(livfolio|moapet|resume|cnc)'$$ loop
    insert into public._ds_svcmig_1077_con(tbl, conname, def, validated) values (cc.tbl, cc.conname, cc.def, cc.convalidated);
    execute format('alter table %s drop constraint %I', cc.tbl, cc.conname);
    ncons := ncons + 1;
  end loop;

  -- 4) 데이터 변환 (사용자 트리거는 잠시 꺼서 알림·감사가 다시 발생하지 않게 함)
  for e in select * from jsonb_array_elements(cols) loop
    tn := e->>0; if to_regclass('public.' || tn) is not null and not (tn = any (tbls)) then tbls := tbls || tn; end if;
  end loop;
  for trg in select c.relname tbl, t.tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid
              where not t.tgisinternal and t.tgenabled = 'O' and c.relnamespace = 'public'::regnamespace and c.relname = any (tbls) loop
    insert into public._ds_svcmig_1077_trg(tbl, tgname) values (trg.tbl, trg.tgname);
    execute format('alter table public.%I disable trigger %I', trg.tbl, trg.tgname);
  end loop;
  for e in select * from jsonb_array_elements(cols) loop
    tn := e->>0; cn := e->>1; kd := e->>2;
    if to_regclass('public.' || tn) is null then continue; end if;
    if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = tn and column_name = cn) then continue; end if;
    select array_agg(a.attname::text order by a.attnum) into pkc from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any (i.indkey)
     where i.indrelid = ('public.' || tn)::regclass and i.indisprimary;
    colexpr := case kd when 'exact' then format('public.ds_svc_norm(%I)', cn) when 'prefix' then format('public.ds_svc_norm_text(%I)', cn)
                       when 'path' then format('public.ds_svc_norm_path(%I)', cn) when 'arr' then format('public.ds_svc_norm_arr(%I)', cn)
                       else format('public.ds_svc_norm_json(%I)', cn) end;
    if pkc is null then   -- 기본키 없는 표: 변환 후 행 전체를 식별자로 기록(되돌릴 때 행 전체 일치로 찾음)
      execute format('insert into public._ds_svcmig_1077(tbl, col, kind, pk_new, old_val) select %L, %L, %L, to_jsonb(x) || jsonb_build_object(%L, %s), to_jsonb(%I) from public.%I x where %s is distinct from %I',
                     tn, cn, kd, cn, colexpr, cn, tn, colexpr, cn);
    else
      pkexpr := (select string_agg(format('%L, %s', k, case when k = cn then colexpr else format('%I', k) end), ', ') from unnest(pkc) k);
      execute format('insert into public._ds_svcmig_1077(tbl, col, kind, pk_new, old_val) select %L, %L, %L, jsonb_build_object(%s), to_jsonb(%I) from public.%I where %s is distinct from %I',
                     tn, cn, kd, pkexpr, cn, tn, colexpr, cn);
    end if;
    execute format('update public.%I set %I = %s where %s is distinct from %I', tn, cn, colexpr, colexpr, cn);
    get diagnostics cnt = row_count; nrows := nrows + cnt;
  end loop;
  for trg in select * from public._ds_svcmig_1077_trg loop
    execute format('alter table public.%I enable trigger %I', trg.tbl, trg.tgname);
  end loop;

  -- 5) CHECK 새 정의로 다시 추가
  for cc in select * from public._ds_svcmig_1077_con loop
    d := cc.def;
    d := replace(replace(replace(replace(d, '''livfolio''', '''asset'''), '''moapet''', '''pet'''), '''resume''', '''cv'''), '''cnc''', '''envelope''');
    execute format('alter table %s add constraint %I %s%s', cc.tbl, cc.conname, d, case when cc.validated then '' else ' not valid' end);
  end loop;

  -- 6) 정책(RLS) 안의 옛 이름 치환
  for r in select p.polname, p.polrelid::regclass::text tbl, pg_get_expr(p.polqual, p.polrelid) q, pg_get_expr(p.polwithcheck, p.polrelid) w
             from pg_policy p where pg_get_expr(p.polqual, p.polrelid) ~ $$'(livfolio|moapet|resume|cnc)'$$ or pg_get_expr(p.polwithcheck, p.polrelid) ~ $$'(livfolio|moapet|resume|cnc)'$$ loop
    insert into public._ds_svcmig_1077_pol(tbl, polname, qual, wcheck) values (r.tbl, r.polname, r.q, r.w);
    execute format('alter policy %I on %s %s %s', r.polname, r.tbl,
      case when r.q is null then '' else 'using (' || replace(replace(replace(replace(r.q, '''livfolio''', '''asset'''), '''moapet''', '''pet'''), '''resume''', '''cv'''), '''cnc''', '''envelope''') || ')' end,
      case when r.w is null then '' else 'with check (' || replace(replace(replace(replace(r.w, '''livfolio''', '''asset'''), '''moapet''', '''pet'''), '''resume''', '''cv'''), '''cnc''', '''envelope''') || ')' end);
    np := np + 1;
  end loop;

  -- 7) 함수 본문: 옛 이름 → 새 이름, 서비스 인자는 입구에서 변환
  --    (가입 메타데이터를 읽는 함수 4개는 옛·새 값을 모두 받도록 별도 처리, export_all_my_data·import_all_my_data 의 옛 파일 형식 키는 1078 에서 처리)
  for r in select p.oid, p.proname, n.nspname, p.prolang, pg_get_functiondef(p.oid) def, pg_get_function_identity_arguments(p.oid) args
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('public','datasmith_asset','datasmith_pet','datasmith_cv','livfolio','moapet','resume_archive') and p.prokind = 'f'
              and p.proname not like 'ds\_svc\_norm%'
              and (p.prosrc ~ $$'(livfolio|moapet|resume|cnc)[:.']$$ or p.prosrc ~ $$'(livfolio|moapet|resume|cnc)'$$ or p.prosrc ~ $$'(livfolio|moapet|resume|cnc)[:.]$$ or p.prosrc ~ $$'(seed|clear)_(livfolio|moapet|resume|cnc)'$$ or p.prosrc ~ $$'svc:(livfolio|moapet|resume|cnc)'$$ or p.proname in ('export_all_my_data','import_all_my_data')
                   or pg_get_function_identity_arguments(p.oid) ~ '(p_service|p_svc|p_services)\M') loop
    d := r.def;
    if (r.nspname in ('datasmith_asset','livfolio') and r.proname = 'handle_new_user') then
      d := replace(d, '''livfolio'')', '''livfolio'', ''asset'')');
    elsif (r.nspname in ('datasmith_pet','moapet') and r.proname = 'handle_new_user') then
      d := replace(d, '<> ''moapet''', 'not in (''moapet'', ''pet'')');
    elsif r.nspname = 'public' and r.proname in ('export_all_my_data','import_all_my_data') then
      -- 통합 백업 파일 형식: 표지 livera-integrated → datasmith-integrated, 구역 이름 livfolio/moapet/resume_archive → asset/pet/cv
      d := replace(replace(replace(replace(d, '''livera-integrated''', '''datasmith-integrated'''), '''livfolio''', '''asset'''), '''moapet''', '''pet'''), '''resume_archive''', '''cv''');
      d := replace(replace(d, '->''livfolio''', '->''asset'''), '->''moapet''', '->''pet''');
    elsif (r.nspname in ('datasmith_cv','resume_archive') and r.proname = 'ensure_profile') then
      d := replace(d, '= ''moapet''', 'in (''moapet'', ''pet'')');
    else
      d := regexp_replace(d, '''(livfolio|moapet|resume|cnc)''', '''@@\1''', 'g');
      d := replace(replace(replace(replace(d, '''@@livfolio''', '''asset'''), '''@@moapet''', '''pet'''), '''@@resume''', '''cv'''), '''@@cnc''', '''envelope''');
      d := regexp_replace(d, '''(livfolio|moapet|resume|cnc)([:.])', '''@@\1\2', 'g');
      d := replace(replace(replace(replace(d, '''@@livfolio', '''asset'), '''@@moapet', '''pet'), '''@@resume', '''cv'), '''@@cnc', '''envelope');
      d := regexp_replace(d, '''svc:(livfolio|moapet|resume|cnc)''', '''svc:@@\1''', 'g');
      d := replace(replace(replace(replace(d, '''svc:@@livfolio''', '''svc:asset'''), '''svc:@@moapet''', '''svc:pet'''), '''svc:@@resume''', '''svc:cv'''), '''svc:@@cnc''', '''svc:envelope''');
      d := regexp_replace(d, '''(seed|clear)_livfolio''', '''\1_asset''', 'g');
      d := regexp_replace(d, '''(seed|clear)_moapet''', '''\1_pet''', 'g');
      d := regexp_replace(d, '''(seed|clear)_resume''', '''\1_cv''', 'g');
      d := regexp_replace(d, '''(seed|clear)_cnc''', '''\1_envelope''', 'g');
      d := replace(d, '/datasmith-cnc/', '/datasmith-envelope/');
      if r.proname = 'svc_register_user' then
        d := regexp_replace(d, '(\mBEGIN\M)', E'\\1\n  _app := public.ds_svc_norm(_app);', 'i');
      end if;
    end if;
    -- 서비스 인자 입구 변환(옛 화면이 옛 이름을 보내도 새 이름으로 처리)
    if r.proname not like '\_ds\_sample%' and r.proname not like 'ds\_sample%' then
      if r.args ~ '\mp_service text' and (select lanname from pg_language where oid = r.prolang) = 'plpgsql' then
        d := regexp_replace(d, '(\mBEGIN\M)', E'\\1\n  p_service := public.ds_svc_norm(p_service);', 'i');
      end if;
      if r.proname = 'site_control_set' and (select lanname from pg_language where oid = r.prolang) = 'plpgsql' then
        d := regexp_replace(d, '(\mBEGIN\M)', E'\\1\n  p_key := public.ds_svc_norm_text(p_key);', 'i');
      end if;
      if r.args ~ '\mp_svc text' and (select lanname from pg_language where oid = r.prolang) = 'plpgsql' then
        d := regexp_replace(d, '(\mBEGIN\M)', E'\\1\n  p_svc := public.ds_svc_norm(p_svc);', 'i');
      end if;
      if r.args ~ '\mp_services text\[\]' and (select lanname from pg_language where oid = r.prolang) = 'plpgsql' then
        d := regexp_replace(d, '(\mBEGIN\M)', E'\\1\n  p_services := public.ds_svc_norm_arr(p_services);', 'i');
      end if;
      if (select lanname from pg_language where oid = r.prolang) = 'sql' and r.args ~ '\mp_service text' then
        d := regexp_replace(d, '\mp_service\M(?! text)', 'public.ds_svc_norm(p_service)', 'g');
        d := replace(d, 'p_service public.ds_svc_norm(p_service) ', 'p_service text ');
      end if;
    end if;
    if d is distinct from r.def then
      insert into public._ds_svcmig_1077_fn(oid, def) values (r.oid, r.def);
      execute d; nf := nf + 1;
    end if;
  end loop;

  -- 8) 옛 화면 대비: 옛 이름으로 저장해도 새 이름으로 자동 변환되는 트리거
  create or replace function public.ds_svc_norm_trg() returns trigger language plpgsql set search_path = public as $f$
  declare a text; cn text; kd text; j jsonb := to_jsonb(new); v jsonb;
  begin
    foreach a in array tg_argv loop
      cn := split_part(a, ':', 1); kd := split_part(a, ':', 2); v := j -> cn;
      if v is null or v = 'null'::jsonb then continue; end if;
      j := j || jsonb_build_object(cn, case kd
        when 'exact'  then to_jsonb(public.ds_svc_norm(v #>> '{}'))
        when 'prefix' then to_jsonb(public.ds_svc_norm_text(v #>> '{}'))
        when 'path'   then to_jsonb(public.ds_svc_norm_path(v #>> '{}'))
        when 'arr'    then to_jsonb(public.ds_svc_norm_arr(array(select jsonb_array_elements_text(v))))
        else public.ds_svc_norm_json(v) end);
    end loop;
    new := jsonb_populate_record(new, j); return new;
  end $f$;
  for tr in select tn2 tbl, string_agg(cn2 || ':' || kd2, ',') args
             from (select e2->>0 tn2, e2->>1 cn2, e2->>2 kd2 from jsonb_array_elements(cols) e2) s
            where to_regclass('public.' || tn2) is not null
              and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = tn2 and column_name = cn2)
            group by tn2 loop
    execute format('drop trigger if exists aa_ds_svc_norm on public.%I', tr.tbl);
    execute format('create trigger aa_ds_svc_norm before insert or update on public.%I for each row execute function public.ds_svc_norm_trg(%s)', tr.tbl,
      (select string_agg(quote_literal(x), ',') from unnest(string_to_array(tr.args, ',')) x));
  end loop;

  perform pg_notify('pgrst', 'reload schema');
  raise notice '완료: 값 %칸 변환, 허용 목록 %개·정책 %개·함수 %개 갱신', nrows, ncons, np, nf;
end
$m$;
commit;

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
