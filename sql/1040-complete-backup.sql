-- ============================================================
-- [1040] 통합 백업 「빠짐없이」 보강 — 함수 1개 추가 (선택 실행, 데이터·테이블·권한 정책 변경 없음)
--   ds_export_complete() : 내 계정에 연결된 모든 서비스 테이블을 "자동으로 찾아서" 통째로 담습니다.
--   · public / livfolio / moapet / resume_archive 의 모든 테이블을 실행 시점에 조회 →
--     내 id 가 들어 있는 줄을 전부 담음 (나중에 만든 테이블도 자동 포함)
--   · 담지 않는 테이블은 「운영자 설정·타인 정보」뿐이며, 이유와 함께 meta.excluded 에 기록
--   · 내 것인지 연결할 수 없는 테이블은 조용히 빼지 않고 meta.unmapped 에 이름을 남김
--   · Storage 에 올린 파일은 JSON 에 파일 자체를 넣을 수 없어 「파일 목록」(버킷·경로·크기)을 담음
--   · 기존 export_all_my_data / biz_export / wk_export / cnc_export 는 그대로 두고, 이 함수 결과를 같이 담음(중복 허용 = 누락 방지)
--   롤백: 1040-complete-backup-rollback.sql
-- ============================================================
create or replace function public.ds_export_complete()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  t record; filt text; cols text[]; own text[]; jrows jsonb;
  tabs jsonb := '{}'::jsonb; excl jsonb := '{}'::jsonb; unm jsonb := '[]'::jsonb; warns jsonb := '[]'::jsonb;
  acct jsonb; files jsonb := '[]'::jsonb; key text;
  -- [EXCLUDED] 운영자 설정·타인 정보·시스템 (사용자 개인 기록이 아님)
  ex_names text[] := array[
    'public.ds_care_centers',   -- 케어센터 전용관(1257): 기관 정보 · 개인 기록 아님(2026-11-27)
    'public.site_controls','public.ds_signup_blocklist','public.ds_i18n_server','public.ds_i18n_missing','public.livera_services','public.livera_storage_plans','public.livera_storage_sources',
    'public.ds_dormancy_config','public.ds_feedback_config','public.livera_redeem_codes','public.livera_admin_grants',
    'public.community_audit','public.announcements','public.biz_invite_attempts','public.ds_link_attempts',
    'livfolio.account_deletions','public.livera_admin_audit','public.livera_payment_config','public.livera_plan_prices','public.livera_payment_events','public.livera_client_errors','public.ds_traffic_hourly','public.ds_traffic_visit','public.ds_traffic_exit','public.ds_event_daily',
    'public.community_categories','public.everwalk_settings','public.everwalk_sky','public.ds_credit_settings','public.ds_trial_config','public.ds_trial_issue_ledger','public.ds_guard_config','public.ds_ip_blocks','public.ds_guard_events','public.ds_account_restrictions','public.ds_dwell_clock','public._ds_fn_1086','public.ds_input_strikes','public.ds_notify_failures','public.ds_marketing_secret','public.ds_security_events','public.datasmith_login_devices','public.ds_withdrawals','public.ds_link_log','public.ds_share_requests','public.ds_fn_backup_1235','public.ds_link_sends','public.ds_link_invites'];  -- 1054·1085·1086: 운영 설정·부정 이용 방지 기록(이용자가 복원하면 안 되는 표): 공용 커뮤니티 분류(운영자 설정, 이용자 개인 기록 아님)
  -- [SPECIAL] 사용자 컬럼이 없어 관계로 연결하는 테이블: 이름 → 조건식 ($1 = 내 id)
  sp jsonb := jsonb_build_object(
    'livfolio.profiles','id = $1', 'moapet.profiles','id = $1',
    'moapet.pet_state','pet_id in (select id from moapet.pets where owner_id = $1 union select pet_id from moapet.pet_members where user_id = $1)',
    'moapet.walk_links','(requester = $1 or addressee = $1)',
    'moapet.walk_messages','(sender = $1 or link_id in (select id from moapet.walk_links where requester = $1 or addressee = $1))',
    'moapet.walk_reports','reporter = $1', 'moapet.walk_parties','leader = $1', 'moapet.walk_party_posts','author = $1',
    'public.ds_referrals','invitee = $1',   -- 친구 추천(1163): 내가 추천 코드로 가입한 기록만(내가 추천한 분의 기록은 그분 것)
    'public.wk_reports','reporter = $1', 'public.wk_party_cheers','(from_id = $1 or to_id = $1)',
    'public.ds_links','(user_a = $1 or user_b = $1)');
begin
  if me is null then raise exception 'not_authenticated'; end if;

  begin
    select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
                              'provider', u.raw_app_meta_data->>'provider')
      into acct from auth.users u where u.id = me;
  exception when others then acct := jsonb_build_object('id', me);
  end;

  for t in
    select n.nspname as sch, c.relname as tbl, c.oid
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname in ('public','livfolio','moapet','resume_archive') and c.relkind in ('r','p')
       and c.relname not like '\_bk\_%' and c.relname not like 'pg\_%'
     order by 1, 2
  loop
    key := t.sch || '.' || t.tbl;
    if key = any(ex_names) then excl := excl || jsonb_build_object(key, '운영자 설정·타인 정보'); continue; end if;
    select coalesce(array_agg(a.attname::text), '{}') into cols from pg_attribute a where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped;
    filt := sp->>key;
    if filt is null then
      own := array(select x from unnest(cols) x where x = any(array['user_id','owner_id','author_id','created_by','host_id','requester_id','member_id','from_user','to_user','target_user','actor_id','uid','profile_user_id']));
      if coalesce(array_length(own,1),0) = 0 then unm := unm || to_jsonb(key); continue; end if;
      filt := array_to_string(array(select format('(%I)::text = $1::text', x) from unnest(own) x), ' or ');
    end if;
    begin
      execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from (select * from %I.%I where %s) t', t.sch, t.tbl, replace(filt, '$1', '$1')) into jrows using me;
      tabs := tabs || jsonb_build_object(key, jrows);
    exception when others then
      warns := warns || jsonb_build_object('table', key, 'note', '조회 실패 — ' || sqlerrm);
    end;
  end loop;

  begin
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''bucket'', bucket_id, ''path'', name, ''size'', (metadata->>''size'')::bigint, ''created_at'', created_at)), ''[]''::jsonb) from storage.objects where owner::text = $1::text' into files using me;
  exception when others then
    begin
      execute 'select coalesce(jsonb_agg(jsonb_build_object(''bucket'', bucket_id, ''path'', name, ''size'', (metadata->>''size'')::bigint, ''created_at'', created_at)), ''[]''::jsonb) from storage.objects where owner_id = $1::text' into files using me::text;
    exception when others then warns := warns || jsonb_build_object('table', 'storage.objects', 'note', '파일 목록 조회 실패 — ' || sqlerrm);
    end;
  end;

  return jsonb_build_object('app','datasmith-complete','version',1,'exported_at', to_char(now(),'YYYY-MM-DD"T"HH24:MI:SS'),
    'account', acct, 'tables', tabs, 'storage_files', files,
    'meta', jsonb_build_object('excluded', excl, 'unmapped', unm, 'warnings', warns,
      'note', '파일(사진 등)은 JSON 에 담기지 않고 목록만 담깁니다. unmapped 는 내 것인지 연결할 수 없어 담지 않은 테이블입니다.'));
end $$;
revoke all on function public.ds_export_complete() from public;
grant execute on function public.ds_export_complete() to authenticated;
