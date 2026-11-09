-- ============================================================
-- [1031] DATASMITH 휴면 계정 관리 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)  /  선행: 970(관리자 권한) · 999(멤버십)
--   정책(기본값 — 관리자 화면에서 조정)
--     · 마지막 이용일 = 로그인 또는 서비스 화면 접속(하루 1회 기록)
--     · 365일 미이용 → 30일 전 이메일 사전 안내 → 휴면 전환 (본인 이메일 인증 전까지 서비스 이용 제한, 데이터는 그대로 보관)
--     · 휴면 후 365일 → 30일 전 이메일 사전 안내 → 영구 삭제 (복구 불가)
--     · 제외: 최고관리자 · 유료(Plus 이상) 이용 중인 회원
--     · 이메일 인증(또는 로그인 링크)으로 본인 확인 시 휴면 즉시 해제
--   안전장치
--     · 자동 휴면·삭제 모두 기본 「꺼짐」입니다. 관리자 화면(admin-dormant.html)에서 대상 수를 먼저 확인한 뒤 켜세요.
--     · 사전 안내 이메일이 실제로 발송되고 30일이 지나야만 다음 단계로 넘어갑니다(발송 실패 시 진행하지 않음).
--     · 삭제는 「삭제 켜기」를 별도로 켠 경우에만 실행됩니다.
--   롤백: 1031-dormant-accounts-rollback.sql (표·함수 삭제, 서비스 데이터에는 영향 없음)
-- ============================================================

create table if not exists public.ds_dormancy_config (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default false,            -- 휴면 전환(사전 안내 포함) 자동 실행
  delete_enabled boolean not null default false,     -- 휴면 후 영구 삭제 자동 실행
  dormant_after_days int not null default 365 check (dormant_after_days between 90 and 1825),
  notice_days int not null default 30 check (notice_days between 7 and 90),
  delete_after_days int not null default 365 check (delete_after_days between 90 and 1825),
  updated_at timestamptz not null default now()
);
insert into public.ds_dormancy_config(id) values (1) on conflict do nothing;

create table if not exists public.ds_account_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active','notice','dormant','delete_notice')),
  notice_at timestamptz,          -- 휴면 사전 안내 시작
  notice_for timestamptz,         -- 휴면 전환 예정일
  dormant_at timestamptz,         -- 휴면 전환일
  delete_notice_at timestamptz,   -- 삭제 사전 안내 시작
  delete_after timestamptz,       -- 삭제 예정일
  reactivated_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists ds_account_state_status_idx on public.ds_account_state(status);

create table if not exists public.ds_dormancy_mail (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  kind text not null check (kind in ('notice','dormant','delete_notice')),
  due_date date,                  -- 안내문에 적을 전환/삭제 예정일
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts int not null default 0,
  last_error text
);
create index if not exists ds_dormancy_mail_pending_idx on public.ds_dormancy_mail(sent_at) where sent_at is null;

alter table public.ds_dormancy_config enable row level security;
alter table public.ds_account_state enable row level security;
alter table public.ds_dormancy_mail enable row level security;
revoke all on public.ds_dormancy_config, public.ds_account_state, public.ds_dormancy_mail from anon, authenticated;
grant usage, select on sequence public.ds_dormancy_mail_id_seq to service_role;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='ds_account_state' and policyname='ds_account_state_own') then
    create policy ds_account_state_own on public.ds_account_state for select to authenticated using (user_id = auth.uid());
  end if;
end $$;
grant select on public.ds_account_state to authenticated;

-- 제외 대상: 최고관리자 · 유료 회원
create or replace function public._ds_dormancy_exempt(p_uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles r where r.user_id = p_uid and r.role in ('admin','super_admin'))
      or exists (select 1 from public.livera_memberships m where m.user_id = p_uid and m.tier <> 'free' and m.status in ('active','grandfathered')
                  and (m.current_period_end is null or m.current_period_end > now()))
$$;
revoke all on function public._ds_dormancy_exempt(uuid) from public, anon, authenticated;

-- 접속 기록(하루 1회 갱신). 휴면·삭제 안내 중인 계정은 자동 해제하지 않고 상태만 돌려줌. 안내(notice) 중 돌아오면 안내 취소.
create or replace function public.ds_touch() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); s public.ds_account_state%rowtype;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into s from public.ds_account_state where user_id = me;
  if not found then
    insert into public.ds_account_state(user_id) values (me) on conflict do nothing;
    return jsonb_build_object('status', 'active');
  end if;
  if s.status in ('dormant','delete_notice') then
    return jsonb_build_object('status', s.status, 'dormant_at', s.dormant_at, 'delete_after', s.delete_after);
  end if;
  if s.status = 'notice' then
    update public.ds_account_state set status = 'active', last_seen_at = now(), notice_at = null, notice_for = null, updated_at = now() where user_id = me;
    delete from public.ds_dormancy_mail where user_id = me and kind = 'notice' and sent_at is null;
    return jsonb_build_object('status', 'active', 'cancelled_notice', true);
  end if;
  if s.last_seen_at < now() - interval '12 hours' then
    update public.ds_account_state set last_seen_at = now(), updated_at = now() where user_id = me;
  end if;
  return jsonb_build_object('status', 'active');
end $$;

-- 이메일 인증(로그인 링크·코드)을 방금 마친 세션에서만 휴면 해제
create or replace function public.ds_dormant_release() returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); s public.ds_account_state%rowtype; ok boolean := false; a jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into s from public.ds_account_state where user_id = me;
  if not found or s.status not in ('dormant','delete_notice') then return jsonb_build_object('status', coalesce(s.status, 'active')); end if;
  for a in select * from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) loop
    if (a->>'method') in ('otp','magiclink','email','email/signup') and coalesce((a->>'timestamp')::bigint, 0) > extract(epoch from now() - interval '15 minutes')::bigint then ok := true; end if;
  end loop;
  if not ok then raise exception 'EMAIL_VERIFY_REQUIRED'; end if;
  update public.ds_account_state
     set status = 'active', last_seen_at = now(), notice_at = null, notice_for = null, dormant_at = null, delete_notice_at = null, delete_after = null, reactivated_at = now(), updated_at = now()
   where user_id = me;
  delete from public.ds_dormancy_mail where user_id = me and sent_at is null;
  insert into public.livera_notifications(user_id, svc, title, body, href)
  values (me, 'os', '휴면이 해제되었습니다', '이메일 본인 확인이 완료되어 모든 서비스를 다시 이용할 수 있어요.', '/');
  return jsonb_build_object('status', 'active', 'released', true);
end $$;

-- 일일 점검(서비스 키 전용): 상태 전환 + 안내 메일 대기열 + 삭제 대상 목록. enabled=false 이면 대상 수만 돌려줌(아무것도 바꾸지 않음).
create or replace function public.ds_dormancy_sweep() returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare c public.ds_dormancy_config%rowtype; r record; n_notice int := 0; n_dormant int := 0; n_dnotice int := 0; w_notice int := 0; w_dormant int := 0; w_dnotice int := 0; w_delete int := 0; n_nomail int := 0; due jsonb := '[]'::jsonb;
begin
  select * into c from public.ds_dormancy_config where id = 1;
  -- 상태 행이 없는 회원은 마지막 로그인/가입일 기준으로 만들어 둠(실제 접속 기록이 있으면 그 값이 우선)
  insert into public.ds_account_state(user_id, last_seen_at)
  select u.id, greatest(coalesce(u.last_sign_in_at, u.created_at), u.created_at) from auth.users u
  where not exists (select 1 from public.ds_account_state s where s.user_id = u.id) on conflict do nothing;

  -- (1) 활성 → 사전 안내
  for r in select s.user_id, u.email, greatest(s.last_seen_at, coalesce(u.last_sign_in_at, s.last_seen_at)) as eff
             from public.ds_account_state s join auth.users u on u.id = s.user_id
            where s.status = 'active' and greatest(s.last_seen_at, coalesce(u.last_sign_in_at, s.last_seen_at)) <= now() - make_interval(days => c.dormant_after_days - c.notice_days)
              and not public._ds_dormancy_exempt(s.user_id) loop
    if r.email is null or r.email = '' then n_nomail := n_nomail + 1; continue; end if;
    w_notice := w_notice + 1;
    if c.enabled then
      update public.ds_account_state set status = 'notice', notice_at = now(), notice_for = greatest(r.eff + make_interval(days => c.dormant_after_days), now() + make_interval(days => c.notice_days)), updated_at = now() where user_id = r.user_id;
      insert into public.ds_dormancy_mail(user_id, email, kind, due_date) select r.user_id, r.email, 'notice', (notice_for)::date from public.ds_account_state where user_id = r.user_id;
      n_notice := n_notice + 1;
    end if;
  end loop;
  -- (2) 사전 안내(발송 완료 + 안내 기간 경과) → 휴면
  for r in select s.user_id, u.email from public.ds_account_state s join auth.users u on u.id = s.user_id
            where s.status = 'notice' and s.notice_for <= now()
              and exists (select 1 from public.ds_dormancy_mail m where m.user_id = s.user_id and m.kind = 'notice' and m.sent_at is not null and m.sent_at <= now() - make_interval(days => c.notice_days) + interval '1 hour')
              and not public._ds_dormancy_exempt(s.user_id) loop
    w_dormant := w_dormant + 1;
    if c.enabled then
      update public.ds_account_state set status = 'dormant', dormant_at = now(), delete_after = now() + make_interval(days => c.delete_after_days), updated_at = now() where user_id = r.user_id;
      insert into public.ds_dormancy_mail(user_id, email, kind, due_date) values (r.user_id, r.email, 'dormant', (now() + make_interval(days => c.delete_after_days))::date);
      n_dormant := n_dormant + 1;
    end if;
  end loop;
  -- (3) 휴면 → 삭제 사전 안내
  for r in select s.user_id, u.email from public.ds_account_state s join auth.users u on u.id = s.user_id
            where s.status = 'dormant' and s.dormant_at + make_interval(days => c.delete_after_days) <= now() + make_interval(days => c.notice_days)
              and not public._ds_dormancy_exempt(s.user_id) loop
    w_dnotice := w_dnotice + 1;
    if c.enabled and c.delete_enabled and r.email is not null and r.email <> '' then
      update public.ds_account_state set status = 'delete_notice', delete_notice_at = now(), delete_after = greatest(dormant_at + make_interval(days => c.delete_after_days), now() + make_interval(days => c.notice_days)), updated_at = now() where user_id = r.user_id;
      insert into public.ds_dormancy_mail(user_id, email, kind, due_date) select r.user_id, r.email, 'delete_notice', (delete_after)::date from public.ds_account_state where user_id = r.user_id;
      n_dnotice := n_dnotice + 1;
    end if;
  end loop;
  -- (4) 삭제 대상: 삭제 안내 메일이 발송되고 안내 기간이 지난 계정만
  for r in select s.user_id, u.email from public.ds_account_state s join auth.users u on u.id = s.user_id
            where s.status = 'delete_notice' and s.delete_after <= now()
              and exists (select 1 from public.ds_dormancy_mail m where m.user_id = s.user_id and m.kind = 'delete_notice' and m.sent_at is not null and m.sent_at <= now() - make_interval(days => c.notice_days) + interval '1 hour')
              and not public._ds_dormancy_exempt(s.user_id) loop
    w_delete := w_delete + 1;
    if c.enabled and c.delete_enabled then due := due || jsonb_build_array(jsonb_build_object('user_id', r.user_id, 'email', r.email)); end if;
  end loop;
  return jsonb_build_object('enabled', c.enabled, 'delete_enabled', c.delete_enabled,
    'done', jsonb_build_object('notice', n_notice, 'dormant', n_dormant, 'delete_notice', n_dnotice),
    'would', jsonb_build_object('notice', w_notice, 'dormant', w_dormant, 'delete_notice', w_dnotice, 'delete', w_delete),
    'no_email', n_nomail, 'delete_due', due);
end $$;
revoke all on function public.ds_dormancy_sweep() from public, anon, authenticated;
grant execute on function public.ds_dormancy_sweep() to service_role;

-- 메일 대기열(서비스 키 전용)
create or replace function public.ds_dormancy_mail_pending() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'email', email, 'kind', kind, 'due_date', due_date) order by id), '[]'::jsonb)
    from (select * from public.ds_dormancy_mail where sent_at is null and attempts < 5 order by id limit 200) q
$$;
create or replace function public.ds_dormancy_mail_done(p_id bigint, p_ok boolean, p_err text default null) returns void
language sql security definer set search_path = public as $$
  update public.ds_dormancy_mail set attempts = attempts + 1, sent_at = case when p_ok then now() else sent_at end, last_error = case when p_ok then null else left(coalesce(p_err, 'error'), 300) end where id = p_id
$$;
revoke all on function public.ds_dormancy_mail_pending() from public, anon, authenticated;
revoke all on function public.ds_dormancy_mail_done(bigint, boolean, text) from public, anon, authenticated;
grant execute on function public.ds_dormancy_mail_pending() to service_role;
grant execute on function public.ds_dormancy_mail_done(bigint, boolean, text) to service_role;

-- 삭제 후 정리(서비스 키 전용): 계정이 지워지면 상태·메일 행은 cascade 로 함께 삭제됩니다.

-- 관리자 화면용(최고관리자)
create or replace function public.ds_dormancy_overview() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare c public.ds_dormancy_config%rowtype;
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select * into c from public.ds_dormancy_config where id = 1;
  return jsonb_build_object('config', to_jsonb(c),
    'counts', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from public.ds_account_state group by 1) q), '{}'::jsonb),
    'users', (select count(*) from auth.users),
    'mail_pending', (select count(*) from public.ds_dormancy_mail where sent_at is null),
    'mail_failed', (select count(*) from public.ds_dormancy_mail where sent_at is null and attempts >= 5),
    'would_notice', (select count(*) from auth.users u left join public.ds_account_state s on s.user_id = u.id
        where coalesce(s.status, 'active') = 'active' and greatest(coalesce(s.last_seen_at, u.created_at), coalesce(u.last_sign_in_at, u.created_at), u.created_at) <= now() - make_interval(days => c.dormant_after_days - c.notice_days)
          and u.email is not null and u.email <> '' and not public._ds_dormancy_exempt(u.id)));
end $$;
create or replace function public.ds_dormancy_set(p_enabled boolean, p_delete_enabled boolean, p_dormant_days int default null, p_notice_days int default null, p_delete_days int default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  update public.ds_dormancy_config set enabled = coalesce(p_enabled, enabled), delete_enabled = coalesce(p_delete_enabled, delete_enabled) and coalesce(p_enabled, enabled),
    dormant_after_days = coalesce(p_dormant_days, dormant_after_days), notice_days = coalesce(p_notice_days, notice_days), delete_after_days = coalesce(p_delete_days, delete_after_days), updated_at = now() where id = 1;
end $$;
revoke all on function public.ds_touch() from public, anon;
revoke all on function public.ds_dormant_release() from public, anon;
revoke all on function public.ds_dormancy_overview() from public, anon;
revoke all on function public.ds_dormancy_set(boolean, boolean, int, int, int) from public, anon;
grant execute on function public.ds_touch() to authenticated;
grant execute on function public.ds_dormant_release() to authenticated;
grant execute on function public.ds_dormancy_overview() to authenticated;
grant execute on function public.ds_dormancy_set(boolean, boolean, int, int, int) to authenticated;
notify pgrst, 'reload schema';
