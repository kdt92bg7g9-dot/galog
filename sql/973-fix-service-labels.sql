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
