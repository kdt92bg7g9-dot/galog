-- ============================================================
-- [000-master part 3/3] 단일 마스터 3분할 — SQL Editor용
--   · part2 실행 직후에 이어서 실행합니다. 이 파트가 마지막입니다.
-- ============================================================

-- ============================================================
-- [INTEGRATED BACKUP] 세 서비스 통합 백업 · 복원 (v4)
-- ============================================================
begin;
create or replace function public.export_all_my_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  out jsonb := jsonb_build_object('app', 'livera-integrated', 'version', 1, 'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  out := out || jsonb_build_object('livfolio', jsonb_build_object(
    'profiles', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.profiles where id = me) t),
    'user_prefs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.user_prefs where user_id = me) t),
    'account_sync_state', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.account_sync_state where user_id = me) t),
    'research_usage', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.research_usage where user_id = me) t),
    'workspaces', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.workspaces where owner_id = me) t),
    'workspace_members', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.workspace_members where user_id = me) t),
    'assets', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.assets where owner_id = me) t),
    'disposals', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.disposals where owner_id = me) t),
    'transactions', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.transactions where owner_id = me) t),
    'evidence', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.evidence where owner_id = me) t),
    'xp_entries', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.xp_entries where owner_id = me) t),
    'audit_logs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.audit_logs where actor_id = me) t),
    'market_samples', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.market_samples where owner_id = me) t),
    'household_invites', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.household_invites where owner_id = me) t),
    'household_links', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.household_links where owner_id = me) t),
    'shared_items', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.shared_items where owner_id = me) t),
    'asset_comments', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.asset_comments where owner_id = me) t),
    'comment_notifications', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.comment_notifications where owner_id = me) t),
    'community_posts', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.community_posts where user_id = me) t),
    'community_replies', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.community_replies where user_id = me) t),
    'notifications', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.notifications where user_id = me) t)
  ));
  out := out || jsonb_build_object('moapet', jsonb_build_object(
    'profiles', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.profiles where id = me) t),
    'pets', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.pets where owner_id = me) t),
    'pet_members', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.pet_members where user_id = me) t),
    'feed_logs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.feed_logs where user_id = me) t),
    'walks', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.walks where user_id = me) t),
    'activities', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.activities where user_id = me) t),
    'vaccinations', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.vaccinations where user_id = me) t),
    'weights', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.weights where user_id = me) t),
    'ingredient_scans', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.ingredient_scans where user_id = me) t),
    'posts', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.posts where author_id = me) t),
    'post_answers', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.post_answers where author_id = me) t),
    'care_checks', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.care_checks where user_id = me) t),
    'pet_state', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.pet_state where pet_id in (select id from moapet.pets where owner_id = me)) t),
    'user_state', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.user_state where user_id = me) t)
  ));
  out := out || jsonb_build_object('resume_archive', jsonb_build_object(
    'profile', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.profile where (owner_id = me or owner_id is null)) t),
    'sections', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.sections where (owner_id = me or owner_id is null)) t),
    'items', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.items where (owner_id = me or owner_id is null)) t),
    'access_codes', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.access_codes where (owner_id = me or owner_id is null)) t),
    'access_logs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.access_logs where (owner_id = me or owner_id is null)) t),
    'info_requests', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.info_requests where (owner_id = me or owner_id is null)) t)
  ));
  return out;
end $$;
revoke all on function public.export_all_my_data() from public;
grant execute on function public.export_all_my_data() to authenticated;
create or replace function public.import_all_my_data(p_json jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  rep jsonb := '{}'::jsonb;
  arr jsonb; r jsonb; ok int; bad int; tbl record; secmap jsonb := '{}'::jsonb; rec record; old_key text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' is distinct from 'livera-integrated' then
    raise exception 'not a livera-integrated backup';
  end if;
  begin delete from moapet.user_state where user_id = me; exception when others then null; end;
  begin delete from moapet.pet_state where pet_id in (select id from moapet.pets where owner_id = me); exception when others then null; end;
  begin delete from moapet.care_checks where user_id = me; exception when others then null; end;
  begin delete from moapet.post_answers where author_id = me; exception when others then null; end;
  begin delete from moapet.posts where author_id = me; exception when others then null; end;
  begin delete from moapet.ingredient_scans where user_id = me; exception when others then null; end;
  begin delete from moapet.weights where user_id = me; exception when others then null; end;
  begin delete from moapet.vaccinations where user_id = me; exception when others then null; end;
  begin delete from moapet.activities where user_id = me; exception when others then null; end;
  begin delete from moapet.walks where user_id = me; exception when others then null; end;
  begin delete from moapet.feed_logs where user_id = me; exception when others then null; end;
  begin delete from moapet.pet_members where user_id = me; exception when others then null; end;
  begin delete from resume_archive.info_requests where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from resume_archive.access_logs where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from resume_archive.access_codes where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from resume_archive.items where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from livfolio.notifications where user_id = me; exception when others then null; end;
  begin delete from livfolio.community_replies where user_id = me; exception when others then null; end;
  begin delete from livfolio.community_posts where user_id = me; exception when others then null; end;
  begin delete from livfolio.comment_notifications where owner_id = me; exception when others then null; end;
  begin delete from livfolio.asset_comments where owner_id = me; exception when others then null; end;
  begin delete from livfolio.shared_items where owner_id = me; exception when others then null; end;
  begin delete from livfolio.household_links where owner_id = me; exception when others then null; end;
  begin delete from livfolio.household_invites where owner_id = me; exception when others then null; end;
  begin delete from livfolio.market_samples where owner_id = me; exception when others then null; end;
  begin delete from livfolio.audit_logs where actor_id = me; exception when others then null; end;
  begin delete from livfolio.xp_entries where owner_id = me; exception when others then null; end;
  begin delete from livfolio.evidence where owner_id = me; exception when others then null; end;
  begin delete from livfolio.transactions where owner_id = me; exception when others then null; end;
  begin delete from livfolio.disposals where owner_id = me; exception when others then null; end;
  begin delete from livfolio.assets where owner_id = me; exception when others then null; end;
  begin delete from livfolio.workspace_members where user_id = me; exception when others then null; end;
  begin delete from resume_archive.sections where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from resume_archive.profile where (owner_id = me or owner_id is null); exception when others then null; end;
  begin delete from moapet.pets where owner_id = me; exception when others then null; end;
  begin delete from moapet.profiles where id = me; exception when others then null; end;
  begin delete from livfolio.workspaces where owner_id = me; exception when others then null; end;
  begin delete from livfolio.research_usage where user_id = me; exception when others then null; end;
  begin delete from livfolio.account_sync_state where user_id = me; exception when others then null; end;
  begin delete from livfolio.user_prefs where user_id = me; exception when others then null; end;
  begin delete from livfolio.profiles where id = me; exception when others then null; end;
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'profiles', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'profiles', 'livfolio', 'profiles') using jsonb_set(r, '{id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.profiles.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.profiles.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'user_prefs', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'user_prefs', 'livfolio', 'user_prefs') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.user_prefs.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.user_prefs.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'account_sync_state', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'account_sync_state', 'livfolio', 'account_sync_state') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.account_sync_state.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.account_sync_state.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'research_usage', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'research_usage', 'livfolio', 'research_usage') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.research_usage.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.research_usage.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'workspaces', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'workspaces', 'livfolio', 'workspaces') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.workspaces.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.workspaces.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'profiles', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'profiles', 'moapet', 'profiles') using jsonb_set(r, '{id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.profiles.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.profiles.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'pets', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'pets', 'moapet', 'pets') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.pets.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.pets.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'profile', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.profile t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'profile', 'resume_archive', 'profile') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
    if ok >= 1 then exit; end if;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.profile.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.profile.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'sections', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      old_key := r->>'id';
      if (r->>'id') is not null and exists (select 1 from resume_archive.sections t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1) returning id', 'resume_archive', 'sections', 'resume_archive', 'sections') into rec using jsonb_set(r, '{owner_id}', to_jsonb(me));
      if old_key is not null then secmap := secmap || jsonb_build_object(old_key, to_jsonb(rec.id)); end if;
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.sections.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.sections.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'workspace_members', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'workspace_members', 'livfolio', 'workspace_members') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.workspace_members.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.workspace_members.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'assets', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'assets', 'livfolio', 'assets') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.assets.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.assets.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'disposals', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'disposals', 'livfolio', 'disposals') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.disposals.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.disposals.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'transactions', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'transactions', 'livfolio', 'transactions') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.transactions.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.transactions.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'evidence', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'evidence', 'livfolio', 'evidence') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.evidence.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.evidence.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'xp_entries', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'xp_entries', 'livfolio', 'xp_entries') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.xp_entries.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.xp_entries.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'audit_logs', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'audit_logs', 'livfolio', 'audit_logs') using jsonb_set(r, '{actor_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.audit_logs.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.audit_logs.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'market_samples', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'market_samples', 'livfolio', 'market_samples') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.market_samples.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.market_samples.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'household_invites', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'household_invites', 'livfolio', 'household_invites') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.household_invites.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.household_invites.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'household_links', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'household_links', 'livfolio', 'household_links') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.household_links.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.household_links.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'shared_items', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'shared_items', 'livfolio', 'shared_items') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.shared_items.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.shared_items.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'asset_comments', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'asset_comments', 'livfolio', 'asset_comments') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.asset_comments.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.asset_comments.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'comment_notifications', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'comment_notifications', 'livfolio', 'comment_notifications') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.comment_notifications.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.comment_notifications.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'community_posts', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'community_posts', 'livfolio', 'community_posts') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.community_posts.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.community_posts.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'community_replies', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'community_replies', 'livfolio', 'community_replies') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.community_replies.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.community_replies.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'livfolio'->'notifications', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'livfolio', 'notifications', 'livfolio', 'notifications') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{livfolio.notifications.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{livfolio.notifications.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'items', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.items t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'items', 'resume_archive', 'items') using jsonb_set(jsonb_set(r, '{owner_id}', to_jsonb(me)), '{section_id}', coalesce(secmap->(r->>'section_id'), r->'section_id'));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.items.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.items.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'access_codes', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.access_codes t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'access_codes', 'resume_archive', 'access_codes') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.access_codes.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.access_codes.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'access_logs', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.access_logs t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'access_logs', 'resume_archive', 'access_logs') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.access_logs.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.access_logs.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'resume_archive'->'info_requests', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      if (r->>'id') is not null and exists (select 1 from resume_archive.info_requests t where t.id::text = r->>'id') then r := r - 'id'; end if;
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'resume_archive', 'info_requests', 'resume_archive', 'info_requests') using jsonb_set(r, '{owner_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{resume_archive.info_requests.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{resume_archive.info_requests.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'pet_members', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'pet_members', 'moapet', 'pet_members') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.pet_members.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.pet_members.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'feed_logs', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'feed_logs', 'moapet', 'feed_logs') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.feed_logs.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.feed_logs.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'walks', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'walks', 'moapet', 'walks') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.walks.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.walks.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'activities', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'activities', 'moapet', 'activities') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.activities.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.activities.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'vaccinations', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'vaccinations', 'moapet', 'vaccinations') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.vaccinations.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.vaccinations.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'weights', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'weights', 'moapet', 'weights') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.weights.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.weights.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'ingredient_scans', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'ingredient_scans', 'moapet', 'ingredient_scans') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.ingredient_scans.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.ingredient_scans.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'posts', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'posts', 'moapet', 'posts') using jsonb_set(r, '{author_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.posts.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.posts.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'post_answers', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'post_answers', 'moapet', 'post_answers') using jsonb_set(r, '{author_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.post_answers.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.post_answers.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'care_checks', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'care_checks', 'moapet', 'care_checks') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.care_checks.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.care_checks.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'pet_state', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'pet_state', 'moapet', 'pet_state') using r;
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.pet_state.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.pet_state.skipped}', to_jsonb(bad));
  ok := 0; bad := 0;
  arr := coalesce(p_json->'moapet'->'user_state', '[]'::jsonb);
  for r in select jsonb_array_elements(arr) loop
    begin
      execute format('insert into %I.%I select * from jsonb_populate_record(null::%I.%I, $1)', 'moapet', 'user_state', 'moapet', 'user_state') using jsonb_set(r, '{user_id}', to_jsonb(me));
      ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  rep := jsonb_set(rep, '{moapet.user_state.inserted}', to_jsonb(ok));
  rep := jsonb_set(rep, '{moapet.user_state.skipped}', to_jsonb(bad));
  -- [SEQ FIX v5] 시퀀스(serial) id 테이블: 복원 후 시퀀스를 최대 id로 재조정
  -- (uuid 테이블은 자동 건너뜀) → /datasmith-cv/고유id 링크 보존 + 신규 생성 충돌 방지
  for tbl in
    select 'resume_archive' sch, t.tbl, 'id' col from (values ('profile'),('sections'),('items'),('access_codes'),('access_logs'),('info_requests')) as t(tbl)
    union all
    select 'livfolio', t.tbl, 'id' from (values ('workspaces'),('assets'),('disposals'),('transactions'),('xp_entries'),('evidence'),('community_posts'),('community_replies'),('notifications'),('comment_notifications'),('asset_comments'),('shared_items'),('household_links'),('household_invites'),('audit_logs'),('market_samples')) as t(tbl)
    union all
    select 'moapet', t.tbl, 'id' from (values ('profiles'),('pets'),('pet_members'),('feed_logs'),('walks'),('activities'),('user_state')) as t(tbl)
  loop
    begin
      if pg_get_serial_sequence(format('%I.%I', tbl.sch, tbl.tbl), tbl.col) is not null then
        execute format('select setval(%L, coalesce((select max(%I) from %I.%I), 1))',
          pg_get_serial_sequence(format('%I.%I', tbl.sch, tbl.tbl), tbl.col), tbl.col, tbl.sch, tbl.tbl);
      end if;
    exception when others then null;
    end;
  end loop;
  return jsonb_build_object('ok', true, 'detail', rep);
end $$;
revoke all on function public.import_all_my_data(jsonb) from public;
grant execute on function public.import_all_my_data(jsonb) to authenticated;
commit;
notify pgrst, 'reload schema';

-- ============================================================
-- [RESUME OWNER BACKFILL v1] 2026-11-06 (000-master 편의 포함분)
-- ============================================================
-- ============================================================
-- [RESUME OWNER BACKFILL v1] 2026-11-06
-- 문제: resume_archive 테이블들의 owner_id 가 비어 있어
--       통합 백업(export_all_my_data)에서 레쥬메 데이터가 빈 배열로 나옴.
-- 해결: 1) 기존 NULL owner_id 행을 관리자 계정으로 일괄 등록
--       2) 이후 INSERT 시 owner_id 자동 채움 트리거 (비로그인 열람 요청도 관리자 소속으로)
-- 주의: 관리자 이메일이 바뀌면 아래 'itsgibum@gmail.com' 를 새 이메일로 바꿔 다시 실행.
-- ============================================================

create or replace function public.resume_set_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.owner_id := coalesce(
    new.owner_id,
    auth.uid(),
    (select id from auth.users where email = 'itsgibum@gmail.com' limit 1)
  );
  return new;
end $$;

do $$
declare uid uuid;
begin
  select id into uid from auth.users where email = 'itsgibum@gmail.com' limit 1;
  if uid is null then raise exception 'admin user not found (itsgibum@gmail.com)'; end if;
  update resume_archive.profile       set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.sections      set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.items         set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.access_codes  set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.access_logs   set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
  update resume_archive.info_requests set owner_id = uid where owner_id is null
       or owner_id in (select id from auth.users where email = 'gibum.hyun@glion.ch'); -- 구 fallback 소유분도 최고관리자로 이전(1회 후 no-op)
end $$;

drop trigger if exists trg_profile_owner on resume_archive.profile;
create trigger trg_profile_owner before insert on resume_archive.profile
  for each row execute function public.resume_set_owner();
drop trigger if exists trg_sections_owner on resume_archive.sections;
create trigger trg_sections_owner before insert on resume_archive.sections
  for each row execute function public.resume_set_owner();
drop trigger if exists trg_items_owner on resume_archive.items;
create trigger trg_items_owner before insert on resume_archive.items
  for each row execute function public.resume_set_owner();
drop trigger if exists trg_codes_owner on resume_archive.access_codes;
create trigger trg_codes_owner before insert on resume_archive.access_codes
  for each row execute function public.resume_set_owner();
drop trigger if exists trg_logs_owner on resume_archive.access_logs;
create trigger trg_logs_owner before insert on resume_archive.access_logs
  for each row execute function public.resume_set_owner();
drop trigger if exists trq_requests_owner on resume_archive.info_requests;
create trigger trq_requests_owner before insert on resume_archive.info_requests
  for each row execute function public.resume_set_owner();

notify pgrst, 'reload schema';


-- =====================================================================
-- [v1.9.0 추가분] 아래는 sql/940-favorites-notifications.sql 과 동일합니다 —
-- 000 하나만 실행해도 940 내용이 적용되도록 파일 끝에 함께 넣습니다.
-- =====================================================================

-- =====================================================================
-- DATASMITH 940 — 즐겨찾기 · 통합 알림 고도화 (v1.9.0)
-- 사전 조건: 999-membership → 920-service-access-rls → 930-os 적용된 프로젝트.
-- 멱등 — 여러 번 실행해도 안전합니다.
-- 기존 테이블·RLS·데이터를 삭제·초기화하지 않습니다 (추가와 치환(create or replace)만).
-- =====================================================================

-- 1) 알림 테이블 확장: 알림 유형 + 이벤트 중복 방지 키 ------------------
alter table public.livera_notifications add column if not exists notification_type text not null default 'event';
alter table public.livera_notifications add column if not exists dedupe_key text;
create unique index if not exists notif_user_dedupe_uq
  on public.livera_notifications(user_id, dedupe_key) where dedupe_key is not null;

-- 2) 서비스 → OS 알림 푸시 RPC (본인 알림만 — RLS + invoker) -----------
create or replace function public.push_service_notification(
  p_svc text, p_type text, p_title text, p_body text, p_href text, p_dedupe text, p_important boolean default false)
returns void
language plpgsql security invoker set search_path = public as $$
begin
  if p_title is null or p_title = '' then raise exception 'INVALID_NOTIFICATION'; end if;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (auth.uid(), coalesce(nullif(p_svc,''), 'os'), coalesce(nullif(p_type,''), 'event'),
          p_title, coalesce(p_body,''), coalesce(nullif(p_href,''), '/'), coalesce(p_important, false), nullif(p_dedupe, ''))
  on conflict do nothing;   -- 같은 이벤트(같은 사용자 + 같은 중복 키)는 두 번 만들지 않습니다
end $$;
revoke all on function public.push_service_notification(text,text,text,text,text,text,boolean) from public;
grant execute on function public.push_service_notification(text,text,text,text,text,text,boolean) to authenticated;

-- 3) 기존 알림 트리거에 중복 방지 키 부여 (동작 로직은 그대로) ----------
create or replace function public.os_notify_entitlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text;
begin
  select case new.service_key when 'livfolio' then 'LIVFOLIO' when 'moapet' then 'MOAPET'
         when 'resume' then 'RÉSUMÉ ARCHIVE' else new.service_key end into lbl;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, new.service_key, 'entitlement',
    lbl || ' 이용 권한이 추가되었습니다.',
    case new.source when 'free7' then '7일 무료 체험이 시작되었습니다.'
                    when 'admin' then '운영자가 이용 권한을 부여했습니다.'
                    else '이용 권한이 활성화되었습니다.' end
    || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
    '/', new.source = 'admin',
    'svc:' || new.user_id || ':' || new.service_key || ':' || coalesce(new.source, 'x'))
  on conflict do nothing;
  return new;
end $$;

create or replace function public.os_notify_membership_upd() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text; st text;
begin
  if new.tier is not distinct from old.tier and new.status is not distinct from old.status then return new; end if;
  lbl := case new.tier when 'free' then 'Free' when 'plus' then 'Plus' when 'premium' then 'Premium'
         when 'elite' then 'Elite' else coalesce(new.tier, '-') end;
  st := case new.status when 'active' then '활성' when 'grandfathered' then '기존 이용자'
        when 'revoked' then '권한 회수' when 'canceled' then '해지' else coalesce(new.status, '-') end;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, 'os', 'membership',
    '멤버십 등급이 ' || lbl || ' (' || st || ') 상태로 변경되었습니다.',
    '계정 페이지에서 상세 내용을 확인할 수 있습니다.', '/account.html', true,
    'mem:' || new.user_id || ':' || coalesce(new.tier, '-') || ':' || coalesce(new.status, '-'))
  on conflict do nothing;
  return new;
end $$;

create or replace function public.os_notify_membership_ins() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, 'os', 'welcome', 'DATASMITH에 가입하신 것을 환영합니다.',
    '홈 화면에서 세 개의 서비스를 확인해 보세요.', '/', false, 'welcome:' || new.user_id)
  on conflict do nothing;
  return new;
end $$;

-- 4) 통합 JSON 백업에 OS 데이터(즐겨찾기·알림) 추가 --------------------
-- 원본(000) 로직을 그대로 유지하고 'os' 키만 추가합니다.
create or replace function public.export_all_my_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  out jsonb := jsonb_build_object('app', 'livera-integrated', 'version', 1, 'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  out := out || jsonb_build_object('livfolio', jsonb_build_object(
    'profiles', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.profiles where id = me) t),
    'user_prefs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.user_prefs where user_id = me) t),
    'account_sync_state', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.account_sync_state where user_id = me) t),
    'research_usage', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.research_usage where user_id = me) t),
    'workspaces', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.workspaces where owner_id = me) t),
    'workspace_members', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.workspace_members where user_id = me) t),
    'assets', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.assets where owner_id = me) t),
    'disposals', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.disposals where owner_id = me) t),
    'transactions', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.transactions where owner_id = me) t),
    'evidence', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.evidence where owner_id = me) t),
    'xp_entries', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.xp_entries where owner_id = me) t),
    'audit_logs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.audit_logs where actor_id = me) t),
    'market_samples', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.market_samples where owner_id = me) t),
    'household_invites', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.household_invites where owner_id = me) t),
    'household_links', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.household_links where user_id = me) t),
    'shared_items', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.shared_items where owner_id = me) t),
    'asset_comments', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.asset_comments where owner_id = me) t),
    'comment_notifications', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.comment_notifications where owner_id = me) t),
    'community_posts', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.community_posts where user_id = me) t),
    'community_replies', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.community_replies where user_id = me) t),
    'notifications', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from livfolio.notifications where user_id = me) t)
  ));
  out := out || jsonb_build_object('moapet', jsonb_build_object(
    'profiles', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.profiles where id = me) t),
    'pets', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.pets where owner_id = me) t),
    'pet_members', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.pet_members where user_id = me) t),
    'feed_logs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.feed_logs where user_id = me) t),
    'walks', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.walks where user_id = me) t),
    'activities', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.activities where user_id = me) t),
    'vaccinations', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.vaccinations where user_id = me) t),
    'weights', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.weights where user_id = me) t),
    'ingredient_scans', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.ingredient_scans where user_id = me) t),
    'posts', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.posts where author_id = me) t),
    'post_answers', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.post_answers where author_id = me) t),
    'care_checks', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.care_checks where user_id = me) t),
    'pet_state', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.pet_state where pet_id in (select id from moapet.pets where owner_id = me)) t),
    'user_state', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from moapet.user_state where user_id = me) t)
  ));
  out := out || jsonb_build_object('resume_archive', jsonb_build_object(
    'profile', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.profile where (owner_id = me or owner_id is null)) t),
    'sections', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.sections where (owner_id = me or owner_id is null)) t),
    'items', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.items where (owner_id = me or owner_id is null)) t),
    'access_codes', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.access_codes where (owner_id = me or owner_id is null)) t),
    'access_logs', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.access_logs where (owner_id = me or owner_id is null)) t),
    'info_requests', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select * from resume_archive.info_requests where (owner_id = me or owner_id is null)) t)
  ));
  out := out || jsonb_build_object('os', jsonb_build_object(
    'prefs', (select prefs from public.livera_user_prefs where user_id = me),
    'notifications', (select coalesce(jsonb_agg(t), '[]'::jsonb) from (select id, user_id, svc, notification_type, title, body, href, important, read_at, created_at, dedupe_key from public.livera_notifications where user_id = me) t)
  ));
  return out;
end $$;
revoke all on function public.export_all_my_data() from public;
grant execute on function public.export_all_my_data() to authenticated;

-- 5) 복원 — OS 부분 전용 (기존 import_all_my_data 는 그대로, ID 보존 + 중복 무시)
create or replace function public.import_os_data(p_os jsonb)
returns jsonb
language plpgsql security invoker set search_path = public as $$
declare
  me uuid := auth.uid();
  r jsonb; ok int := 0; bad int := 0; skipped int := 0;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_os is null then return jsonb_build_object('prefs', false, 'notifications_ok', 0, 'notifications_bad', 0, 'notifications_skipped', 0); end if;
  if (p_os ? 'prefs') and jsonb_typeof(p_os->'prefs') = 'object' then
    insert into public.livera_user_prefs(user_id, prefs) values (me, p_os->'prefs')
    on conflict (user_id) do update set prefs = excluded.prefs, updated_at = now();
  end if;
  if (p_os ? 'notifications') and jsonb_typeof(p_os->'notifications') = 'array' then
    for r in select * from jsonb_array_elements(p_os->'notifications') loop
      begin
        if r->>'title' is null or r->>'title' = '' then skipped := skipped + 1; continue; end if;
        insert into public.livera_notifications(id, user_id, svc, notification_type, title, body, href, important, read_at, created_at, dedupe_key)
        values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, coalesce(nullif(r->>'svc',''), 'os'),
                coalesce(nullif(r->>'notification_type',''), 'event'), r->>'title', coalesce(r->>'body',''),
                coalesce(nullif(r->>'href',''), '/'), coalesce((r->>'important')::boolean, false),
                (r->>'read_at')::timestamptz, coalesce((r->>'created_at')::timestamptz, now()), r->>'dedupe_key')
        on conflict do nothing;   -- 같은 ID·같은 중복 키는 무시 — 복원해도 중복 알림이 생기지 않습니다
        ok := ok + 1;
      exception when others then bad := bad + 1;
      end;
    end loop;
  end if;
  return jsonb_build_object('prefs', (p_os ? 'prefs'), 'notifications_ok', ok, 'notifications_bad', bad, 'notifications_skipped', skipped);
end $$;


-- ============================================================
-- [950] MOAPET 함께 쓰기 — 연결된 공동 보호자가 반려동물 기록을 조회하도록 수정
--   · 데이터(테이블·행)는 전혀 변경하지 않습니다 — 함수 생성만 포함되어 즉시 실행·재실행 안전.
--   · 기존 RLS 정책을 바꾸지 않습니다 — user_state 는 본인 것만, 나머지 테이블은 기존 is_member 기준 유지.
--   · household_owner_state(): 내가 공동 보호자(pet_members)로 연결된 반려동물의
--     주 보호자가 저장한 최신 상태 스냅샷(payload)을 반환합니다. 연결이 없으면 null.
--   · 롤백: drop function moapet.household_owner_state();
-- ============================================================
create or replace function moapet.household_owner_state()
returns jsonb
language plpgsql
security definer
set search_path = moapet
as $$
declare
  _owner uuid;
  _name text;
  _payload jsonb;
  _updated timestamptz;
begin
  if auth.uid() is null then
    return null;
  end if;
  select p.owner_id, coalesce(pr.display_name, '공동 보호자')
    into _owner, _name
    from moapet.pet_members m
    join moapet.pets p on p.id = m.pet_id
    left join moapet.profiles pr on pr.id = p.owner_id
   where m.user_id = auth.uid()
   order by p.created_at asc
   limit 1;
  if _owner is null then
    return null;
  end if;
  select payload, updated_at into _payload, _updated
    from moapet.user_state
   where user_id = _owner
   order by updated_at desc
   limit 1;
  return jsonb_build_object(
    'owner_id', _owner,
    'owner_name', _name,
    'updated_at', _updated,
    'payload', _payload
  );
end $$;

grant execute on function moapet.household_owner_state() to authenticated;


-- ============================================================
-- [통합] 개별 마이그레이션(999 -> 920)을 의존성 순서로 통합한 구간.
--   · 900 은 일회성 데이터 이행이라 여기에 넣지 않음 (sql/900-... 별도 유지).
--   · 이 파일 전체는 여러 번 실행해도 안전(멱등)합니다.
-- ============================================================

-- =====================================================================
-- DATASMITH 통합 멤버십 v3 — Redeem Code + 관리자 직접 권한 부여  (999-membership.sql)
-- · 실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
-- · 주의: 900-migrate는 실행하지 않습니다. 이 파일만 실행하면 됩니다.
-- · 결제 연동 없음 — 유료 멤버십은 Redeem Code 검증으로만 활성화됩니다.
-- · 기존 테이블·RLS·인증 구조는 변경하지 않습니다 (추가만 함).
-- =====================================================================

-- 0) 관리자 판별 (서버·RLS에서 사용 — 프론트 이메일 비교만으로는 부족) --
create or replace function public.livera_is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(auth.jwt()->>'email','') = 'itsgibum@gmail.com' $$;

-- 1) 멤버십 (계정당 1행) -------------------------------------------------
create table if not exists public.livera_memberships(
  user_id                uuid primary key references auth.users(id) on delete cascade,
  tier                   text not null default 'free'
                         check (tier in ('free','plus','premium','elite')),
  status                 text not null default 'active'
                         check (status in ('active','grandfathered','canceled','past_due')),
  billing_cycle          text check (billing_cycle in ('month','year')),
  stripe_customer_id     text,
  current_period_end     timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

-- 2) 서비스 이용 권한 (계정×서비스당 1행) --------------------------------
--    source: 'membership'(코드 활성화) | 'free7'(7일 무료 체험)
--    expires_at: null이면 멤버십이 유지되는 동안 무기한
create table if not exists public.livera_entitlements(
  user_id     uuid not null references auth.users(id) on delete cascade,
  service_key text not null check (service_key in ('livfolio','moapet','resume')),
  source      text not null default 'membership',
  expires_at  timestamptz,
  created_at  timestamptz not null default now(),
  primary key (user_id, service_key)
);

-- 3) 7일 무료 혜택 사용 이력 (계정당 1회 보장) ---------------------------
create table if not exists public.livera_free_used(
  user_id  uuid primary key references auth.users(id) on delete cascade,
  used_at  timestamptz not null default now()
);

-- 4) Redeem Code --------------------------------------------------------
create table if not exists public.livera_redeem_codes(
  id            uuid primary key default gen_random_uuid(),
  code          text unique not null,
  tier          text not null check (tier in ('plus','premium','elite')),
  max_uses      int  not null default 1 check (max_uses >= 1),
  used_count    int  not null default 0,
  duration_days int  check (duration_days is null or duration_days >= 1), -- null = 기간 무제한
  expires_at    timestamptz,                                              -- 코드 사용 가능 기한
  status        text not null default 'active' check (status in ('active','revoked')),
  note          text,
  created_by    uuid,
  created_at    timestamptz not null default now()
);

-- 5) 코드 사용 내역 ------------------------------------------------------
create table if not exists public.livera_redeem_uses(
  id        uuid primary key default gen_random_uuid(),
  code_id   uuid not null references public.livera_redeem_codes(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  tier      text not null,
  services  jsonb not null default '[]'::jsonb,
  used_at   timestamptz not null default now()
);

-- 6) RLS ----------------------------------------------------------------
alter table public.livera_memberships   enable row level security;
alter table public.livera_entitlements  enable row level security;
alter table public.livera_free_used     enable row level security;
alter table public.livera_redeem_codes  enable row level security;
alter table public.livera_redeem_uses   enable row level security;

do $$ begin
  drop policy if exists "mship_read_own" on public.livera_memberships;
  create policy "mship_read_own" on public.livera_memberships
    for select using (auth.uid() = user_id);

  drop policy if exists "ent_read_own" on public.livera_entitlements;
  create policy "ent_read_own" on public.livera_entitlements
    for select using (auth.uid() = user_id);

  drop policy if exists "freeu_read_own" on public.livera_free_used;
  create policy "freeu_read_own" on public.livera_free_used
    for select using (auth.uid() = user_id);

  -- 코드·사용내역: 관리자 계정(itsgibum@gmail.com)만 서버에서 접근 허용
  drop policy if exists "codes_admin_all" on public.livera_redeem_codes;
  create policy "codes_admin_all" on public.livera_redeem_codes
    for all using (public.livera_is_admin()) with check (public.livera_is_admin());

  drop policy if exists "uses_admin_read" on public.livera_redeem_uses;
  create policy "uses_admin_read" on public.livera_redeem_uses
    for select using (public.livera_is_admin());
end $$;

-- 7) 기존 계정 그랜드파더 (전체 이용) -----------------------------------
--    ※ 원하시면 이 블록을 빼고 실행한 뒤 각 계정 등급을 직접 지정하세요.
insert into public.livera_memberships(user_id, tier, status)
select id, 'elite', 'grandfathered' from auth.users
where not exists (select 1 from public.livera_memberships m where m.user_id = auth.users.id)
on conflict (user_id) do nothing;

-- 8) RPC : 내 멤버십 / 내 권한 / 접근 가능 여부 -------------------------
create or replace function public.my_membership()
returns json language sql stable security invoker set search_path = public as $$
  select to_json(m) from public.livera_memberships m where m.user_id = auth.uid();
$$;

create or replace function public.my_entitlements()
returns table(service_key text, source text, expires_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select e.service_key, e.source, e.expires_at
  from public.livera_entitlements e
  where e.user_id = auth.uid()
    and (e.expires_at is null or e.expires_at > now());
$$;

create or replace function public.has_service_access(p_service text)
returns boolean language plpgsql stable security invoker set search_path = public as $$
declare m public.livera_memberships%rowtype;
begin
  if p_service not in ('livfolio','moapet','resume') then return false; end if;
  select * into m from public.livera_memberships where user_id = auth.uid();
  if found and m.tier = 'elite' and m.status in ('active','grandfathered') then
    return true;
  end if;
  return exists (
    select 1 from public.livera_entitlements e
    where e.user_id = auth.uid()
      and e.service_key = p_service
      and (e.expires_at is null or e.expires_at > now())
  );
end $$;

-- 9) RPC : 7일 무료 체험 시작 (계정당 1회, 168시간 정확히 저장) ---------
create or replace function public.start_free_trial(p_service text)
returns json language plpgsql security invoker set search_path = public as $$
declare
  uid uuid := auth.uid();
  exp timestamptz;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if p_service not in ('livfolio','moapet','resume') then
    raise exception 'INVALID_SERVICE';
  end if;
  if exists (select 1 from public.livera_memberships m
             where m.user_id = uid and m.tier in ('plus','premium','elite')
               and m.status in ('active','grandfathered')) then
    raise exception 'MEMBERSHIP_EXISTS';
  end if;
  if exists (select 1 from public.livera_free_used f where f.user_id = uid) then
    raise exception 'FREE_ALREADY_USED';
  end if;
  insert into public.livera_free_used(user_id) values (uid);
  insert into public.livera_entitlements(user_id, service_key, source, expires_at)
  values (uid, p_service, 'free7', now() + interval '7 days')
  on conflict (user_id, service_key) do update
    set source = 'free7', expires_at = now() + interval '7 days'
    where public.livera_entitlements.source = 'free7';
  insert into public.livera_memberships(user_id, tier, status)
  values (uid, 'free', 'active')
  on conflict (user_id) do update set tier = 'free', updated_at = now()
    where public.livera_memberships.tier = 'free';
  select expires_at into exp from public.livera_entitlements
  where user_id = uid and service_key = p_service;
  return json_build_object('service_key', p_service, 'expires_at', exp);
end $$;

-- 10) RPC : Redeem Code 검증·활성화 (서버 전용, 원자적 처리) ------------
create or replace function public.redeem_code(p_code text, p_services text[])
returns json language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  c   public.livera_redeem_codes%rowtype;
  svc text[] := '{}';
  s   text;
  exp timestamptz;
  need int;
  have int;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if p_code is null or length(btrim(p_code)) < 8 then raise exception 'CODE_INVALID'; end if;

  -- 원자성: 행 잠금 후 모든 조건 판정 → 동시 사용 초과 방지
  select * into c from public.livera_redeem_codes
  where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'CODE_INVALID'; end if;
  if c.status <> 'active' then raise exception 'CODE_INVALID'; end if;
  if c.expires_at is not null and c.expires_at < now() then raise exception 'CODE_EXPIRED'; end if;
  if c.used_count >= c.max_uses then raise exception 'CODE_USED_UP'; end if;
  if exists (select 1 from public.livera_redeem_uses u
             where u.code_id = c.id and u.user_id = uid) then
    raise exception 'CODE_ALREADY_USED';
  end if;

  if c.tier = 'elite' then
    svc := array['livfolio','moapet','resume'];
  else
    need := case when c.tier = 'plus' then 1 else 2 end;
    if p_services is null then raise exception 'SERVICE_SELECT_REQUIRED'; end if;
    foreach s in array p_services loop
      if s not in ('livfolio','moapet','resume') then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
    have := coalesce(array_length(svc, 1), 0);
    if have <> need then raise exception 'SERVICE_COUNT_%', upper(c.tier); end if;
  end if;

  update public.livera_redeem_codes set used_count = used_count + 1 where id = c.id;
  insert into public.livera_redeem_uses(code_id, user_id, tier, services)
  values (c.id, uid, c.tier, to_json(svc));

  exp := case when c.duration_days is null then null
              else now() + make_interval(days => c.duration_days) end;

  foreach s in array svc loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at)
    values (uid, s, 'membership', exp)
    on conflict (user_id, service_key) do update
      set source = 'membership',
          expires_at = case
            when public.livera_entitlements.expires_at is null then null
            when exp is null then null
            else greatest(public.livera_entitlements.expires_at, exp) end;
  end loop;

  insert into public.livera_memberships(user_id, tier, status)
  values (uid, c.tier, 'active')
  on conflict (user_id) do update
    set tier = case
          when public.livera_memberships.status = 'grandfathered' then public.livera_memberships.tier
          when public.livera_memberships.tier = 'elite' then 'elite'
          else excluded.tier end,
        status = 'active',
        updated_at = now();

  return json_build_object('tier', c.tier, 'services', to_json(svc), 'expires_at', exp);
end $$;

-- 11) RPC : 관리자 — 코드 생성 (관리자 계정 전용, 서버 검증) ------------
create or replace function public.admin_create_code(
  p_code text, p_tier text, p_max_uses int default 1,
  p_duration_days int default null, p_expires_at timestamptz default null,
  p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare newid uuid;
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_tier not in ('plus','premium','elite') then raise exception 'INVALID_TIER'; end if;
  if p_code is null or length(btrim(p_code)) < 12 then raise exception 'INVALID_CODE_FORMAT'; end if;
  if p_max_uses is null or p_max_uses < 1 then raise exception 'INVALID_MAX_USES'; end if;
  begin
    insert into public.livera_redeem_codes(code, tier, max_uses, duration_days, expires_at, note, created_by)
    values (upper(btrim(p_code)), p_tier, p_max_uses, p_duration_days, p_expires_at, p_note, auth.uid())
    returning id into newid;
  exception when unique_violation then
    raise exception 'DUPLICATE_CODE';
  end;
  return json_build_object('id', newid, 'code', upper(btrim(p_code)));
end $$;

-- 12) RPC : 관리자 — 코드 상태 변경 / 삭제 ------------------------------
create or replace function public.admin_set_code_status(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_status not in ('active','revoked') then raise exception 'INVALID_STATUS'; end if;
  update public.livera_redeem_codes set status = p_status where id = p_id;
end $$;

create or replace function public.admin_delete_code(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  delete from public.livera_redeem_codes where id = p_id;
end $$;

-- 13) RPC : 관리자 — 코드 목록 + 사용 내역 + 통계 -----------------------
create or replace function public.admin_list_codes()
returns json language sql stable security invoker set search_path = public as $$
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json)
  from (
    select c.id, c.code, c.tier, c.max_uses, c.used_count, c.duration_days,
           c.expires_at, c.status, c.note, c.created_at,
           (select count(*) from public.livera_redeem_uses u where u.code_id = c.id) as use_records,
           (select coalesce(json_agg(json_build_object(
                     'email', au.email, 'used_at', u.used_at, 'services', u.services)
                     order by u.used_at desc), '[]'::json)
              from public.livera_redeem_uses u
              join auth.users au on au.id = u.user_id
             where u.code_id = c.id) as users
    from public.livera_redeem_codes c
  ) x;
$$;

-- =====================================================================
-- 14) v3 : 관리자 직접 권한 부여 — Redeem Code와 동일한 멤버십 체계 사용
--     · 출처 구분: entitlements.source = 'membership'(코드) | 'admin_grant'(직접) | 'free7'
--     · 모든 변경은 RPC(서버)에서만 가능 — 관리자 이메일을 서버에서 재검증
--     · 기존 계정·데이터는 삭제하지 않음 (권한 회수 시 멤버십 상태만 변경)
-- =====================================================================

-- 14-1) 기존 테이블에 컬럼 추가 (기존 데이터 유지)
alter table public.livera_memberships  add column if not exists source      text;
alter table public.livera_memberships  add column if not exists admin_email text;
alter table public.livera_memberships  add column if not exists note        text;
alter table public.livera_memberships  add column if not exists started_at  timestamptz;
alter table public.livera_entitlements add column if not exists admin_email text;
alter table public.livera_entitlements add column if not exists note        text;

-- 기존 행 출처 표기 (그랜드파더 / 코드 활성화)
update public.livera_memberships
   set source = case when status = 'grandfathered' then 'grandfathered' else 'redeem_code' end
 where source is null;
update public.livera_memberships set started_at = created_at where started_at is null;

-- 멤버십 상태에 'revoked'(관리자 회수) 허용
alter table public.livera_memberships drop constraint if exists livera_memberships_status_check;
alter table public.livera_memberships add constraint livera_memberships_status_check
  check (status in ('active','grandfathered','canceled','past_due','revoked'));

-- 14-2) 권한 변경 이력 (감사 로그) — 관리자만 조회 가능, 기록은 RPC에서만 발생
create table if not exists public.livera_admin_grants(
  id             uuid primary key default gen_random_uuid(),
  target_user    uuid not null references auth.users(id) on delete cascade,
  action         text not null check (action in ('grant','change','extend','revoke')),
  before_tier    text, before_services text[], before_expires timestamptz, before_status text,
  after_tier     text, after_services  text[], after_expires  timestamptz, after_status  text,
  reason         text,
  note           text,
  admin_email    text not null,
  created_at     timestamptz not null default now()
);
alter table public.livera_admin_grants enable row level security;
do $$ begin
  drop policy if exists "grants_admin_read" on public.livera_admin_grants;
  create policy "grants_admin_read" on public.livera_admin_grants
    for select using (public.livera_is_admin());
end $$;

-- 14-3) my_membership 응답에서 관리자 메모·이메일 제외 (개인 정보 최소 노출)
create or replace function public.my_membership()
returns json language sql stable security invoker set search_path = public as $$
  select json_build_object(
    'tier', m.tier, 'status', m.status, 'source', m.source,
    'started_at', m.started_at, 'current_period_end', m.current_period_end,
    'created_at', m.created_at)
    from public.livera_memberships m where m.user_id = auth.uid();
$$;

-- 14-4) admin_list_codes 를 security definer 로 보정 (auth.users 조회 권한 문제 예방)
create or replace function public.admin_list_codes()
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.created_at desc), '[]'::json)
  from (
    select c.id, c.code, c.tier, c.max_uses, c.used_count, c.duration_days,
           c.expires_at, c.status, c.note, c.created_at,
           (select count(*) from public.livera_redeem_uses u where u.code_id = c.id) as use_records,
           (select coalesce(json_agg(json_build_object(
                     'email', au.email, 'used_at', u.used_at, 'services', u.services)
                     order by u.used_at desc), '[]'::json)
              from public.livera_redeem_uses u
              join auth.users au on au.id = u.user_id
             where u.code_id = c.id) as users
    from public.livera_redeem_codes c
  ) x;
$$;

-- 14-5) RPC : 관리자 — 회원 검색 (이메일/회원 ID, 보안 정의자로 auth.users 조회)
create or replace function public.admin_search_members(p_query text default null)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(x order by x.email), '[]'::json)
  from (
    select au.id, au.email, au.created_at,
           m.tier, m.status, m.source, m.started_at,
           (select coalesce(json_agg(json_build_object(
                      'service_key', e.service_key, 'source', e.source,
                      'expires_at', e.expires_at) order by e.service_key), '[]'::json)
               from public.livera_entitlements e
              where e.user_id = au.id
                and (e.expires_at is null or e.expires_at > now())) as services
      from auth.users au
      left join public.livera_memberships m on m.user_id = au.id
     where p_query is null or btrim(p_query) = ''
        or au.email ilike '%' || btrim(p_query) || '%'
        or au.id::text ilike '%' || btrim(p_query) || '%'
     limit 25
  ) x;
$$;

-- 14-6) RPC : 관리자 — 회원 상세 (현재 권한 + 변경 이력)
create or replace function public.admin_member_detail(p_user uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'membership', (select to_json(m) from public.livera_memberships m where m.user_id = p_user),
    'services',   (select coalesce(json_agg(json_build_object(
                       'service_key', e.service_key, 'source', e.source,
                       'expires_at', e.expires_at, 'admin_email', e.admin_email)
                       order by e.service_key), '[]'::json)
                     from public.livera_entitlements e where e.user_id = p_user),
    'history',    (select coalesce(json_agg(g order by g.created_at desc), '[]'::json)
                     from public.livera_admin_grants g where g.target_user = p_user));
$$;

-- 14-7) RPC : 관리자 — 권한 직접 부여/변경/연장 (Redeem Code 없이 즉시 반영)
--      · 저장 시점 상태로 교체(관리자 지정이 최종 상태) — 등급과 별개 서비스 조정 가능
--      · Elite는 전체 3개, Free는 없음으로 강제 (Plus/Premium은 지정한 서비스 그대로)
create or replace function public.admin_set_membership(
  p_user uuid, p_tier text, p_services text[] default '{}',
  p_expires timestamptz default null, p_reason text default null, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  b_tier text; b_status text; b_exp timestamptz;
  b_svc text[] := '{}'; svc text[] := '{}'; s text; act text; had boolean;
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if not exists (select 1 from auth.users u where u.id = p_user) then raise exception 'USER_NOT_FOUND'; end if;
  if p_tier not in ('free','plus','premium','elite') then raise exception 'INVALID_TIER'; end if;
  if p_reason is null or length(btrim(p_reason)) < 2 then raise exception 'REASON_REQUIRED'; end if;

  if p_services is not null then
    foreach s in array p_services loop
      if s not in ('livfolio','moapet','resume') then raise exception 'INVALID_SERVICE'; end if;
      if not (s = any(svc)) then svc := array_append(svc, s); end if;
    end loop;
  end if;
  if p_tier = 'elite' then svc := array['livfolio','moapet','resume']; end if;
  if p_tier = 'free'  then svc := '{}'::text[]; end if;
  select coalesce(array_agg(x order by x), '{}'::text[]) into svc from unnest(svc) x;

  select m.tier, m.status, m.current_period_end into b_tier, b_status, b_exp
    from public.livera_memberships m where m.user_id = p_user;
  had := found;
  select coalesce(array_agg(e.service_key order by e.service_key), '{}'::text[]) into b_svc
    from public.livera_entitlements e
   where e.user_id = p_user and (e.expires_at is null or e.expires_at > now());

  insert into public.livera_memberships(user_id, tier, status, source, admin_email, note, started_at)
  values (p_user, p_tier, 'active', 'admin_grant', auth.jwt()->>'email', p_note, now())
  on conflict (user_id) do update
    set tier = excluded.tier, status = 'active', source = 'admin_grant',
        admin_email = auth.jwt()->>'email', note = p_note,
        started_at = coalesce(public.livera_memberships.started_at, now()),
        updated_at = now();

  delete from public.livera_entitlements where user_id = p_user;
  foreach s in array svc loop
    insert into public.livera_entitlements(user_id, service_key, source, expires_at, admin_email, note)
    values (p_user, s, 'admin_grant', p_expires, auth.jwt()->>'email', p_note);
  end loop;

  act := case when not had then 'grant'
              when b_tier = p_tier and b_svc = svc
                   and (p_expires is null or b_exp is null or p_expires > b_exp) then 'extend'
              else 'change' end;

  insert into public.livera_admin_grants(target_user, action, before_tier, before_services, before_expires, before_status,
    after_tier, after_services, after_expires, after_status, reason, note, admin_email)
  values (p_user, act, b_tier, b_svc, b_exp, b_status, p_tier, svc, p_expires, 'active',
          btrim(p_reason), p_note, auth.jwt()->>'email');

  return json_build_object('tier', p_tier, 'services', to_json(svc), 'expires_at', p_expires, 'action', act);
end $$;

-- 14-8) RPC : 관리자 — 권한 회수 (계정·기존 데이터는 유지, 멤버십 상태만 해지)
create or replace function public.admin_revoke_membership(
  p_user uuid, p_reason text default null, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare
  b_tier text; b_status text; b_exp timestamptz; b_svc text[] := '{}';
begin
  if not public.livera_is_admin() then raise exception 'ADMIN_ONLY'; end if;
  if p_reason is null or length(btrim(p_reason)) < 2 then raise exception 'REASON_REQUIRED'; end if;
  if not exists (select 1 from public.livera_memberships where user_id = p_user)
     and not exists (select 1 from public.livera_entitlements where user_id = p_user) then
    raise exception 'MEMBERSHIP_NOT_FOUND';
  end if;
  select m.tier, m.status, m.current_period_end into b_tier, b_status, b_exp
    from public.livera_memberships m where m.user_id = p_user;
  select coalesce(array_agg(e.service_key order by e.service_key), '{}'::text[]) into b_svc
    from public.livera_entitlements e where e.user_id = p_user;

  update public.livera_memberships
     set status = 'revoked', admin_email = auth.jwt()->>'email', updated_at = now()
   where user_id = p_user;
  delete from public.livera_entitlements where user_id = p_user;

  insert into public.livera_admin_grants(target_user, action, before_tier, before_services, before_expires, before_status,
    after_tier, after_services, after_expires, after_status, reason, note, admin_email)
  values (p_user, 'revoke', b_tier, b_svc, b_exp, b_status, b_tier, '{}'::text[], null, 'revoked',
          btrim(p_reason), p_note, auth.jwt()->>'email');

  return json_build_object('status', 'revoked');
end $$;

-- DATASMITH 서비스별 접근 권한 RLS 강화 (920) ======================================
-- 관리자가 허용한 서비스의 데이터만 읽고 쓸 수 있도록 기존 RLS 정책을 교체합니다.
-- · 먼저 sql/999-membership.sql 을 실행해야 합니다 (has_service_access 함수 사용).
-- · 멱등: 몇 번을 다시 실행해도 동일한 결과입니다. 서비스 해제 시 데이터 접근이 즉시 차단됩니다.

-- ========== MOAPET (반려동물 라이프 · 케어 기록) ==========
drop policy if exists profiles_self on moapet.profiles;
create policy profiles_self on moapet.profiles for all to authenticated using ((id = auth.uid()) and public.has_service_access('moapet')) with check ((id = auth.uid()) and public.has_service_access('moapet'));
drop policy if exists pets_select on moapet.pets;
create policy pets_select on moapet.pets for select to authenticated using ((moapet.is_member(id)) and public.has_service_access('moapet'));
drop policy if exists pets_insert on moapet.pets;
create policy pets_insert on moapet.pets for insert to authenticated with check ((owner_id = auth.uid()) and public.has_service_access('moapet'));
drop policy if exists pets_update on moapet.pets;
create policy pets_update on moapet.pets for update to authenticated using ((moapet.is_member(id)) and public.has_service_access('moapet'));
drop policy if exists pets_delete on moapet.pets;
create policy pets_delete on moapet.pets for delete to authenticated using ((owner_id = auth.uid()) and public.has_service_access('moapet'));
drop policy if exists state_all on moapet.pet_state;
create policy state_all on moapet.pet_state for all to authenticated using ((moapet.is_member(pet_id)) and public.has_service_access('moapet')) with check ((moapet.is_member(pet_id)) and public.has_service_access('moapet'));
do $$ declare t text; begin
  foreach t in array array['feed_logs','walks','activities','vaccinations','weights','ingredient_scans','care_checks'] loop
    execute format('drop policy if exists %I_select on moapet.%I', t, t);
    execute format('create policy %I_select on moapet.%I for select to authenticated using (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_insert on moapet.%I', t, t);
    execute format('create policy %I_insert on moapet.%I for insert to authenticated with check (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_update on moapet.%I', t, t);
    execute format('create policy %I_update on moapet.%I for update to authenticated using (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
    execute format('drop policy if exists %I_delete on moapet.%I', t, t);
    execute format('create policy %I_delete on moapet.%I for delete to authenticated using (public.has_service_access(''moapet'') and moapet.is_member(pet_id))', t, t);
  end loop;
end $$;

-- ========== DATASMITH CV (경력 · 전문성 아카이브) ==========
drop policy if exists profile_owner on resume_archive.profile;
create policy profile_owner on resume_archive.profile for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists sections_owner on resume_archive.sections;
create policy sections_owner on resume_archive.sections for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists items_owner on resume_archive.items;
create policy items_owner on resume_archive.items for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists codes_owner on resume_archive.access_codes;
create policy codes_owner on resume_archive.access_codes for all to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin())
  with check (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());
drop policy if exists logs_owner on resume_archive.access_logs;
create policy logs_owner on resume_archive.access_logs for select to authenticated
  using (owner_id = auth.uid() and public.has_service_access('resume') or resume_archive.is_admin());

-- ========== DATASMITH Asset (개인 자산 · 가치 관리) ==========
drop policy if exists profiles_select_own on livfolio.profiles;
create policy profiles_select_own on livfolio.profiles for select using ((id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists profiles_update_own on livfolio.profiles;
create policy profiles_update_own on livfolio.profiles for update using ((id = auth.uid()) and public.has_service_access('livfolio')) with check ((id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists profiles_insert_own on livfolio.profiles;
create policy profiles_insert_own on livfolio.profiles for insert with check ((id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists workspaces_select on livfolio.workspaces;
create policy workspaces_select on livfolio.workspaces for select using ((owner_id = auth.uid() or livfolio.is_workspace_member(id)) and public.has_service_access('livfolio'));
drop policy if exists workspaces_insert on livfolio.workspaces;
create policy workspaces_insert on livfolio.workspaces for insert with check ((owner_id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists prefs_all on livfolio.user_prefs;
create policy prefs_all on livfolio.user_prefs for all using ((user_id = auth.uid()) and public.has_service_access('livfolio')) with check ((user_id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists xp_all on livfolio.xp_entries;
create policy xp_all on livfolio.xp_entries for all using ((owner_id = auth.uid()) and public.has_service_access('livfolio')) with check ((owner_id = auth.uid()) and public.has_service_access('livfolio'));
drop policy if exists audit_select_own on livfolio.audit_logs;
create policy audit_select_own on livfolio.audit_logs for select using ((actor_id = auth.uid()) and public.has_service_access('livfolio'));
do $$ declare t text; begin
  foreach t in array array['assets', 'disposals', 'transactions', 'evidence'] loop
    execute format('drop policy if exists %I_select on public.%I', t, t);
    execute format('create policy %I_select on public.%I for select using (public.has_service_access(''livfolio'') and livfolio.is_workspace_member(workspace_id))', t, t);
    execute format('drop policy if exists %I_insert on public.%I', t, t);
    execute format('create policy %I_insert on public.%I for insert with check (public.has_service_access(''livfolio'') and livfolio.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_update on public.%I', t, t);
    execute format('create policy %I_update on public.%I for update using (public.has_service_access(''livfolio'') and livfolio.can_write_workspace(workspace_id)) with check (public.has_service_access(''livfolio'') and livfolio.can_write_workspace(workspace_id))', t, t);
    execute format('drop policy if exists %I_delete on public.%I', t, t);
    execute format('create policy %I_delete on public.%I for delete using (public.has_service_access(''livfolio'') and livfolio.is_workspace_admin(workspace_id))', t, t);
  end loop;
end $$;
