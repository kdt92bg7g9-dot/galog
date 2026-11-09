-- ============================================================
-- [000-master part 3/3] 단일 마스터 3분할 — SQL Editor용 (000-master-all-in-one.sql 에서 자동 분할)
--   · 반드시 999-membership.sql 을 먼저 실행한 뒤 part1 → part2 → part3 순서로 실행합니다. 빈 프로젝트(스테이징) 새 설치 전용 — 운영 DB 에서는 실행 금지.
--   · part2 직후에 이어서 실행합니다. 마지막 파트입니다.
-- ============================================================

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

-- ===== [930-os 포함] 통합 알림 테이블(빈 프로젝트 새 설치에 필요 — 이전 마스터에는 빠져 있었음) =====
-- =====================================================================
-- DATASMITH OS 2차 확장 (v1.5.0) — 통합 알림 · OS 개인화 설정
-- 적용 순서: 999-membership.sql → 920-service-access-rls.sql → 이 파일
-- 모든 정책은 회원 본인 데이터에만 접근하며, 기존 인증·멤버십·920 RLS 구조를 변경하지 않습니다.
-- 알림은 실제 이벤트(권한 부여 · 체험 시작 · 등급 변경 · 가입)에서만 생성됩니다.
-- 멱등 구성 — 재실행해도 안전합니다.
-- =====================================================================

-- 1) 통합 알림 테이블 ---------------------------------------------------
create table if not exists public.livera_notifications(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  svc text not null default 'os',
  title text not null,
  body text not null default '',
  href text not null default '/',
  important boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.livera_notifications enable row level security;
drop policy if exists notif_select_own on public.livera_notifications;
create policy notif_select_own on public.livera_notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notif_update_own on public.livera_notifications;
create policy notif_update_own on public.livera_notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notif_delete_own on public.livera_notifications;
create policy notif_delete_own on public.livera_notifications for delete to authenticated using (user_id = auth.uid());
create index if not exists notif_user_idx on public.livera_notifications(user_id, created_at desc);

-- 2) OS 개인화 설정 테이블 (테마 · 포인트 컬러 · Dock · 위젯 · 즐겨찾기 · 실행 기록) --
create table if not exists public.livera_user_prefs(
  user_id uuid primary key references auth.users(id) on delete cascade,
  prefs jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.livera_user_prefs enable row level security;
drop policy if exists prefs_all_own on public.livera_user_prefs;
create policy prefs_all_own on public.livera_user_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 3) 알림 생성 트리거 — 기존 RPC 로직을 전혀 변경하지 않고 실제 이벤트에 연결 -----
create or replace function public.os_notify_entitlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text;
begin
  select case new.service_key when 'livfolio' then 'LIVFOLIO' when 'moapet' then 'MOAPET'
         when 'resume' then 'RÉSUMÉ ARCHIVE' else new.service_key end into lbl;
  insert into public.livera_notifications(user_id, svc, title, body, href, important)
  values (new.user_id, new.service_key,
    lbl || ' 이용 권한이 추가되었습니다.',
    case new.source when 'free7' then '7일 무료 체험이 시작되었습니다.'
                    when 'admin' then '운영자가 이용 권한을 부여했습니다.'
                    else '이용 권한이 활성화되었습니다.' end
    || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
    '/', new.source = 'admin');
  return new;
end $$;
drop trigger if exists os_notify_entitlement_trg on public.livera_entitlements;
create trigger os_notify_entitlement_trg after insert on public.livera_entitlements
for each row execute function public.os_notify_entitlement();

create or replace function public.os_notify_membership_upd() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text; st text;
begin
  if new.tier is not distinct from old.tier and new.status is not distinct from old.status then return new; end if;
  lbl := case new.tier when 'free' then 'Free' when 'plus' then 'Plus' when 'premium' then 'Premium'
         when 'elite' then 'Elite' else coalesce(new.tier, '-') end;
  st := case new.status when 'active' then '활성' when 'grandfathered' then '기존 이용자'
        when 'revoked' then '권한 회수' when 'canceled' then '해지' else coalesce(new.status, '-') end;
  insert into public.livera_notifications(user_id, svc, title, body, href, important)
  values (new.user_id, 'os', '멤버십 등급이 ' || lbl || ' (' || st || ') 상태로 변경되었습니다.',
    '계정 페이지에서 상세 내용을 확인할 수 있습니다.', '/account.html', true);
  return new;
end $$;
drop trigger if exists os_notify_membership_upd_trg on public.livera_memberships;
create trigger os_notify_membership_upd_trg after update of tier, status on public.livera_memberships
for each row execute function public.os_notify_membership_upd();

create or replace function public.os_notify_membership_ins() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, title, body, href, important)
  values (new.user_id, 'os', 'DATASMITH에 가입하신 것을 환영합니다.',
    '홈 화면에서 세 개의 서비스를 확인해 보세요.', '/', false);
  return new;
end $$;
drop trigger if exists os_notify_membership_ins_trg on public.livera_memberships;
create trigger os_notify_membership_ins_trg after insert on public.livera_memberships
for each row execute function public.os_notify_membership_ins();

-- 4) RPC : OS 조회 · 갱신 (모두 security invoker — 본인 데이터만 접근) ----------
create or replace function public.my_os_prefs() returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce((select prefs from public.livera_user_prefs where user_id = auth.uid()), '{}'::jsonb);
$$;

create or replace function public.upsert_os_prefs(p_prefs jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
begin
  if p_prefs is null then raise exception 'INVALID_PREFS'; end if;
  insert into public.livera_user_prefs(user_id, prefs) values (auth.uid(), p_prefs)
  on conflict (user_id) do update set prefs = p_prefs, updated_at = now();
  return p_prefs;
end $$;

create or replace function public.my_notifications() returns setof public.livera_notifications
language sql stable security invoker set search_path = public as $$
  select * from public.livera_notifications where user_id = auth.uid() order by created_at desc limit 100;
$$;

create or replace function public.my_unread_count() returns int
language sql stable security invoker set search_path = public as $$
  select count(*)::int from public.livera_notifications where user_id = auth.uid() and read_at is null;
$$;

create or replace function public.mark_notification_read(p_id uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  update public.livera_notifications set read_at = now() where id = p_id and user_id = auth.uid();
end $$;

create or replace function public.mark_all_notifications_read() returns void
language sql security invoker set search_path = public as $$
  update public.livera_notifications set read_at = now() where user_id = auth.uid() and read_at is null;
$$;

create or replace function public.delete_notification(p_id uuid) returns void
language plpgsql security invoker set search_path = public as $$
begin
  delete from public.livera_notifications where id = p_id and user_id = auth.uid();
end $$;

create or replace function public.my_service_access() returns table(service_key text, allowed boolean)
language sql stable security invoker set search_path = public as $$
  select s.sk, public.has_service_access(s.sk) from (values ('livfolio'),('moapet'),('resume')) as s(sk);
$$;
-- ===== [930-os 끝] =====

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
    continue when to_regclass('public.'||t) is null; -- 빈 프로젝트(새 설치)에는 옛 public 테이블이 없으므로 건너뜀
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


-- ============================================================================
-- v2.13.0 통합 — 945-unified-notifications (통합 알림 레이어 + 구매 일자 모름)
-- ============================================================================

-- =====================================================================
-- DATASMITH 945 — 통합 알림 레이어 + 자산 「구매 일자 모름」 (v2.13.0)
-- 사전 조건: 000-master-all-in-one.sql 적용된 프로젝트.
-- 멱등 — 여러 번 실행해도 안전합니다.
-- 기존 테이블·RLS·데이터를 삭제·초기화하지 않습니다 (추가와 치환(create or replace)만).
-- 같은 내용이 000-master-all-in-one.sql 말미에도 통합되어 있습니다.
-- =====================================================================

-- 1) DATASMITH Asset 알림 → DATASMITH 통합 알림 거울(mirror) 트리거 ---------------
-- 토론장 새 글 알림(livfolio.notifications)과 댓글 알림(livfolio.comment_notifications)이
-- 만들어질 때 같은 내용을 public.livera_notifications 에 한 부 더 기록해
-- DATASMITH 홈 · 공통 상단바 · DATASMITH Asset 알림 센터가 모두 같은 데이터를 보게 만듭니다.
create or replace function public.livera_mirror_lf_notif() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
  values (new.user_id, 'livfolio', coalesce(new.type, 'community_post'), new.title, coalesce(new.body, ''),
          '/datasmith-asset/community', false, case when new.read then now() else null end,
          'lf-notif:' || new.id)
  on conflict do nothing;   -- 같은 원본 알림은 두 번 거울에 담지 않습니다
  return new;
end $$;

drop trigger if exists trg_livera_mirror_lf_notif on livfolio.notifications;
create trigger trg_livera_mirror_lf_notif after insert on livfolio.notifications
  for each row execute function public.livera_mirror_lf_notif();

create or replace function public.livera_mirror_lf_comment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
  values (new.recipient_id, 'livfolio', 'comment', '자산 기록에 새 댓글이 달렸습니다.',
          coalesce(new.body_preview, ''), '/datasmith-asset/shared', false, new.read_at,
          'lf-comment:' || new.id)
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists trg_livera_mirror_lf_comment on livfolio.comment_notifications;
create trigger trg_livera_mirror_lf_comment after insert on livfolio.comment_notifications
  for each row execute function public.livera_mirror_lf_comment();

-- 2) 기존 알림 백필 — 이미 쌓인 DATASMITH Asset 알림도 통합 알림에 한 번 반영 ----
-- dedupe_key 조건으로 이미 반영된 행은 다시 만들지 않습니다 (재실행 안전).
insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
select n.user_id, 'livfolio', coalesce(n.type, 'community_post'), n.title, coalesce(n.body, ''),
       '/datasmith-asset/community', false, case when n.read then now() else null end, 'lf-notif:' || n.id
from livfolio.notifications n
where not exists (
  select 1 from public.livera_notifications m
  where m.user_id = n.user_id and m.dedupe_key = 'lf-notif:' || n.id
);

insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, read_at, dedupe_key)
select c.recipient_id, 'livfolio', 'comment', '자산 기록에 새 댓글이 달렸습니다.',
       coalesce(c.body_preview, ''), '/datasmith-asset/shared', false, c.read_at, 'lf-comment:' || c.id
from livfolio.comment_notifications c
where not exists (
  select 1 from public.livera_notifications m
  where m.user_id = c.recipient_id and m.dedupe_key = 'lf-comment:' || c.id
);

-- 3) 방어: 통합 알림 테이블에 「본인 추가」 정책이 없으면 보완 ------------
-- 서비스 알림 푸시 RPC(push_service_notification)가 RLS 아래에서도 동작하도록 합니다.
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'livera_notifications' and policyname = 'notif_insert_own'
  ) then
    create policy notif_insert_own on public.livera_notifications
      for insert to authenticated with check (user_id = auth.uid());
  end if;
end $$;

-- 4) 자산 「구매 일자 모름」 상태 컬럼 ------------------------------------
-- 추가만 하는 ALTER — 기존 자산 데이터·쿼리·RLS에 영향이 없습니다.
-- purchase_date 는 그대로 null 로 두고, 상태만 명시합니다.
alter table livfolio.assets add column if not exists purchase_date_unknown boolean not null default false;

-- ================= [955] 이하 내용은 sql/955-fix-integrated-backup.sql 과 동일 =================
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

-- ================= [960] 이하 내용은 sql/960-variable-fixed-cost.sql 과 동일 =================
-- ============================================================
-- [960] 변동형 고정비 — 고정비 자산에 "금액 방식"과 "월별 금액" 추가
--   · 고정성(발생 주기)과 변동성(금액이 동일한지)을 분리합니다.
--   · 기존 자산은 전부 'same'(매월 동일)로 취급 → 기존 화면·계산 그대로 호환.
--   · monthly_amounts 예: {"01":52000,"02":67000} — 입력 없은 달은 키 자체가 없음.
--   · 데이터 삭제 없음. 여러 번 실행해도 안전합니다.
-- ============================================================
alter table livfolio.assets add column if not exists amount_variability text not null default 'same';
alter table livfolio.assets add column if not exists monthly_amounts jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'assets_amount_variability_chk'
                 and conrelid = 'livfolio.assets'::regclass) then
    alter table livfolio.assets add constraint assets_amount_variability_chk
      check (amount_variability in ('same','variable'));
  end if;
end $$;

comment on column livfolio.assets.amount_variability is '고정비 금액 방식 — same: 매월 동일(정액형), variable: 매월 변동(변동형 고정비)';
comment on column livfolio.assets.monthly_amounts is '변동형 고정비의 월별 금액(원) — 키 01~12, 미입력 달은 키 없음';
-- =====================================================================
-- DATASMITH v2.16.0 — 970-role-based-admin.sql
-- 관리자 판별 이메일 하드코딩 제거 → DB 권한(role) 기반 전환 + 홈페이지 공지 시스템
-- · 실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
-- · 기존 테이블·데이터·인증 구조는 변경하지 않습니다 (추가만 함).
-- · 이메일('itsgibum@gmail.com')은 [6] 초기 시드에서 딱 한 번만 사용됩니다.
--   실행 로직은 전부 role 기반이며, 이메일로 권한을 판단하지 않습니다.
-- =====================================================================

-- [1] 사용자 권한 테이블 -------------------------------------------------
-- role: user(일반) / admin(관리자) / super_admin(최고관리자)
create table if not exists public.user_roles(
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null unique references auth.users(id) on delete cascade,
  role       text not null default 'user' check (role in ('user','admin','super_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.user_roles enable row level security;
grant select on public.user_roles to anon, authenticated;
-- 쓰기 정책은 의도적으로 두지 않음 — 권한 변경은 [5] RPC(livera_grant_role)로만 가능

-- [2] 권한 헬퍼 (security definer — RLS 재귀 방지) ------------------------
create or replace function public.livera_is_super_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role = 'super_admin') $$;

create or replace function public.livera_is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role in ('admin','super_admin')) $$;

create or replace function public.livera_my_role()
returns text language sql stable security definer set search_path = public as
$$ select (select ur.role from public.user_roles ur where ur.user_id = auth.uid()) $$;
grant execute on function public.livera_my_role() to anon, authenticated;

-- user_roles 읽기 정책 (헬퍼 함수가 필요하므로 [2] 이후 생성)
drop policy if exists "user_roles read" on public.user_roles;
create policy "user_roles read" on public.user_roles
  for select using (user_id = auth.uid() or public.livera_is_super_admin());

-- [3] 기존 이메일 기반 관리자 함수 전환 -----------------------------------
-- · public.livera_is_admin() : Redeem Code·멤버십 RLS/RPC 전반이 호출 — 본문만 교체하면 전체가 자동 전환
-- · resume_archive.is_admin() : 이력서 스키마 RLS가 호출
create or replace function resume_archive.is_admin()
returns boolean language sql stable security definer set search_path = public as
$$ select exists(select 1 from public.user_roles ur where ur.user_id = auth.uid() and ur.role in ('admin','super_admin')) $$;

-- 이메일 직접 비교 정책/함수 → role 기반으로 교체
drop policy if exists sr_admin on resume_archive.signup_requests;
create policy sr_admin on resume_archive.signup_requests for all to authenticated
  using (resume_archive.is_admin())
  with check (resume_archive.is_admin());

create or replace function resume_archive.revoke_invite(p_id uuid)
returns void language plpgsql security definer set search_path = resume_archive, public as $$
begin
  if not resume_archive.is_admin() then raise exception 'ADMIN_ONLY'; end if;
  update resume_archive.signup_requests
     set status = 'rejected', invite_token = null, used_at = coalesce(used_at, now())
   where id = p_id;
end $$;
grant execute on function resume_archive.revoke_invite(uuid) to authenticated;

-- [4] 홈페이지 공지 (announcements) --------------------------------------
-- · 익명/회원 누구나 "활성" 공지를 읽을 수 있고, 쓰기는 super_admin만 가능(서버 RLS 강제)
create table if not exists public.announcements(
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  message      text not null,
  is_active    boolean not null default true,
  published_at timestamptz,
  created_by   uuid references auth.users(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists announcements_pub_idx on public.announcements (published_at desc);
alter table public.announcements enable row level security;
grant select on public.announcements to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;

drop policy if exists "announcements read" on public.announcements;
create policy "announcements read" on public.announcements
  for select using (is_active = true or public.livera_is_super_admin());
drop policy if exists "announcements write" on public.announcements;
create policy "announcements write" on public.announcements
  for insert to authenticated with check (public.livera_is_super_admin());
drop policy if exists "announcements update" on public.announcements;
create policy "announcements update" on public.announcements
  for update to authenticated using (public.livera_is_super_admin()) with check (public.livera_is_super_admin());
drop policy if exists "announcements delete" on public.announcements
;
create policy "announcements delete" on public.announcements
  for delete to authenticated using (public.livera_is_super_admin());

-- [5] 권한 관리 RPC (최고관리자 전용) -------------------------------------
create or replace function public.admin_list_roles()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'SUPER_ADMIN_ONLY'; end if;
  return (select coalesce(json_agg(json_build_object('user_id', r.user_id, 'role', r.role, 'email', u.email) order by u.email), '[]'::json)
            from public.user_roles r left join auth.users u on u.id = r.user_id);
end $$;
grant execute on function public.admin_list_roles() to authenticated;

create or replace function public.livera_grant_role(p_user_id uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'SUPER_ADMIN_ONLY'; end if;
  if p_role not in ('user','admin','super_admin') then raise exception 'INVALID_ROLE'; end if;
  if p_user_id = auth.uid() and p_role <> 'super_admin' then
    raise exception 'CANNOT_DEMOTE_SELF';   -- 자기 자신의 최고관리자 권한 실수 제거 방지
  end if;
  insert into public.user_roles(user_id, role) values (p_user_id, p_role)
    on conflict (user_id) do update set role = excluded.role, updated_at = now();
end $$;
grant execute on function public.livera_grant_role(uuid, text) to authenticated;

-- [6] 초기 시드 — 기존 관리자 계정에 super_admin 부여 (이메일은 여기 한 번만) ----
-- · 재실행해도 기존 권한을 덮어쓰지 않습니다(on conflict do nothing).
-- · 이후 권한 변경은 [회원 권한 관리]의 시스템 권한 UI 또는 livera_grant_role RPC로 수행합니다.
insert into public.user_roles(user_id, role)
select id, 'super_admin' from auth.users where lower(email) = 'itsgibum@gmail.com'
on conflict (user_id) do nothing;


-- ================= [972] 이하 내용은 sql/972-integrated-backup-schema-aware.sql 과 동일 =================
-- [972] 통합 JSON 백업 근본 수정 — 실제 스키마 기반(schema-aware) 백업
--   실행 위치: Supabase SQL Editor (전체 실행, 재실행 안전/idempotent)
--
--   오류 원인 (라이브 DB 실측으로 확인, 2026-11-07):
--   라이브의 export_all_my_data 가 955 이전 구버전으로 남아 있어
--   user_id 컬럼이 없는 테이블을 user_id 로 조회 → PostgreSQL 42703
--   "column \"user_id\" does not exist" 로 백업 전체 실패.
--
--   라이브 DB 실측 결과 (PostgREST 컬럼 검증):
--   · resume_archive.signup_requests 에는 owner_id 컬럼이 없다
--     (방문자 CV 열람 요청 테이블 — name/email/note/status/invite_token 뿐,
--      사용자 소유 데이터가 아니므로 사용자별 필터 방법이 없다)
--   · livfolio.household_links 는 owner_id / member_id (user_id 없음)
--   · moapet.pet_state 는 pet_id(FK → moapet.pets) 뿐 — pets.owner_id 로 우회 연결
--   · livfolio.asset_transfers 는 from_user / to_user
--   · 그 외 백업 대상 테이블은 아래 설정과 일치
--
--   수정 내용:
--   ① 테이블별 사용자 연결 컬럼을 "설정값"으로 명시 — 모든 테이블에 user_id 가
--      있다고 가정하는 로직을 완전히 제거
--   ② 조회 전에 pg_catalog(pg_class/pg_attribute)로 테이블·컬럼 존재를 선검증
--      → 존재하지 않는 컬럼으로 쿼리를 만드는 일 자체가 없다 (42703 원천 차단)
--   ③ 직접 user_id 가 없어도 FK 로 사용자 데이터를 찾을 수 있는 테이블은
--      관계를 따라 조회 (pet_state → pets.owner_id, asset_transfers → from_user/to_user)
--   ④ 사용자 연결을 확인할 수 없는 테이블은 전체를 내보내지 않고
--      "제외 + 사유 기록"(meta.warnings) — 사용자 데이터 섞여 나가는 것을 금지
--   ⑤ 실패 격리: 핵심 사용자 데이터(자산·반려동물·CV 등) 조회 실패 시에만
--      백업을 중단하고 원인을 명확히 표시. 부가 기록(로그·샘플·알림 등)은
--      제외 + 경고 후 백업 파일을 정상 생성 (부분 성공이 아니라 "핵심은 항상 포함")
--   ⑥ 기존 제외 정책 유지: 홈페이지 공지(announcements)·권한(user_roles)·
--      관리자 권한(livera_admin_grants)·멤버십/리딤 데이터는 이번에도 백업에 넣지 않음
--      → 백업 JSON을 수정해 super_admin 으로 승격하는 경로가 생기지 않음
--   ⑦ JSON 포맷(app: "livera-integrated", version: 1)·파일명 규칙 유지
--      → 기존 복원 경로(import_all_my_data + import_os_data)와 그대로 호환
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


-- ===================== 973 — 서비스 표시명 통일 =====================
-- =====================================================================
-- 973 — 서버 생성 문구의 서비스 표시명 통일 (DATASMITH)
-- · 목적: 알림 등 서버 함수가 만드는 "표시용 문자열"에 남은 과거 명칭을
--   DATASMITH Asset / DATASMITH Pet / DATASMITH CV 로 교정합니다.
-- · 기존 데이터 변경 없음 — 함수 본문의 표시 문자열만 수정되며,
--   테이블·컬럼·RLS·기존 알림 행은 그대로입니다(백업 JSON의 app 식별자도 무관).
-- · 실행: Supabase SQL Editor에서 1회. 970→971→972 실행 전후 어느 때든 가능.
-- · create or replace 방식이라 재실행해도 안전합니다.
-- =====================================================================
create or replace function public.os_notify_entitlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text;
begin
  select case new.service_key when 'livfolio' then 'DATASMITH Asset' when 'moapet' then 'DATASMITH Pet'
         when 'resume' then 'DATASMITH CV' else new.service_key end into lbl;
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
$$;;

-- ===== [986 포함] 통합 백업 함수 최종본 — 973(옛 정의)보다 나중에 와야 하므로 마스터 맨 끝에 둠 (빈 프로젝트 새 설치 시 「column user_id does not exist」 방지) =====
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
