-- ============================================================
-- 1048-rename-schemas-rollback.sql (되돌리기)
-- 내부 저장 이름 변경:  datasmith_asset -> livfolio
--                       datasmith_pet -> moapet
--                       datasmith_cv -> resume_archive
-- · 표·데이터·권한·정책·트리거는 그대로 따라갑니다(이름만 바뀜, 데이터 이동·복사 없음).
-- · 함수 본문 안의 옛 이름은 아래에서 자동 치환합니다.
-- · 서비스 구분값('datasmith_asset','datasmith_pet' 문자열), 백업 JSON 의 키, 가입 메타데이터 app 값은 **그대로 둡니다**
--   (예전 백업 파일 복원·기존 계정 호환).
-- · 한 번에 전부 성공하거나 전부 취소됩니다(트랜잭션). 이미 바뀐 상태면 아무것도 하지 않습니다.
-- · 되돌리기: 1048-rename-schemas.sql
-- · 반드시 화면(클라이언트) 배포와 같은 시간대에 진행: 이 SQL 직후부터 옛 화면은 데이터를 못 읽습니다.
-- ============================================================
do $ren$
declare
  old_n text[] := array['datasmith_asset','datasmith_pet','datasmith_cv'];
  new_n text[] := array['livfolio','moapet','resume_archive'];
  i int; f record; d text; n_fix int := 0; left_n int;
  rx text := '\m(datasmith_asset|datasmith_pet|datasmith_cv)\M(?=\s*\.\s*[a-z_"])';
  m text;
begin
  -- 0) 이미 변경됐는지 / 전제 확인
  if to_regnamespace('livfolio') is not null and to_regnamespace('datasmith_asset') is null then
    raise notice '이미 변경되어 있습니다. 아무것도 하지 않습니다.'; return;
  end if;
  for i in 1..3 loop
    if to_regnamespace(old_n[i]) is null then
      raise exception '옛 이름 %가 없습니다. 중단합니다(아무것도 바뀌지 않음).', old_n[i]; end if;
    if to_regnamespace(new_n[i]) is not null then
      raise exception '새 이름 %가 이미 있습니다. 중단합니다(아무것도 바뀌지 않음).', new_n[i]; end if;
  end loop;

  -- 1) 함수 정의를 바꾸기 전에 보관 (옛 이름 기준 정의문)
  create temp table _ds_fn on commit drop as
    select p.oid as oid, pg_get_functiondef(p.oid) as def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname not in ('pg_catalog','information_schema','extensions','auth','storage','realtime','vault','graphql','graphql_public','pgsodium','net','supabase_functions')
       and p.prokind in ('f','p')
       and (p.prosrc ~* '(datasmith_asset|datasmith_pet|datasmith_cv)'
            or array_to_string(p.proconfig, ',') ~* '(datasmith_asset|datasmith_pet|datasmith_cv)'
            or n.nspname in ('datasmith_asset','datasmith_pet','datasmith_cv'));

  -- 2) 이름 변경 (표·정책·권한·트리거는 번호로 연결되어 자동으로 따라옴)
  for i in 1..3 loop
    execute format('alter schema %I rename to %I', old_n[i], new_n[i]);
  end loop;

  -- 3) 함수 본문 치환 후 재등록
  for f in select * from _ds_fn loop
    d := f.def;
    -- (a) 「옛이름.개체」 형태(스키마 한정 표기)만 치환. 서비스 구분 문자열('datasmith_pet' 등)은 건드리지 않음
    d := regexp_replace(d, rx, '@@\1@@', 'gi');
    d := replace(replace(replace(d, '@@datasmith_asset@@','livfolio'), '@@datasmith_pet@@','moapet'), '@@datasmith_cv@@','resume_archive');
    -- (b) search_path 설정줄
    d := regexp_replace(d, '(SET search_path TO [^\n]*)', '@@SP@@\1', 'g');
    for m in select unnest(regexp_matches(d, '@@SP@@([^\n]*)', 'g')) loop
      d := replace(d, '@@SP@@'||m, replace(replace(replace(m,'datasmith_asset','livfolio'),'datasmith_pet','moapet'),'datasmith_cv','resume_archive'));
    end loop;
    -- (c) 백업·복원 함수의 목록형 표기(문자열 인자로 스키마를 넘기는 곳)
    --     export: ('svc','section','SCHEMA','table', ...) 의 3번째만 (svc 값은 옛 이름 그대로)
    d := regexp_replace(d, '\(''(livfolio)'',''(\w+)'',''datasmith_asset'',''\2'',', '(''\1'',''\2'',''livfolio'',''\2'',', 'g');
    d := regexp_replace(d, '\(''(moapet)'',''(\w+)'',''datasmith_pet'',''\2'',',     '(''\1'',''\2'',''moapet'',''\2'',', 'g');
    d := regexp_replace(d, '\(''(resume_archive)'',''(\w+)'',''datasmith_cv'',''\2'',', '(''\1'',''\2'',''resume_archive'',''\2'',', 'g');
    --     import: format('...%I.%I...%I.%I...', 'SCHEMA','t','SCHEMA','t')
    d := regexp_replace(d, '(\$1\)?'', )''datasmith_asset'', ''(\w+)'', ''datasmith_asset'', ''\2''', '\1''livfolio'', ''\2'', ''livfolio'', ''\2''', 'g');
    d := regexp_replace(d, '(\$1\)?'', )''datasmith_pet'', ''(\w+)'', ''datasmith_pet'', ''\2''', '\1''moapet'', ''\2'', ''moapet'', ''\2''', 'g');
    d := regexp_replace(d, '(\$1\)?'', )''datasmith_cv'', ''(\w+)'', ''datasmith_cv'', ''\2''', '\1''resume_archive'', ''\2'', ''resume_archive'', ''\2''', 'g');
    --     「select 'SCHEMA' sch,」·「select 'SCHEMA', t.tbl」 (삭제 대상 목록)
    d := regexp_replace(d, 'select ''datasmith_asset''( sch|,)', 'select ''livfolio''\1', 'g');
    d := regexp_replace(d, 'select ''datasmith_pet''( sch|,)', 'select ''moapet''\1', 'g');
    d := regexp_replace(d, 'select ''datasmith_cv''( sch|,)', 'select ''resume_archive''\1', 'g');
    --     스키마 목록 필터
    d := replace(d, '''public'',''datasmith_asset'',''datasmith_pet'',''datasmith_cv''', '''public'',''livfolio'',''moapet'',''resume_archive''');
    if d <> f.def or f.def ~ '^CREATE (OR REPLACE )?(FUNCTION|PROCEDURE) (datasmith_asset|datasmith_pet|datasmith_cv)\.' then
      d := regexp_replace(d, '^(CREATE (?:OR REPLACE )?(?:FUNCTION|PROCEDURE) )datasmith_asset\.',  '\1livfolio.');
      d := regexp_replace(d, '^(CREATE (?:OR REPLACE )?(?:FUNCTION|PROCEDURE) )datasmith_pet\.',    '\1moapet.');
      d := regexp_replace(d, '^(CREATE (?:OR REPLACE )?(?:FUNCTION|PROCEDURE) )datasmith_cv\.', '\1resume_archive.');
      execute d; n_fix := n_fix + 1;
    end if;
  end loop;

  -- 4) 저장 위치 목록(데이터) 갱신
  if to_regclass('public.livera_storage_sources') is not null then
    update public.livera_storage_sources set
      schema_name = case schema_name when 'datasmith_asset' then 'livfolio' when 'datasmith_pet' then 'moapet' when 'datasmith_cv' then 'resume_archive' else schema_name end,
      user_expr   = replace(replace(replace(user_expr,'datasmith_asset.','livfolio.'),'datasmith_pet.','moapet.'),'datasmith_cv.','resume_archive.');
  end if;

  -- 5) API 에 공개할 스키마 목록 교체 (프로젝트 설정 ▸ API ▸ Exposed schemas 와 같은 값)
  begin
    execute 'alter role authenticator set pgrst.db_schemas = ''public, livfolio, resume_archive, moapet''';
    perform pg_notify('pgrst', 'reload config');
    perform pg_notify('pgrst', 'reload schema');
  exception when others then raise notice 'API 공개 스키마 자동 설정 실패: % (Project Settings ▸ API ▸ Exposed schemas 를 직접 확인)', sqlerrm;
  end;

  -- 6) 검산: 함수 본문에 옛 스키마 한정 표기가 남아 있으면 전체 취소
  select count(*) into left_n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname not in ('pg_catalog','information_schema','extensions')
     and p.prosrc ~* '\m(datasmith_asset|datasmith_pet|datasmith_cv)\M\s*\.\s*[a-z_"]';
  if left_n > 0 then raise exception '옛 이름이 남은 함수가 %개 있어 전체 취소합니다.', left_n; end if;
  raise notice '완료: 스키마 3개 이름 변경, 함수 %개 갱신', n_fix;
end
$ren$;
