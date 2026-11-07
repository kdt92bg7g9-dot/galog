-- ============================================================
-- [986] 통합 JSON 백업 재수정 — 「column "user_id" does not exist」 재발 해결
--   실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
--
--   오류 원인:
--   973-fix-service-labels.sql 이 export_all_my_data 를 "모든 테이블에 user_id 가 있다고
--   가정하는" 구버전으로 다시 덮어써서, 972 의 schema-aware 버전이 사라졌습니다.
--   (973 은 "970→971→972 실행 전후 어느 때든" 실행 가능하다고 안내되어 있었음)
--
--   수정: 972 의 schema-aware 백업 함수를 최종본으로 다시 적용합니다.
--   · 존재하지 않는 컬럼은 pg_catalog 로 선확인해 쿼리를 만들지 않음 (42703 원천 차단)
--   · 핵심 데이터가 아닌 테이블은 오류 시 제외 + meta.warnings 기록 후 백업 정상 생성
--   · JSON 포맷(app: "livera-integrated", version: 1)·복원 경로 호환 그대로
--   · 이 파일은 973 보다 나중에 실행해야 합니다 (973 에서는 백업 함수 재정의를 제거했습니다)
--   · 데이터·테이블·RLS 변경 없음 (함수 1개 교체)
--
--   확인: 실행 후 계정 화면에서 「통합 JSON 다운로드」 → 오류 없이 파일 생성.
--   SQL Editor 에서는 로그인 세션이 없어 호출 시 not_authenticated 가 나오는 것이 정상입니다.
-- ============================================================

create or replace function public.export_all_my_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  errors jsonb := '[]'::jsonb;
  warnings jsonb := '[]'::jsonb;
  svc_liv jsonb := '{}'::jsonb;
  svc_pet jsonb := '{}'::jsonb;
  svc_res jsonb := '{}'::jsonb;
  svc_os jsonb := '{}'::jsonb;
  cfg record;
  filt text;
  need text[];
  miss_cols text;
  tbl_oid oid;
  jrows jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  -- (서비스, JSON 섹션명, 스키마, 테이블, 사용자 연결 방식, 핵심 여부)
  -- 핵심=true: 이 데이터가 빠지면 백업의 의미가 없는 실사용 데이터 → 실패 시 백업 중단
  -- 핵심=false: 부가 기록·설정·통지 → 실패 시 제외 + 경고 후 백업 정상 생성
  for cfg in select * from (values
    ('livfolio','profiles','livfolio','profiles','id',true),
    ('livfolio','user_prefs','livfolio','user_prefs','user_id',false),
    ('livfolio','account_sync_state','livfolio','account_sync_state','user_id',false),
    ('livfolio','research_usage','livfolio','research_usage','user_id',false),
    ('livfolio','workspaces','livfolio','workspaces','owner_id',true),
    ('livfolio','workspace_members','livfolio','workspace_members','user_id',true),
    ('livfolio','assets','livfolio','assets','owner_id',true),
    ('livfolio','disposals','livfolio','disposals','owner_id',true),
    ('livfolio','transactions','livfolio','transactions','owner_id',true),
    ('livfolio','evidence','livfolio','evidence','owner_id',true),
    ('livfolio','xp_entries','livfolio','xp_entries','owner_id',true),
    ('livfolio','audit_logs','livfolio','audit_logs','actor_id',false),
    ('livfolio','market_samples','livfolio','market_samples','owner_id',false),
    ('livfolio','household_invites','livfolio','household_invites','owner_id',false),
    ('livfolio','household_links','livfolio','household_links','owner_id',false),
    ('livfolio','shared_items','livfolio','shared_items','owner_id',false),
    ('livfolio','asset_comments','livfolio','asset_comments','owner_id',false),
    ('livfolio','comment_notifications','livfolio','comment_notifications','owner_id',false),
    ('livfolio','community_posts','livfolio','community_posts','user_id',true),
    ('livfolio','community_replies','livfolio','community_replies','user_id',true),
    ('livfolio','notifications','livfolio','notifications','user_id',false),
    ('livfolio','asset_transfers','livfolio','asset_transfers','transfer',false),
    ('moapet','profiles','moapet','profiles','id',true),
    ('moapet','pets','moapet','pets','owner_id',true),
    ('moapet','pet_members','moapet','pet_members','user_id',true),
    ('moapet','feed_logs','moapet','feed_logs','user_id',true),
    ('moapet','walks','moapet','walks','user_id',true),
    ('moapet','activities','moapet','activities','user_id',true),
    ('moapet','vaccinations','moapet','vaccinations','user_id',true),
    ('moapet','weights','moapet','weights','user_id',true),
    ('moapet','ingredient_scans','moapet','ingredient_scans','user_id',true),
    ('moapet','posts','moapet','posts','author_id',true),
    ('moapet','post_answers','moapet','post_answers','author_id',true),
    ('moapet','care_checks','moapet','care_checks','user_id',true),
    ('moapet','pet_state','moapet','pet_state','pet_owner',true),
    ('moapet','user_state','moapet','user_state','user_id',false),
    ('resume_archive','profile','resume_archive','profile','owner_or_null',true),
    ('resume_archive','sections','resume_archive','sections','owner_or_null',true),
    ('resume_archive','items','resume_archive','items','owner_or_null',true),
    ('resume_archive','access_codes','resume_archive','access_codes','owner_or_null',true),
    ('resume_archive','access_logs','resume_archive','access_logs','owner_or_null',false),
    ('resume_archive','info_requests','resume_archive','info_requests','owner_or_null',false),
    ('resume_archive','signup_requests','resume_archive','signup_requests','owner_or_null',false),
    ('os','notifications','public','livera_notifications','user_id',false)
  ) as c(svc,sec,sch,tbl,mode,core) loop

    jrows := null;  -- 이전 반복의 값을 재사용하지 않도록 매 반복 초기화

    -- [1] 테이블 존재 선확인
    select c.oid into tbl_oid
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = cfg.sch and c.relname = cfg.tbl and c.relkind = 'r';
    if tbl_oid is null then
      if cfg.core then
        errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', 'table_not_found');
      else
        warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'note', '테이블 없음 — 백업에서 제외');
      end if;
      continue;
    end if;

    -- [2] 사용자 연결 컬럼 선확인 — 없는 컬럼으로 쿼리를 만들지 않는다 (42703 원천 차단)
    need := case cfg.mode
      when 'id' then array['id']
      when 'user_id' then array['user_id']
      when 'owner_id' then array['owner_id']
      when 'actor_id' then array['actor_id']
      when 'author_id' then array['author_id']
      when 'transfer' then array['from_user','to_user']
      when 'pet_owner' then array['pet_id']
      else array['owner_id']   -- owner_or_null
    end;
    select string_agg(u.col, ',') into miss_cols
      from unnest(need) as u(col)
     where not exists (select 1 from pg_attribute a
                        where a.attrelid = tbl_oid and a.attname = u.col
                          and a.attnum > 0 and not a.attisdropped);
    if miss_cols is not null then
      if cfg.core then
        errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl,
                    'error', '사용자 연결 컬럼 없음: ' || miss_cols);
        continue;
      end if;
      -- 연결 불명 테이블은 전체를 내보내지 않는다 — 제외 + 사유 기록
      warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl,
                    'note', '사용자 연결 컬럼 없음(' || miss_cols || ') — 백업에서 제외');
      jrows := '[]'::jsonb;
    end if;

    -- [3] 조회 — FK 경유 필터(관계 추적) 포함, 실패는 테이블 단위로 격리
    if jrows is null then
      -- 동적 쿼리(EXECUTE) 안에서는 plpgsql 변수(me)를 볼 수 없으므로
      -- 반드시 $1 파라미터로 바인딩한다 — 그렇지 않으면 "column me does not exist".
      filt := case cfg.mode
        when 'id' then 'id = $1'
        when 'user_id' then 'user_id = $1'
        when 'owner_id' then 'owner_id = $1'
        when 'actor_id' then 'actor_id = $1'
        when 'author_id' then 'author_id = $1'
        when 'transfer' then '(from_user = $1 or to_user = $1)'
        when 'pet_owner' then 'pet_id in (select id from ' || cfg.sch || '.pets where owner_id = $1)'
        else '(owner_id = $1 or owner_id is null)'
      end;
      begin
        execute format('select coalesce(jsonb_agg(t), ''[]''::jsonb) from (select * from %I.%I where %s) t',
                       cfg.sch, cfg.tbl, filt) into jrows using me;
      exception when others then
        if cfg.core then
          errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', sqlerrm);
        else
          warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl,
                       'note', '조회 실패로 제외 — ' || sqlerrm);
        end if;
        continue;
      end;
    end if;

    case cfg.svc
      when 'livfolio' then svc_liv := svc_liv || jsonb_build_object(cfg.sec, jrows);
      when 'moapet' then svc_pet := svc_pet || jsonb_build_object(cfg.sec, jrows);
      when 'resume_archive' then svc_res := svc_res || jsonb_build_object(cfg.sec, jrows);
      else svc_os := svc_os || jsonb_build_object(cfg.sec, jrows);
    end case;
  end loop;

  -- [4] OS 개인화 설정(테마·Dock·즐겨찾기 등) — 실패해도 백업 전체는 살린다
  begin
    svc_os := svc_os || jsonb_build_object('prefs',
      (select jp.prefs from public.livera_user_prefs jp where jp.user_id = me));
  exception when others then
    warnings := warnings || jsonb_build_object('table', 'public.livera_user_prefs',
                 'note', '조회 실패로 제외 — ' || sqlerrm);
  end;

  -- [5] 핵심 데이터 실패 시에만 중단 — 원인(테이블·사유)을 화면에 그대로 보인다
  if jsonb_array_length(errors) > 0 then
    raise exception '백업하지 못한 핵심 데이터가 있습니다 — % (파일은 만들지 않았습니다. 이 메시지를 관리팀에 전해 주십시오)',
      (select string_agg(e->>'table' || ': ' || coalesce(e->>'error',''), ', ') from jsonb_array_elements(errors) e);
  end if;

  return jsonb_build_object(
    'app', 'livera-integrated',
    'version', 1,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'livfolio', svc_liv,
    'moapet', svc_pet,
    'resume_archive', svc_res,
    'os', svc_os,
    'meta', jsonb_build_object('warnings', warnings)
  );
end $$;

revoke all on function public.export_all_my_data() from public;
grant execute on function public.export_all_my_data() to authenticated;
