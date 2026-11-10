-- ============================================================
-- VERIFY-staging-full.sql — 서비스 전체 동작 검증 (가짜 계정·가짜 데이터, 끝나면 100% 되돌림)
--
-- ■ 기존 데이터는 절대 바뀌지 않습니다 (이유)
--   1) 전체가 하나의 DO 블록(= 한 트랜잭션)입니다. 마지막에 일부러 「오류」를 내서 시작 전 상태로 완전히 되돌립니다.
--      → 화면에 빨간 「ERROR: 검증 완료 …」가 보이는 것이 정상입니다. 그 안에 상세 로그가 전부 들어 있습니다.
--   2) 가짜 계정 2개(verify-a / verify-b @datasmith-verify.invalid)를 이 안에서 만들고, 그 계정으로만 등록·수정·삭제를 시험합니다.
--   3) 시험 전후로 「다른 사람 행」의 지문(건수+해시)을 비교해, 시험이 남의 데이터를 건드렸는지도 검사합니다.
--   4) 임시 함수·표는 이 접속에만 있는 임시 객체(pg_temp)라 서비스 데이터와 무관합니다.
--
-- ■ 실행: 스테이징 Supabase ▸ SQL Editor ▸ 이 파일 전체 붙여넣기 ▸ Run
--   결과(빨간 ERROR 메시지 전체)를 그대로 복사해서 보내 주세요. 한 줄이라도 FAIL/WARN 이 있으면 제가 고칩니다.
--   (운영(실서비스) DB 에서도 되돌림 구조는 같지만, 우선 스테이징에서만 실행하세요.)
--
-- ■ 시험 내용
--   A 준비·구조  : 스키마 이름(옛/새), RLS 꺼진 표, 함수 본문에 남은 옛 이름, 익명 접근 권한
--   B 가입       : 가짜 계정 생성(가입 시 자동 동작: 무료 체험·알림 트리거 포함)
--   C 가짜 데이터: 앱의 「샘플 넣기」(ds_sample_seed) 로 6개 서비스 등록 → 두 번째 호출로 중복 없음 확인
--   D 표별 등록·조회·수정·삭제 : 소유자 열이 있는 모든 표에 대해, 본인 CRUD / 타인 접근 차단 / 익명 차단 / 소유자 위조 차단
--   E 서비스 흐름: Asset 동기화(생성·수정·충돌·삭제), 커뮤니티 글·댓글·좋아요·신고·삭제, 계정 연결, 산책 친구, 함께 운동, Business 초대
--   F 함수 일괄  : 일반 계정이 부를 수 있는 모든 함수를 임의 값으로 실행(구조 오류=표/열/함수 없음 탐지, 관리자 함수 차단 확인)
--   G 백업       : 통합 백업(ds_export_complete·export_all_my_data) 생성
--   H 삭제       : 「샘플 지우기」, 이어서 계정 삭제 후 남은 행(고아) 점검
--   I 남의 데이터 지문 비교
-- ============================================================

drop table if exists pg_temp._vr;
create temp table _vr(sn serial, step text, item text, status text, detail text);

create or replace function pg_temp.vr_add(p_step text, p_item text, p_status text, p_detail text default null)
returns void language plpgsql as $f$
begin
  execute 'reset role';
  insert into _vr(step, item, status, detail) values (p_step, p_item, p_status, left(p_detail, 600));
end $f$;

create or replace function pg_temp.vr_as(p_uid uuid) returns void language plpgsql as $f$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aud', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_uid::text, true);
  perform set_config('request.jwt.claim.role', 'authenticated', true);
  execute 'set local role authenticated';
end $f$;

create or replace function pg_temp.vr_schemas() returns text[] language sql as $f$
  select array['public'] || coalesce(array(
    select s from unnest(array['livfolio','moapet','resume_archive','datasmith_asset','datasmith_pet','datasmith_cv']) s
     where to_regnamespace(s) is not null), '{}');
$f$;

-- 소유자 열(user_id / owner_id, uuid)이 있는 일반 표 목록
create or replace function pg_temp.vr_tabs() returns table(sch text, tbl text, own text) language sql as $f$
  select distinct on (n.nspname, c.relname) n.nspname::text, c.relname::text, a.attname::text
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname in ('user_id', 'owner_id') and not a.attisdropped and a.atttypid = 'uuid'::regtype
   where c.relkind = 'r' and not c.relispartition
     and n.nspname = any (pg_temp.vr_schemas())
   order by n.nspname, c.relname, (a.attname = 'user_id') desc;
$f$;

-- 구조 오류(표·열·함수·스키마 없음) 여부
create or replace function pg_temp.vr_struct(p_state text) returns boolean language sql immutable as $f$
  select p_state in ('42P01', '42703', '42883', '3F000', '42704', '42P02', '42P10', '0A000', 'XX000', '42601');
$f$;

-- 오류 내용을 분류해서 기록 (구조 오류 = FAIL, 그 외 입력 제약·권한 = 정상 거절)
create or replace function pg_temp.vr_err(p_step text, p_item text, p_state text, p_msg text) returns void language plpgsql as $f$
begin
  if pg_temp.vr_struct(p_state) then
    perform pg_temp.vr_add(p_step, p_item, 'FAIL', '구조 오류 ' || p_state || ': ' || p_msg);
  else
    perform pg_temp.vr_add(p_step, p_item, 'INFO', '정상 거절/제약 ' || p_state || ': ' || p_msg);
  end if;
end $f$;

-- 사용자 역할로 SQL 한 문장 실행 → 첫 값(text) 반환. 오류는 FAIL 로 기록하고 null 반환
create or replace function pg_temp.vr_try(p_step text, p_item text, p_uid uuid, p_sql text, p_tol text default null) returns text language plpgsql as $f$
declare r text;
begin
  begin
    if p_uid is not null then perform pg_temp.vr_as(p_uid); end if;
    execute 'select (' || p_sql || ')::text' into r;
    perform pg_temp.vr_add(p_step, p_item, 'OK', left(coalesce(r, '(null)'), 160));
    return r;
  exception when others then
    if p_tol is not null and sqlerrm ~ p_tol then
      perform pg_temp.vr_add(p_step, p_item, 'INFO', '시험 계정 조건 부족(서비스 문제 아님): ' || sqlstate || ': ' || sqlerrm);
    else
      perform pg_temp.vr_add(p_step, p_item, 'FAIL', sqlstate || ': ' || sqlerrm);
    end if;
    return null;
  end;
end $f$;

-- 다른 사람 행 지문: 표별 (건수, 해시합) — 제외할 소유자 목록 제외
create or replace function pg_temp.vr_fp(p_excl uuid[]) returns jsonb language plpgsql as $f$
declare t record; c bigint; h numeric; o jsonb := '{}'::jsonb;
begin
  for t in select * from pg_temp.vr_tabs() loop
    begin
      execute format('select count(*), coalesce(sum(hashtext(x::text)::numeric),0) from %I.%I x where x.%I is null or x.%I <> all($1)', t.sch, t.tbl, t.own, t.own)
        into c, h using p_excl;
      o := o || jsonb_build_object(t.sch || '.' || t.tbl, jsonb_build_array(c, h));
    exception when others then null;
    end;
  end loop;
  return o;
end $f$;

-- 소유 행 수 합계(표별)
create or replace function pg_temp.vr_owned(p_uid uuid) returns jsonb language plpgsql as $f$
declare t record; c bigint; o jsonb := '{}'::jsonb;
begin
  for t in select * from pg_temp.vr_tabs() loop
    begin
      execute format('select count(*) from %I.%I where %I = $1', t.sch, t.tbl, t.own) into c using p_uid;
      if c > 0 then o := o || jsonb_build_object(t.sch || '.' || t.tbl, c); end if;
    exception when others then null;
    end;
  end loop;
  return o;
end $f$;

-- 표 1개: 본인 등록→조회→수정→삭제, 타인 접근 차단, 익명 차단, 소유자 위조 차단
create or replace function pg_temp.vr_probe(p_sch text, p_tbl text, p_own text, u1 uuid, u2 uuid) returns void language plpgsql as $f$
declare
  nm text := p_sch || '.' || p_tbl;
  cols text := ''; v1 text := ''; v2 text := ''; col record; val text;
  ct text; ct2 text; n int; st text; msg text; updcol text; unsupported text;
  open_tbl boolean := p_tbl ~ '(info_request|signup_request|feedback|report|invite)';
  shared boolean := p_tbl ~ '(community|feed|public|notice|share|member|link|household|party|friend|walk|advice|profile|like|comment|thread|cheer|rank)';
begin
  for col in
    select a.attname, a.atttypid::regtype::text as typ, t.typcategory, t.typtype, a.atttypid,
           (a.attnotnull and not a.atthasdef and a.attidentity = '' and a.attgenerated = '') as req
      from pg_attribute a join pg_type t on t.oid = a.atttypid
     where a.attrelid = format('%I.%I', p_sch, p_tbl)::regclass and a.attnum > 0 and not a.attisdropped
     order by a.attnum
  loop
    if updcol is null and col.attname <> p_own and col.typ in ('text', 'character varying') and col.attname !~ '(^id$|_id$)' then updcol := col.attname; end if;
    if col.attname = p_own then
      cols := cols || format('%I,', col.attname); v1 := v1 || quote_literal(u1) || ','; v2 := v2 || quote_literal(u2) || ',';
      continue;
    end if;
    continue when not col.req;
    val := case
      when col.typ = 'uuid' then 'gen_random_uuid()'
      when col.typ in ('text', 'character varying', 'character', 'citext') then quote_literal('vtest')
      when col.typ in ('integer', 'bigint', 'smallint', 'numeric', 'real', 'double precision') then '0'
      when col.typ = 'boolean' then 'false'
      when col.typ = 'date' then 'current_date'
      when col.typ like 'timestamp%' then 'now()'
      when col.typ in ('jsonb', 'json') then quote_literal('{}') || '::' || col.typ
      when col.typcategory = 'A' then quote_literal('{}') || '::' || col.typ
      when col.typtype = 'e' then (select quote_literal(enumlabel) from pg_enum where enumtypid = col.atttypid order by enumsortorder limit 1)
      else null end;
    if val is null then unsupported := coalesce(unsupported, '') || col.attname || '(' || col.typ || ') '; continue; end if;
    cols := cols || format('%I,', col.attname); v1 := v1 || val || ','; v2 := v2 || val || ',';
  end loop;
  if unsupported is not null then
    perform pg_temp.vr_add('D', nm, 'INFO', '자동 등록 건너뜀(필수 열 값을 만들 수 없음): ' || unsupported); return;
  end if;
  cols := rtrim(cols, ','); v1 := rtrim(v1, ','); v2 := rtrim(v2, ',');

  -- 1) 본인 등록
  begin
    perform pg_temp.vr_as(u1);
    execute format('insert into %I.%I (%s) values (%s) returning ctid::text', p_sch, p_tbl, cols, v1) into ct;
  exception when others then
    get stacked diagnostics msg = message_text; st := sqlstate;
    if st = '42501' then
      perform pg_temp.vr_add('D', nm, 'INFO', '직접 등록 불가(정책/권한) — 함수(RPC)로만 쓰는 표이면 정상: ' || msg);
    else
      perform pg_temp.vr_err('D', nm, st, '등록 시도: ' || msg);
    end if;
    return;
  end;
  perform pg_temp.vr_add('D', nm || ' · 등록', 'OK', 'u1 이 본인 행 등록');

  -- 2) 본인 조회
  begin
    perform pg_temp.vr_as(u1);
    execute format('select count(*) from %I.%I where ctid = $1::tid', p_sch, p_tbl) into n using ct;
    perform pg_temp.vr_add('D', nm || ' · 본인 조회', case when n = 1 then 'OK' else 'WARN' end, 'u1 이 본 건수=' || n);
  exception when others then perform pg_temp.vr_err('D', nm || ' · 본인 조회', sqlstate, sqlerrm); end;

  -- 3) 본인 수정
  begin
    perform pg_temp.vr_as(u1);
    if updcol is not null then
      execute format('update %I.%I set %I = %I where ctid = $1::tid returning ctid::text', p_sch, p_tbl, updcol, updcol) into ct2 using ct;
    else
      execute format('update %I.%I set %I = %I where ctid = $1::tid returning ctid::text', p_sch, p_tbl, p_own, p_own) into ct2 using ct;
    end if;
    if ct2 is null then
      perform pg_temp.vr_add('D', nm || ' · 본인 수정', 'INFO', '수정 대상이 0건(수정 정책 없음/삭제 전용 표이면 정상)');
    else ct := ct2; perform pg_temp.vr_add('D', nm || ' · 본인 수정', 'OK', '열=' || coalesce(updcol, p_own)); end if;
  exception when others then
    if sqlstate = '42501' then perform pg_temp.vr_add('D', nm || ' · 본인 수정', 'INFO', '수정 권한 없음(설계)');
    else perform pg_temp.vr_err('D', nm || ' · 본인 수정', sqlstate, sqlerrm); end if;
  end;

  -- 4) 타인(u2) 접근 차단
  begin
    perform pg_temp.vr_as(u2);
    execute format('select count(*) from %I.%I where ctid = $1::tid', p_sch, p_tbl) into n using ct;
    if n > 0 and not shared then perform pg_temp.vr_add('D', nm || ' · 타인 조회 차단', 'FAIL', '다른 계정(u2)이 u1 의 행을 볼 수 있음');
    elsif n > 0 then perform pg_temp.vr_add('D', nm || ' · 타인 조회 차단', 'INFO', '공유/공개 성격의 표 — 다른 계정이 볼 수 있음(설계 확인)');
    else perform pg_temp.vr_add('D', nm || ' · 타인 조회 차단', 'OK', '0건'); end if;
  exception when others then perform pg_temp.vr_add('D', nm || ' · 타인 조회 차단', case when sqlstate = '42501' then 'OK' else 'WARN' end, sqlstate || ': ' || sqlerrm); end;
  begin
    perform pg_temp.vr_as(u2);
    execute format('update %I.%I set %I = %I where ctid = $1::tid', p_sch, p_tbl, coalesce(updcol, p_own), coalesce(updcol, p_own)) using ct;
    get diagnostics n = row_count;
    perform pg_temp.vr_add('D', nm || ' · 타인 수정 차단', case when n = 0 then 'OK' else 'FAIL' end, 'u2 가 바꾼 행=' || n);
  exception when others then perform pg_temp.vr_add('D', nm || ' · 타인 수정 차단', case when sqlstate = '42501' then 'OK' else 'WARN' end, sqlstate || ': ' || sqlerrm); end;
  begin
    perform pg_temp.vr_as(u2);
    execute format('delete from %I.%I where ctid = $1::tid', p_sch, p_tbl) using ct;
    get diagnostics n = row_count;
    perform pg_temp.vr_add('D', nm || ' · 타인 삭제 차단', case when n = 0 then 'OK' else 'FAIL' end, 'u2 가 지운 행=' || n);
  exception when others then perform pg_temp.vr_add('D', nm || ' · 타인 삭제 차단', case when sqlstate = '42501' then 'OK' else 'WARN' end, sqlstate || ': ' || sqlerrm); end;

  -- 5) 익명(로그인 안 함) 차단
  begin
    execute 'reset role'; execute 'set local role anon';
    execute format('select count(*) from %I.%I where ctid = $1::tid', p_sch, p_tbl) into n using ct;
    perform pg_temp.vr_add('D', nm || ' · 익명 차단', case when n = 0 then 'OK' else 'FAIL' end, '익명이 본 건수=' || n);
  exception when others then perform pg_temp.vr_add('D', nm || ' · 익명 차단', case when sqlstate = '42501' then 'OK' else 'WARN' end, sqlstate || ': ' || sqlerrm); end;

  -- 6) 소유자 위조 차단 (u1 이 소유자를 u2 로 해서 등록)
  begin
    perform pg_temp.vr_as(u1);
    execute format('insert into %I.%I (%s) values (%s)', p_sch, p_tbl, cols, v2);
    perform pg_temp.vr_add('D', nm || ' · 소유자 위조 차단', case when open_tbl then 'INFO' else 'FAIL' end, case when open_tbl then '방문자가 소유자 앞으로 요청을 남기는 설계의 표(정상)' else 'u1 이 u2 소유 행을 등록할 수 있음' end);
  exception when others then
    perform pg_temp.vr_add('D', nm || ' · 소유자 위조 차단', case when sqlstate in ('42501', '23514', 'P0001') then 'OK' else 'INFO' end, sqlstate || ': ' || sqlerrm);
  end;

  -- 7) 본인 삭제
  begin
    perform pg_temp.vr_as(u1);
    execute format('delete from %I.%I where ctid = $1::tid', p_sch, p_tbl) using ct;
    get diagnostics n = row_count;
    perform pg_temp.vr_add('D', nm || ' · 본인 삭제', case when n = 1 then 'OK' else 'INFO' end, '지운 행=' || n);
  exception when others then
    if sqlstate = '42501' then perform pg_temp.vr_add('D', nm || ' · 본인 삭제', 'INFO', '삭제 권한 없음(설계: 기록 보존 표)');
    else perform pg_temp.vr_err('D', nm || ' · 본인 삭제', sqlstate, sqlerrm); end if;
  end;
end $f$;

-- 함수 일괄 실행
create or replace function pg_temp.vr_sweep(u1 uuid, u2 uuid) returns void language plpgsql as $f$
declare
  f record; args text; i int; ty text; a text; r text; ok int := 0; rej int := 0; skipped int := 0; admin_ok int := 0;
  nm text; st text; msg text; isadm boolean;
begin
  for f in
    select p.oid, n.nspname as sch, p.proname, p.pronargs, p.proargtypes::oid[] as tys, p.proargnames
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = any (pg_temp.vr_schemas()) and p.prokind = 'f' and p.prorettype <> 'trigger'::regtype
       and has_function_privilege('authenticated', p.oid, 'execute')
       and p.proname !~ '^(_|vr_|ds_sample_)'
       and p.proname !~ '(delete|drop|purge|truncate|hard_|withdraw|record_my_deletion|restore|import|reset|wipe|clear_reentry|revoke)'
       and p.pronargs <= 7
     order by n.nspname, p.proname, p.oid
  loop
    args := ''; skipped := skipped;
    for i in 1..f.pronargs loop
      ty := format_type(f.tys[i], null);
      a := case
        when ty = 'uuid' then quote_literal(u1) || '::uuid'
        when ty in ('text', 'character varying') then quote_literal('verify')
        when ty in ('integer', 'bigint', 'smallint', 'numeric') then '1'
        when ty = 'boolean' then 'false'
        when ty in ('jsonb', 'json') then quote_literal('{}') || '::' || ty
        when ty = 'date' then 'current_date'
        when ty like 'timestamp%' then 'now()'
        when ty in ('text[]', 'uuid[]', 'integer[]', 'bigint[]') then quote_literal('{}') || '::' || ty
        else null end;
      if a is null then args := null; exit; end if;
      args := args || case when i > 1 then ',' else '' end || a;
    end loop;
    nm := f.sch || '.' || f.proname || '(' || pg_get_function_identity_arguments(f.oid) || ')';
    if args is null then skipped := skipped + 1; continue; end if;
    isadm := f.proname ~ '^(admin_|.*_admin_)';
    begin
      perform pg_temp.vr_as(u1);
      perform set_config('statement_timeout', '8s', true);
      execute format('select (%I.%I(%s))::text', f.sch, f.proname, args) into r;
      execute 'reset role';
      if isadm and coalesce(r, '') not in ('', '[]', '{}', 'null', 'false', '0', '(0)') then
        perform pg_temp.vr_add('F', nm, 'FAIL', '일반 계정이 관리자 함수로 값을 받음(권한 확인 필요): ' || left(r, 120));
        admin_ok := admin_ok + 1;
      elsif isadm then
        rej := rej + 1; perform pg_temp.vr_add('F', nm, 'OK', '관리자 함수 — 일반 계정에는 빈 결과');
      else ok := ok + 1; perform pg_temp.vr_add('F', nm, 'OK', '실행됨'); end if;
    exception when others then
      get stacked diagnostics msg = message_text; st := sqlstate;
      if isadm and not pg_temp.vr_struct(st) then rej := rej + 1; perform pg_temp.vr_add('F', nm, 'OK', '관리자 함수 — 일반 계정 차단됨(' || st || ')');
      elsif st = '57014' then perform pg_temp.vr_add('F', nm, 'WARN', '8초 초과(느린 함수?)');
      else perform pg_temp.vr_err('F', nm, st, msg); end if;
    end;
  end loop;
  perform pg_temp.vr_add('F', '함수 일괄 요약', 'INFO', '정상 실행 ' || ok || ' · 관리자 차단 ' || rej || ' · 인자 종류 미지원으로 건너뜀 ' || skipped);
end $f$;

do $verify$
declare
  u1 uuid := 'aaaaaaaa-0000-4000-8000-0000000000a1';
  u2 uuid := 'aaaaaaaa-0000-4000-8000-0000000000a2';
  e1 text := 'verify-a@datasmith-verify.invalid';
  e2 text := 'verify-b@datasmith-verify.invalid';
  new_names boolean := to_regnamespace('datasmith_asset') is not null;
  fp0 jsonb; fp1 jsonb; k text; t record; r text; j jsonb; n int; n2 int; before_owned jsonb; after_seed jsonb; after_clear jsonb;
  report text; nfail int; nwarn int; nok int; ninfo int; ts timestamptz := clock_timestamp();
  th text; cm text; lk text; pid text; code text; sv text; sp0 text;
begin
  -- ===== A. 준비·구조 =====
  perform pg_temp.vr_add('A', '스키마 이름 상태', 'INFO', case when new_names then '새 이름(datasmith_asset/pet/cv)' else '옛 이름(livfolio/moapet/resume_archive)' end || ' · 검사 대상 스키마=' || array_to_string(pg_temp.vr_schemas(), ','));
  if exists (select 1 from auth.users where lower(email) in (e1, e2)) then
    perform pg_temp.vr_add('A', '가짜 계정 이메일 충돌', 'FAIL', '같은 이름의 계정이 이미 있음 — 실행 중단'); raise exception 'verify-account-exists';
  end if;
  for t in select * from pg_temp.vr_tabs() loop
    if not (select relrowsecurity from pg_class where oid = format('%I.%I', t.sch, t.tbl)::regclass) then
      perform pg_temp.vr_add('A', t.sch || '.' || t.tbl || ' · RLS', 'FAIL', '소유자 열이 있는 표인데 행 단위 보안(RLS)이 꺼져 있음');
    end if;
    if has_table_privilege('anon', format('%I.%I', t.sch, t.tbl), 'select') then n2 := coalesce(n2, 0) + 1; end if;
  end loop;
  perform pg_temp.vr_add('A', '익명(anon)에게 select 권한이 있는 표 수', 'INFO', coalesce(n2, 0) || '개 — Supabase 기본값이며 RLS 가 막습니다. 실제 차단은 D 단계(익명 차단)에서 표마다 확인');
  n2 := null;
  select count(*) into n from pg_temp.vr_tabs();
  perform pg_temp.vr_add('A', '소유자 열이 있는 표 수', 'INFO', n::text);
  if new_names then
    for t in select n.nspname s, p.proname f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = any (pg_temp.vr_schemas()) and p.prosrc ~* '\m(livfolio|moapet|resume_archive)\M\s*\.\s*[a-z_"]' loop
      perform pg_temp.vr_add('A', t.s || '.' || t.f || ' · 옛 이름 잔존', case when t.f = '_ds_sample_src' then 'INFO' else 'FAIL' end,
        case when t.f = '_ds_sample_src' then '샘플 원본 문장(실행 시 새 이름으로 자동 치환되는 설계 — C 단계 결과로 확인)' else '함수 본문에 옛 스키마 이름이 남아 있음(이름 변경 뒤 다시 실행된 SQL 일 수 있음 → 해당 파일의 이름 변경판 필요)' end);
    end loop;
  else
    for t in select n.nspname s, p.proname f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = any (pg_temp.vr_schemas()) and p.prosrc ~* '\mdatasmith_(asset|pet|cv)\M\s*\.\s*[a-z_"]' loop
      perform pg_temp.vr_add('A', t.s || '.' || t.f || ' · 새 이름 선참조', 'FAIL', '옛 이름 상태인데 함수 본문이 새 스키마 이름을 참조');
    end loop;
  end if;
  perform pg_temp.vr_add('A', '구조 검사 끝', 'OK', '');

  fp0 := pg_temp.vr_fp(array[u1, u2]);
  perform pg_temp.vr_add('I', '시작 전 지문 기록', 'INFO', '표 ' || (select count(*) from jsonb_object_keys(fp0)) || '개');

  -- ===== B. 가입(가짜 계정 2개) =====
  begin
    insert into auth.users (id, aud, role, email, raw_user_meta_data, created_at, updated_at, email_confirmed_at)
    values (u1, 'authenticated', 'authenticated', e1, '{"display_name":"검증A","app":"datasmith"}'::jsonb, now(), now(), now()),
           (u2, 'authenticated', 'authenticated', e2, '{"display_name":"검증B","app":"datasmith"}'::jsonb, now(), now(), now());
    perform pg_temp.vr_add('B', '가짜 계정 2개 가입(트리거 포함)', 'OK', '');
  exception when others then
    perform pg_temp.vr_add('B', '가짜 계정 가입', 'FAIL', sqlstate || ': ' || sqlerrm);
    raise exception 'verify-signup-failed: %', sqlerrm;
  end;
  if to_regclass('public.livera_memberships') is not null or to_regclass('public.datasmith_memberships') is not null then
    begin
      execute format('select count(*) from public.%I where user_id = $1', case when to_regclass('public.datasmith_memberships') is not null then 'datasmith_memberships' else 'livera_memberships' end) into n using u1;
      perform pg_temp.vr_add('B', '가입 시 자동 멤버십 행', case when n > 0 then 'OK' else 'WARN' end, 'u1 멤버십 행=' || n);
    exception when others then perform pg_temp.vr_add('B', '가입 시 자동 멤버십 행', 'WARN', sqlerrm); end;
  end if;

  before_owned := pg_temp.vr_owned(u1);

  -- ===== C. 가짜 데이터 등록 (앱의 「샘플 넣기」) =====
  if to_regprocedure('public.ds_sample_seed()') is null then
    perform pg_temp.vr_add('C', 'ds_sample_seed', 'FAIL', '함수 없음 — SQL 1052 미적용');
  else
    r := pg_temp.vr_try('C', '샘플 넣기 1회차(6개 서비스)', u1, 'public.ds_sample_seed()');
    begin
      j := r::jsonb;
      perform pg_temp.vr_add('C', '샘플 넣기 결과', case when coalesce((j->>'ok')::boolean, false) and coalesce(j->'errors', '[]'::jsonb) in ('[]'::jsonb, '{}'::jsonb, 'null'::jsonb) then 'OK' else 'FAIL' end,
        '합계=' || coalesce(j->>'total', '?') || ' · 서비스별=' || coalesce((select string_agg(k2 || ':' || coalesce(v2->>'count', '?'), ', ') from jsonb_each(j->'services') e(k2, v2)), '?') || ' · 오류=' || coalesce(j->>'errors', '[]') || ' · 건너뜀=' || coalesce(j->>'skipped', '[]'));
    exception when others then perform pg_temp.vr_add('C', '샘플 넣기 결과 해석', 'WARN', sqlerrm); end;
    after_seed := pg_temp.vr_owned(u1);
    select coalesce(sum(value::bigint), 0) into n from jsonb_each_text(after_seed);
    perform pg_temp.vr_add('C', '샘플 넣은 뒤 u1 소유 행 합계', case when n > 0 then 'OK' else 'FAIL' end, n || '행 · 표 ' || (select count(*) from jsonb_object_keys(after_seed)) || '개');
    r := pg_temp.vr_try('C', '샘플 넣기 2회차(중복 없어야 함)', u1, 'public.ds_sample_seed()');
    select coalesce(sum(value::bigint), 0) into n2 from jsonb_each_text(pg_temp.vr_owned(u1));
    perform pg_temp.vr_add('C', '2회차 후 행 합계 동일(중복 방지)', case when n2 = n then 'OK' else 'FAIL' end, '1회차 ' || n || ' → 2회차 ' || n2);
    for t in select key, value::bigint v from jsonb_each_text(after_seed) order by 1 loop
      perform pg_temp.vr_add('C', '샘플 행 수 · ' || t.key, 'INFO', t.v::text);
    end loop;
    -- 다른 계정(u2)에게 보이면 안 됨
    for t in select * from pg_temp.vr_tabs() loop
      begin
        perform pg_temp.vr_as(u2);
        execute format('select count(*) from %I.%I where %I = $1', t.sch, t.tbl, t.own) into n using u1;
        if n > 0 and t.tbl !~ '(community|feed|public|notice|share|member|link|household|party|friend|walk|advice|profile|like|comment|thread|cheer|rank)' then
          perform pg_temp.vr_add('C', t.sch || '.' || t.tbl || ' · 샘플이 타 계정에 노출', 'FAIL', 'u2 가 u1 의 샘플 행 ' || n || '건을 볼 수 있음');
        end if;
      exception when others then null; end;
    end loop;
    execute 'reset role';
  end if;

  -- ===== E. 서비스 흐름 =====
  -- E1 Asset 동기화: 생성 → 수정 → 충돌 → 삭제(표시) → 재생성 방지
  sv := case when new_names then 'datasmith_asset' else 'livfolio' end;
  if to_regprocedure(sv || '.sync_account_changes(jsonb)') is not null then
    j := null; sp0 := current_setting('search_path');
    perform set_config('search_path', sv || ', public', true);
    r := pg_temp.vr_try('E1', 'Asset 동기화 · 생성', u1, $q$sync_account_changes('[{"collection":"assets","id":"vf1","value":{"id":"vf1","name":"검증 자산"},"base":0,"deleted":false,"change_id":"c1"}]'::jsonb)$q$);
    if r is not null then perform pg_temp.vr_add('E1', 'Asset 동기화 · 생성 결과', case when (r::jsonb->>'revision') is not null then 'OK' else 'FAIL' end, left(r, 200)); end if;
    r := pg_temp.vr_try('E1', 'Asset 동기화 · 수정', u1, $q$sync_account_changes('[{"collection":"assets","id":"vf1","value":{"id":"vf1","name":"검증 자산2"},"base":1,"deleted":false,"change_id":"c2"}]'::jsonb)$q$);
    r := pg_temp.vr_try('E1', 'Asset 동기화 · 오래된 기준 충돌 감지', u1, $q$jsonb_array_length(sync_account_changes('[{"collection":"assets","id":"vf1","value":{"id":"vf1","name":"오래됨"},"base":1,"deleted":false,"change_id":"c3"}]'::jsonb)->'conflicts')$q$);
    if r is not null and r::int < 1 then perform pg_temp.vr_add('E1', 'Asset 동기화 · 충돌 감지됨', 'FAIL', '충돌이 감지되지 않음(덮어쓰기 위험)'); end if;
    r := pg_temp.vr_try('E1', 'Asset 동기화 · 삭제', u1, $q$sync_account_changes('[{"collection":"assets","id":"vf1","value":null,"base":2,"deleted":true,"change_id":"c4"}]'::jsonb)$q$);
    r := pg_temp.vr_try('E1', 'Asset 동기화 · 타 계정에 보이지 않음', u2, $q$sync_account_changes('[]'::jsonb)->'entries'$q$);
    if r is not null and r like '%vf1%' then perform pg_temp.vr_add('E1', 'Asset 동기화 · 타 계정 노출', 'FAIL', 'u2 에게 u1 의 항목이 보임'); end if;
    perform set_config('search_path', sp0, true);
  else perform pg_temp.vr_add('E1', sv || '.sync_account_changes', 'FAIL', 'Asset 자동 저장 함수가 없음'); end if;

  -- E2 커뮤니티
  if to_regprocedure('public.community_profile_save(text,text,text,text)') is not null then
    r := pg_temp.vr_try('E2', '커뮤니티 · u1 프로필 저장', u1, $q$public.community_profile_save('검증가나', '소개', null, 'v1')$q$);
    r := pg_temp.vr_try('E2', '커뮤니티 · u2 프로필 저장', u2, $q$public.community_profile_save('검증다라', '소개', null, 'v1')$q$);
    th := pg_temp.vr_try('E2', '커뮤니티 · 글 등록(u1)', u1, $q$(to_jsonb(public.community_thread_add((select (to_jsonb(c)->>'id')::uuid from public.community_categories() c limit 1), '검증용 글입니다')))->>'id'$q$, 'NOT_FOUND');
  end if;
  if th is not null then
    r := pg_temp.vr_try('E2', '커뮤니티 · 글 수정(u1)', u1, format($q$public.community_thread_edit(%L::uuid, '검증용 글 수정')$q$, th));
    cm := pg_temp.vr_try('E2', '커뮤니티 · 댓글 등록(u2)', u2, format($q$public.community_comment_add(%L::uuid, '검증 댓글')$q$, th));
    r := pg_temp.vr_try('E2', '커뮤니티 · 좋아요 토글(u2)', u2, format($q$public.community_like_toggle(%L::uuid)$q$, th));
    r := pg_temp.vr_try('E2', '커뮤니티 · 글 목록(u2)', u2, $q$public.community_feed(null, null, 20)$q$);
    r := pg_temp.vr_try('E2', '커뮤니티 · 글 상세(u2)', u2, format($q$public.community_thread(%L::uuid)$q$, th));
    r := pg_temp.vr_try('E2', '커뮤니티 · 신고(u2)', u2, format($q$public.community_report('thread', %L::uuid, 'spam', '검증')$q$, th));
    r := pg_temp.vr_try('E2', '커뮤니티 · 타인 글 삭제 차단(u2)', u2, format($q$public.community_thread_delete(%L::uuid)$q$, th));
    r := pg_temp.vr_try('E2', '커뮤니티 · 글 삭제(u1)', u1, format($q$public.community_thread_delete(%L::uuid)$q$, th));
  end if;

  -- E3 계정 연결(두 계정 간)
  if to_regprocedure('public.ds_link_request(text)') is not null then
    lk := pg_temp.vr_try('E3', '계정 연결 · 요청(u1→u2)', u1, format($q$(to_jsonb(public.ds_link_request(%L)))::text$q$, e2));
    if lk is not null then
      begin
        execute 'reset role';
        execute 'select id::text from public.ds_links where requested_by = $1 limit 1' into pid using u1;
      exception when others then pid := null; end;
      if pid is not null then
        r := pg_temp.vr_try('E3', '계정 연결 · 수락(u2)', u2, format($q$public.ds_link_respond(%L::uuid, true)$q$, pid));
        r := pg_temp.vr_try('E3', '계정 연결 · 목록(u1)', u1, $q$public.ds_link_list()$q$);
        r := pg_temp.vr_try('E3', '계정 연결 · 운동 공유 켜기(u1)', u1, format($q$public.ds_link_set_share(%L::uuid, 'workout', true, '{}'::jsonb)$q$, pid));
        r := pg_temp.vr_try('E3', '계정 연결 · 운동 공유 켜기(u2)', u2, format($q$public.ds_link_set_share(%L::uuid, 'workout', true, '{}'::jsonb)$q$, pid));
        lk := pid;
      else perform pg_temp.vr_add('E3', '계정 연결 · 연결 행 찾기', 'INFO', '연결 행을 조회하지 못해 이후 단계 건너뜀'); end if;
    end if;
  end if;

  -- E4 산책 친구
  if to_regprocedure(case when new_names then 'datasmith_pet.walk_profile_save(text,text,text,text,text,boolean)' else 'moapet.walk_profile_save(text,text,text,text,text,boolean)' end) is not null then
    sv := case when new_names then 'datasmith_pet' else 'moapet' end;
    r := pg_temp.vr_try('E4', '산책 친구 · u1 프로필', u1, format($q$%s.walk_profile_save('vfa1', '보리', 'dog', 'small', '소개', true)$q$, sv));
    r := pg_temp.vr_try('E4', '산책 친구 · u2 프로필', u2, format($q$%s.walk_profile_save('vfb1', '콩이', 'dog', 'small', '소개', true)$q$, sv));
    r := pg_temp.vr_try('E4', '산책 친구 · 검색(u1)', u1, format($q$%s.walk_search('vfb')$q$, sv));
    r := pg_temp.vr_try('E4', '산책 친구 · 요청(u1→u2)', u1, format($q$%s.walk_request('vfb1')$q$, sv));
    r := pg_temp.vr_try('E4', '산책 친구 · 수락(u2)', u2, format($q$%s.walk_respond('vfa1', true)$q$, sv));
    r := pg_temp.vr_try('E4', '산책 친구 · 친구 해제(u1)', u1, format($q$%s.walk_unfriend('vfb1')$q$, sv));
    r := pg_temp.vr_try('E4', '산책 친구 · 프로필 삭제(u1)', u1, format($q$%s.walk_profile_delete()$q$, sv));
  end if;

  -- E5 함께 운동
  if to_regprocedure('public.wk_party_create(text,text,uuid[])') is not null then
    r := pg_temp.vr_try('E5', '함께 운동 · 커뮤니티 켜기(u2)', u2, $q$public.wk_community_set(true, '검증다라')$q$);
    pid := pg_temp.vr_try('E5', '함께 운동 · 모임 만들기(u1→u2 초대)', u1, format($q$trim(both '"' from coalesce((to_jsonb(public.wk_party_create('검증 모임', 'running', array[%L::uuid])))->>'id', to_jsonb(public.wk_party_create('검증 모임', 'running', array[%L::uuid]))::text))$q$, u2, u2), 'NO_ACCESS');
    if pid is not null then
      r := pg_temp.vr_try('E5', '함께 운동 · 수락(u2)', u2, format($q$public.wk_party_respond(%L::uuid, true)$q$, pid));
      r := pg_temp.vr_try('E5', '함께 운동 · 상세(u1)', u1, format($q$public.wk_party_get(%L::uuid)$q$, pid));
      r := pg_temp.vr_try('E5', '함께 운동 · 상태 갱신(u1)', u1, format($q$public.wk_party_update(%L::uuid, '{}'::jsonb)$q$, pid));
      r := pg_temp.vr_try('E5', '함께 운동 · 응원(u2→u1)', u2, format($q$public.wk_party_cheer(%L::uuid, %L::uuid)$q$, pid, u1));
      r := pg_temp.vr_try('E5', '함께 운동 · 종료(u1)', u1, format($q$public.wk_party_end(%L::uuid)$q$, pid));
    end if;
  end if;

  -- E3b 계정 연결 해제(함께 운동 시험이 끝난 뒤)
  if lk is not null and to_regprocedure('public.ds_link_remove(uuid)') is not null then
    begin
      execute 'reset role';
      execute 'select id::text from public.ds_links where requested_by = $1 limit 1' into pid using u1;
      r := pg_temp.vr_try('E3', '계정 연결 · 해제(u1)', u1, format($q$public.ds_link_remove(%L::uuid)$q$, pid));
    exception when others then execute 'reset role'; end;
  end if;

  -- E6 Business 초대(샘플 사업장 사용)
  if to_regprocedure('public.biz_invite_create(uuid,jsonb,text)') is not null then
    begin
      perform pg_temp.vr_as(u1);
      execute 'select (to_jsonb(p)->>''id'') from public.biz_profiles p limit 1' into pid;
      execute 'reset role';
    exception when others then pid := null; execute 'reset role'; end;
    if pid is not null then
      code := pg_temp.vr_try('E6', 'Business · 초대 만들기(u1)', u1, format($q$(to_jsonb(public.biz_invite_create(%L::uuid, '{}'::jsonb, '검증')))::text$q$, pid), 'NO_ACCESS|NOT_LINKED');
      if code is not null then
        code := coalesce(nullif(trim(both '"' from code), ''), code);
        begin
          select i.code into code from public.biz_invites i order by i.created_at desc limit 1;
        exception when others then null; end;
        r := pg_temp.vr_try('E6', 'Business · 초대 수락(u2)', u2, format($q$public.biz_invite_accept(%L, '검증B')$q$, code));
        r := pg_temp.vr_try('E6', 'Business · 구성원 이름(u1)', u1, format($q$public.biz_member_names(%L::uuid)$q$, pid));
      end if;
    else perform pg_temp.vr_add('E6', 'Business · 사업장 없음', 'INFO', '샘플 사업장이 없어 건너뜀(Business 미설치/권한 없음)'); end if;
  end if;
  execute 'reset role';

  -- ===== D. 표별 등록·조회·수정·삭제 (샘플 데이터가 있는 상태에서) =====
  for t in select * from pg_temp.vr_tabs() loop
    perform pg_temp.vr_probe(t.sch, t.tbl, t.own, u1, u2);
  end loop;
  execute 'reset role';

  -- ===== F. 함수 일괄 =====
  perform pg_temp.vr_sweep(u1, u2);
  execute 'reset role';

  -- ===== G. 백업 =====
  foreach k in array array['public.ds_export_complete()', 'public.export_all_my_data()'] loop
    if to_regprocedure(k) is null then
      perform pg_temp.vr_add('G', k, 'WARN', '함수 없음'); continue;
    end if;
    r := pg_temp.vr_try('G', '통합 백업 · ' || k, u1, 'length((' || k || ')::text)');
    if r is not null then
      perform pg_temp.vr_as(u1);
      execute 'select ' || k || '' into j;
      execute 'reset role';
      perform pg_temp.vr_add('G', '백업 구조 · ' || k, case when j ? 'app' or j ? 'version' then 'OK' else 'WARN' end,
        '크기=' || r || '자 · 최상위 키=' || (select string_agg(x, ',') from jsonb_object_keys(j) x));
    end if;
  end loop;

  -- G2: 통합 백업에 내 서비스 표가 빠짐없이 들어갔는지(표 이름·행 수)
  begin
    perform pg_temp.vr_as(u1);
    execute 'select public.ds_export_complete()' into j;
    execute 'reset role';
    n := 0; n2 := 0;
    for t in select key as k, value::bigint as v from jsonb_each_text(after_seed) loop
      n2 := n2 + 1;
      if j->'tables' ? t.k then
        if jsonb_typeof(j->'tables'->t.k) = 'array' and jsonb_array_length(j->'tables'->t.k) < t.v then
          perform pg_temp.vr_add('G', '백업 행 수 부족 · ' || t.k, 'WARN', '소유 ' || t.v || '행 중 백업 ' || jsonb_array_length(j->'tables'->t.k) || '행');
        end if;
      elsif j->'meta'->'excluded' ? t.k then null;
      else
        n := n + 1;
        perform pg_temp.vr_add('G', '백업에서 빠진 표 · ' || t.k, 'FAIL', '내 데이터 ' || t.v || '행이 있는 표인데 통합 백업(ds_export_complete)에 없음 → 데이터 손실 위험');
      end if;
    end loop;
    perform pg_temp.vr_add('G', '통합 백업 완전성(소유 표 ' || n2 || '개 중 누락 ' || n || '개)', case when n = 0 then 'OK' else 'FAIL' end, '');
  exception when others then execute 'reset role'; perform pg_temp.vr_add('G', '통합 백업 완전성 검사', 'WARN', sqlstate || ': ' || sqlerrm); end;

  -- ===== H. 삭제 =====
  if to_regprocedure('public.ds_sample_clear()') is not null then
    r := pg_temp.vr_try('H', '샘플 지우기', u1, 'public.ds_sample_clear()');
    after_clear := pg_temp.vr_owned(u1);
    for t in select key, value::bigint v from jsonb_each_text(after_clear) order by 1 loop
      if coalesce((before_owned->>t.key)::bigint, 0) < t.v then
        perform pg_temp.vr_add('H', '지운 뒤 남은 행 · ' || t.key, case when t.key ~ '(account_sync_state|research_usage|workspace_members|workspaces|user_state|community_profiles|ds_account_state|ds_link_attempts|ds_profiles|wk_titles|\.profile$|wk_party_members|livera_notifications|datasmith_notifications|info_requests)' then 'INFO' else 'WARN' end, t.v || '건 남음(가입 때 0건 → 지금 ' || t.v || '건). 빈 껍데기 행이면 정상, 실제 기록이면 확인 필요');
      end if;
    end loop;
    perform pg_temp.vr_add('H', '샘플 지우기 후 점검 끝', 'OK', '');
  end if;
  -- 앱의 탈퇴 정리 경로(CV delete_me)
  sv := case when new_names then 'datasmith_cv' else 'resume_archive' end;
  if to_regprocedure(sv || '.delete_me()') is not null then
    r := pg_temp.vr_try('H', 'CV 탈퇴 정리 delete_me(u1)', u1, 'case when ' || quote_literal(sv) || ' is not null then (select 1 from (select ' || sv || '.delete_me()) q) end');
    r := pg_temp.vr_try('H', 'CV 탈퇴 정리 delete_me(u2)', u2, 'case when ' || quote_literal(sv) || ' is not null then (select 1 from (select ' || sv || '.delete_me()) q) end');
  end if;
  -- 계정 삭제(앱의 탈퇴와 같은 정리 경로가 있으면 사용, 없으면 계정 행 삭제로 연쇄 확인)
  begin
    delete from auth.users where id in (u1, u2);
    perform pg_temp.vr_add('H', '계정 삭제(auth.users 행 삭제 → 연결 데이터 연쇄 삭제)', 'OK', '');
  exception when others then
    perform pg_temp.vr_add('H', '계정 삭제', 'FAIL', sqlstate || ': ' || sqlerrm);
    delete from auth.users where id in (u1, u2);
  end;
  for t in select * from pg_temp.vr_tabs() loop
    begin
      execute format('select count(*) from %I.%I where %I in ($1,$2)', t.sch, t.tbl, t.own) into n using u1, u2;
      if n > 0 then perform pg_temp.vr_add('H', '탈퇴 후 남은 행(고아) · ' || t.sch || '.' || t.tbl, 'WARN', n || '건 — 탈퇴 시 함께 지워지지 않음(개인정보 잔존 여부 확인)'); end if;
    exception when others then null; end;
  end loop;

  -- ===== I. 남의 데이터 지문 비교 =====
  fp1 := pg_temp.vr_fp(array[u1, u2]);
  for k in select key from jsonb_each(fp0) loop
    if fp0->k is distinct from fp1->k and k ~ 'notifications$' then
      begin
        execute format('select count(*) from %s where created_at >= $1 and user_id <> all($2) and coalesce(title,'''') not like ''[신규 가입]%%''', k) into n using ts, array[u1, u2];
      exception when others then n := -1; end;
      perform pg_temp.vr_add('I', '다른 계정 알림 변동 · ' || k, case when n = 0 then 'INFO' else 'WARN' end,
        case when n = 0 then '가짜 가입으로 관리자에게 가는 「신규 가입」 알림이 생성됨(정상, 롤백됨)' else '신규 가입 알림 외의 알림이 다른 계정에 생성됨 ' || n || '건 — 확인 필요' end);
    elsif fp0->k is distinct from fp1->k then
      perform pg_temp.vr_add('I', '다른 계정 행 변동 · ' || k, 'WARN', '시험 중 다른 사람 행이 바뀜(함수가 전체 대상 처리: 알림 생성 등일 수 있음 — 롤백되어 실제 반영 안 됨) 전=' || (fp0->k)::text || ' 후=' || (fp1->k)::text);
    end if;
  end loop;
  perform pg_temp.vr_add('I', '다른 사람 데이터 지문 비교 끝', 'OK', '');

  -- ===== 리포트 =====
  select count(*) filter (where status = 'FAIL'), count(*) filter (where status = 'WARN'), count(*) filter (where status = 'OK'), count(*) filter (where status = 'INFO')
    into nfail, nwarn, nok, ninfo from _vr;
  report := E'검증 완료 — 모든 변경은 자동으로 취소되었습니다(기존 데이터 변동 없음). 이 빨간 오류 표시는 정상입니다.\n'
    || '결과: ' || case when nfail = 0 and nwarn = 0 then '문제 없음' when nfail = 0 then '확인 필요(WARN)만 있음' else '고칠 것 있음(FAIL)' end
    || ' · FAIL ' || nfail || ' · WARN ' || nwarn || ' · OK ' || nok || ' · INFO ' || ninfo
    || ' · 소요 ' || round(extract(epoch from clock_timestamp() - ts)::numeric, 1) || E'초\n'
    || '환경: ' || case when new_names then '새 스키마 이름' else '옛 스키마 이름' end || E'\n'
    || E'==== 전체 로그 (번호 | 단계 | 상태 | 항목 | 내용) ====\n'
    || (select string_agg(sn || ' | ' || step || ' | ' || status || ' | ' || item || coalesce(' | ' || nullif(detail, ''), ''), E'\n' order by case status when 'FAIL' then 0 when 'WARN' then 1 else 2 end, sn) from _vr);
  raise exception E'%', report;
end
$verify$;
