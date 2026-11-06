-- ============================================================
-- [955] 통합 JSON 백업 수정 — 테이블별 사용자 관계 컬럼을 실제 스키마에 맞춤
--   오류 원인: export_all_my_data 가 livfolio.household_links 를 user_id 로 조회.
--   실제 컬럼은 owner_id / member_id (user_id 없음) → Postgres 42703
--   "column "user_id" does not exist" 로 전체 백업 실패.
--   수정: ① household_links → owner_id 기준
--         ② 테이블별 오류 격리 — 실패 테이블을 명시하고 부분 백업 파일은 만들지 않음
--         ③ 누락됐던 livfolio.asset_transfers 추가
--         ④ DATASMITH OS 데이터(통합 알림·OS 설정)를 os 섹션으로 추가(복원은 import_os_data가 처리)
--   JSON 포맷(app: livera-integrated, version: 1) 유지 — 기존 복원 경로와 호환.
--   여러 번 실행해도 안전합니다.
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
  has_col boolean;
  jrows jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;

  for cfg in select * from (values
    ('livfolio','profiles','livfolio','profiles','id'),
    ('livfolio','user_prefs','livfolio','user_prefs','user_id'),
    ('livfolio','account_sync_state','livfolio','account_sync_state','user_id'),
    ('livfolio','research_usage','livfolio','research_usage','user_id'),
    ('livfolio','workspaces','livfolio','workspaces','owner_id'),
    ('livfolio','workspace_members','livfolio','workspace_members','user_id'),
    ('livfolio','assets','livfolio','assets','owner_id'),
    ('livfolio','disposals','livfolio','disposals','owner_id'),
    ('livfolio','transactions','livfolio','transactions','owner_id'),
    ('livfolio','evidence','livfolio','evidence','owner_id'),
    ('livfolio','xp_entries','livfolio','xp_entries','owner_id'),
    ('livfolio','audit_logs','livfolio','audit_logs','actor_id'),
    ('livfolio','market_samples','livfolio','market_samples','owner_id'),
    ('livfolio','household_invites','livfolio','household_invites','owner_id'),
    ('livfolio','household_links','livfolio','household_links','owner_id'),
    ('livfolio','shared_items','livfolio','shared_items','owner_id'),
    ('livfolio','asset_comments','livfolio','asset_comments','owner_id'),
    ('livfolio','comment_notifications','livfolio','comment_notifications','owner_id'),
    ('livfolio','community_posts','livfolio','community_posts','user_id'),
    ('livfolio','community_replies','livfolio','community_replies','user_id'),
    ('livfolio','notifications','livfolio','notifications','user_id'),
    ('livfolio','asset_transfers','livfolio','asset_transfers','transfer'),
    ('moapet','profiles','moapet','profiles','id'),
    ('moapet','pets','moapet','pets','owner_id'),
    ('moapet','pet_members','moapet','pet_members','user_id'),
    ('moapet','feed_logs','moapet','feed_logs','user_id'),
    ('moapet','walks','moapet','walks','user_id'),
    ('moapet','activities','moapet','activities','user_id'),
    ('moapet','vaccinations','moapet','vaccinations','user_id'),
    ('moapet','weights','moapet','weights','user_id'),
    ('moapet','ingredient_scans','moapet','ingredient_scans','user_id'),
    ('moapet','posts','moapet','posts','author_id'),
    ('moapet','post_answers','moapet','post_answers','author_id'),
    ('moapet','care_checks','moapet','care_checks','user_id'),
    ('moapet','pet_state','moapet','pet_state','pet_owner'),
    ('moapet','user_state','moapet','user_state','user_id'),
    ('resume_archive','profile','resume_archive','profile','owner_or_null'),
    ('resume_archive','sections','resume_archive','sections','owner_or_null'),
    ('resume_archive','items','resume_archive','items','owner_or_null'),
    ('resume_archive','access_codes','resume_archive','access_codes','owner_or_null'),
    ('resume_archive','access_logs','resume_archive','access_logs','owner_or_null'),
    ('resume_archive','info_requests','resume_archive','info_requests','owner_or_null'),
    ('resume_archive','signup_requests','resume_archive','signup_requests','owner_or_null'),
    ('os','notifications','public','livera_notifications','user_id')
  ) as c(svc,sec,sch,tbl,mode) loop

    if not exists (select 1 from pg_class c join pg_namespace n on n.oid = c.relnamespace
                   where n.nspname = cfg.sch and c.relname = cfg.tbl) then
      errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', 'table_not_found');
      continue;
    end if;

    filt := case cfg.mode
      when 'id' then 'id = me'
      when 'user_id' then 'user_id = me'
      when 'owner_id' then 'owner_id = me'
      when 'actor_id' then 'actor_id = me'
      when 'author_id' then 'author_id = me'
      when 'transfer' then '(from_user = me or to_user = me)'
      when 'pet_owner' then 'pet_id in (select id from ' || cfg.sch || '.pets where owner_id = me)'
      else '(owner_id = me or owner_id is null)'
    end;

    has_col := true;
    if cfg.mode <> 'id' then
      select count(*) > 0 into has_col
        from pg_attribute a
        join pg_class c on c.oid = a.attrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = cfg.sch and c.relname = cfg.tbl
          and a.attname = case cfg.mode
            when 'user_id' then 'user_id'
            when 'owner_id' then 'owner_id'
            when 'actor_id' then 'actor_id'
            when 'author_id' then 'author_id'
            when 'transfer' then 'from_user'
            when 'pet_owner' then 'pet_id'
            else 'owner_id' end
          and a.attnum > 0 and not a.attisdropped;
      if not has_col then
        if cfg.mode = 'owner_or_null' then
          -- 이력서 테이블에 소유자 컬럼이 없으면 "내 것만" 남길 방법이 없으므로
          -- 다른 사용자 데이터가 새어 나가지 않게 내보내지 않고 기록만 남깁니다.
          warnings := warnings || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'note', 'owner_id 컬럼 없음 — 내보내기에서 제외');
          jrows := '[]'::jsonb;
        else
          errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', 'required_user_column_missing');
          continue;
        end if;
      end if;
    end if;

    if jrows is null then
      begin
        execute format('select coalesce(jsonb_agg(t), ''[]''::jsonb) from (select * from %I.%I where %s) t', cfg.sch, cfg.tbl, filt) into jrows;
      exception when others then
        errors := errors || jsonb_build_object('table', cfg.sch || '.' || cfg.tbl, 'error', sqlerrm);
        continue;
      end;
    end if;

    case cfg.svc
      when 'livfolio' then svc_liv := svc_liv || jsonb_build_object(cfg.sec, jrows);
      when 'moapet' then svc_pet := svc_pet || jsonb_build_object(cfg.sec, jrows);
      when 'resume_archive' then svc_res := svc_res || jsonb_build_object(cfg.sec, jrows);
      else svc_os := svc_os || jsonb_build_object(cfg.sec, jrows);
    end case;
    jrows := null;
  end loop;

  if jsonb_array_length(errors) > 0 then
    raise exception '백업하지 못한 데이터가 있습니다 — % (파일은 만들지 않았습니다. 이 메시지를 관리팀에 전해 주십시오)',
      (select string_agg(e->>'table' || ': ' || coalesce(e->>'error',''), ', ') from jsonb_array_elements(errors) e);
  end if;

  svc_os := svc_os || jsonb_build_object('prefs',
    (select jp.prefs from public.livera_user_prefs jp where jp.user_id = me));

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
