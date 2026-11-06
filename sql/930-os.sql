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
