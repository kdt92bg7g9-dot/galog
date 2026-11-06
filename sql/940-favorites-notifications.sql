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
