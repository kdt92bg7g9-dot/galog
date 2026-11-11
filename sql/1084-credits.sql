-- =====================================================================
-- 1084 · 크레딧 (추후 유료 전환 때 쓰는 적립금) — 적립 장부 + 최고관리자 발행·수정·회수
-- ■ 무엇을 하나
--   · 조건(관리자가 설정): 연속 일수 · 연속의 기준(기록한 날/접속한 날) · 연속 기간 동안 화면을 본 시간 합계(분). 예) 7일 연속 접속 + 1시간 이상
--   · 7일 연속 기록(서비스 구분 없이 날짜 기준)하면 5,000 크레딧을 1회 적립(금액·연속 일수·켜기/끄기는 관리자가 바꿈)
--   · 유효기간: 기본 없음. 관리자가 설정하면 그때부터 새로 적립·발행되는 크레딧에만 적용(이미 쌓인 크레딧은 그대로). 발행할 때 건별로 따로 줄 수도 있음
--   · 크레딧은 장부(ds_credit_ledger)에 한 줄씩 쌓고, 잔액 = 합계. 줄을 고치거나 지우지 않고 반대 줄(−)을 추가해서 회수/수정
--   · 최고관리자: 발행(+) · 회수(−, 잔액까지만) · 잔액 맞추기(수정) · 설정 · 이용자별 장부 조회
--   · 이용자: 자기 잔액·최근 내역 조회(ds_credit_state — 조건 충족 시 이 때 자동 적립)
-- ■ 건드리지 않는 것: 기존 데이터·함수. 새 표 2개·함수 6개만 추가. 재실행 안전.
-- ■ 크레딧은 현금이 아니며 아직 쓸 곳이 없습니다(유료 전환 때 사용). 약관·개인정보 문구는 따로 확인하세요.
-- =====================================================================
do $$ begin
  if to_regprocedure('public.datasmith_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(datasmith_is_super_admin)가 필요합니다.'; end if;
  if to_regclass('public.ds_engage_days') is null then raise exception '먼저 sql/1060 (ds_engage_days)이 필요합니다.'; end if;
end $$;

create table if not exists public.ds_credit_settings (
  id int primary key default 1 check (id = 1),
  enabled boolean not null default true,
  streak_days int not null default 7 check (streak_days between 2 and 60),
  streak_reward int not null default 5000 check (streak_reward between 0 and 10000000),
  expire_days int check (expire_days is null or expire_days between 1 and 3650),   -- 새로 적립되는 크레딧의 유효기간(일). 비우면 기간 없음
  streak_basis text not null default 'record' check (streak_basis in ('record','visit')),   -- 연속의 기준: record=자료를 저장·수정한 날 / visit=화면을 30초 이상 본 날
  min_minutes int not null default 0 check (min_minutes between 0 and 100000),   -- 연속 기간 동안 화면을 본 시간 합계(분) 최소값. 0=조건 없음
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.ds_credit_settings(id) values (1) on conflict do nothing;
alter table public.ds_credit_settings add column if not exists expire_days int;
alter table public.ds_credit_settings add column if not exists streak_basis text not null default 'record';
alter table public.ds_credit_settings add column if not exists min_minutes int not null default 0;

create table if not exists public.ds_credit_ledger (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount int not null check (amount <> 0),
  kind text not null check (kind in ('earn_streak','admin_grant','admin_revoke','admin_adjust')),
  note text not null default '',
  created_by uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz                      -- 비우면 기간 없음(이 줄이 + 일 때만 의미)
);
alter table public.ds_credit_ledger add column if not exists expires_at timestamptz;
create index if not exists ds_credit_ledger_user on public.ds_credit_ledger (user_id, id desc);
create unique index if not exists ds_credit_ledger_earn_once on public.ds_credit_ledger (user_id) where kind = 'earn_streak';

alter table public.ds_credit_settings enable row level security;
alter table public.ds_credit_ledger enable row level security;
revoke all on public.ds_credit_settings, public.ds_credit_ledger from anon, authenticated;
revoke all on sequence public.ds_credit_ledger_id_seq from anon, authenticated;
grant select on public.ds_credit_ledger to authenticated;
drop policy if exists ds_credit_ledger_own on public.ds_credit_ledger;
create policy ds_credit_ledger_own on public.ds_credit_ledger for select to authenticated using (user_id = auth.uid());

-- 쓸 수 있는 잔액 = 유효기간이 안 지난 적립 + 회수·조정(−). 0 아래로는 내려가지 않음
create or replace function public.ds_credit_bal(p_user uuid)
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(0, coalesce(sum(amount) filter (where amount < 0 or expires_at is null or expires_at > now()), 0))::bigint
    from public.ds_credit_ledger where user_id = p_user
$$;

-- 연속 기준에 맞는 날인지(기록한 날 / 접속한 날)
create or replace function public.ds_credit_day_ok(p_user uuid, p_day date, p_basis text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_basis = 'visit'
    then coalesce((select sum(secs) from public.ds_dwell_days where user_id = p_user and day = p_day), 0) >= 30
    else exists (select 1 from public.ds_engage_days where user_id = p_user and day = p_day) end
$$;

-- 이용자: 내 크레딧 상태 (연속 기록 조건을 채웠고 아직 못 받았으면 이때 적립)
create or replace function public.ds_credit_state()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid(); s public.ds_credit_settings; today date := (now() at time zone 'Asia/Seoul')::date;
  d date; streak int := 0; bal bigint; earned boolean; just boolean := false; rec jsonb; nx timestamptz; e date; mins int := 0;
begin
  if me is null then raise exception 'NEED_LOGIN'; end if;
  select * into s from public.ds_credit_settings where id = 1;
  d := case when public.ds_credit_day_ok(me, today, s.streak_basis) then today else today - 1 end;
  e := d;
  while streak < 60 and public.ds_credit_day_ok(me, d, s.streak_basis) loop
    streak := streak + 1; d := d - 1;
  end loop;
  -- 연속한 날(최대 연속 일수만큼, 가장 최근부터) 동안 화면을 본 시간(분)
  mins := case when streak = 0 then 0 else (coalesce((select sum(secs) from public.ds_dwell_days where user_id = me and day between e - (least(streak, s.streak_days) - 1) and e), 0) / 60)::int end;
  select exists (select 1 from public.ds_credit_ledger where user_id = me and kind = 'earn_streak') into earned;
  if s.enabled and not earned and s.streak_reward > 0 and streak >= s.streak_days and mins >= s.min_minutes then
    insert into public.ds_credit_ledger(user_id, amount, kind, note, expires_at) values (me, s.streak_reward, 'earn_streak', s.streak_days || case when s.streak_basis = 'visit' then '일 연속 접속' else '일 연속 기록' end || case when s.min_minutes > 0 then ' · ' || s.min_minutes || '분 이상' else '' end, case when s.expire_days is null then null else now() + make_interval(days => s.expire_days) end)
    on conflict do nothing;
    earned := true; just := true;
  end if;
  bal := public.ds_credit_bal(me);
  select min(expires_at) into nx from public.ds_credit_ledger where user_id = me and amount > 0 and expires_at > now();
  select coalesce(jsonb_agg(jsonb_build_object('at', r.created_at, 'amount', r.amount, 'kind', r.kind, 'note', r.note, 'expires_at', r.expires_at) order by r.id desc), '[]'::jsonb) into rec
    from (select * from public.ds_credit_ledger where user_id = me order by id desc limit 10) r;
  return jsonb_build_object('enabled', s.enabled, 'reward', s.streak_reward, 'days', s.streak_days, 'balance', bal, 'earned', earned, 'just_earned', just, 'streak', streak, 'expire_days', s.expire_days, 'basis', s.streak_basis, 'min_minutes', s.min_minutes, 'minutes', mins, 'next_expire', nx, 'recent', rec);
end $$;

-- 최고관리자: 설정
create or replace function public.admin_credit_settings_get()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare s public.ds_credit_settings;
begin
  if not public.datasmith_is_super_admin() then raise exception 'forbidden'; end if;
  select * into s from public.ds_credit_settings where id = 1;
  return jsonb_build_object('enabled', s.enabled, 'days', s.streak_days, 'reward', s.streak_reward, 'expire_days', s.expire_days, 'basis', s.streak_basis, 'min_minutes', s.min_minutes, 'updated_at', s.updated_at,
    'issued', (select coalesce(sum(amount) filter (where amount > 0), 0) from public.ds_credit_ledger),
    'outstanding', (select coalesce(sum(public.ds_credit_bal(user_id)), 0) from (select distinct user_id from public.ds_credit_ledger) h),
    'holders', (select count(*) from (select user_id from public.ds_credit_ledger group by user_id having public.ds_credit_bal(user_id) > 0) h));
end $$;

create or replace function public.admin_credit_settings_set(p_enabled boolean, p_days int, p_reward int, p_expire_days int default null, p_basis text default 'record', p_min_minutes int default 0)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'forbidden'; end if;
  if p_days is null or p_days < 2 or p_days > 60 then raise exception 'invalid_days'; end if;
  if p_reward is null or p_reward < 0 or p_reward > 10000000 then raise exception 'invalid_reward'; end if;
  if p_expire_days is not null and (p_expire_days < 1 or p_expire_days > 3650) then raise exception 'invalid_expire'; end if;
  if p_basis not in ('record','visit') then raise exception 'invalid_basis'; end if;
  if p_min_minutes is null or p_min_minutes < 0 or p_min_minutes > 100000 then raise exception 'invalid_minutes'; end if;
  update public.ds_credit_settings set streak_basis = p_basis, min_minutes = p_min_minutes, enabled = coalesce(p_enabled, enabled), streak_days = p_days, streak_reward = p_reward, expire_days = p_expire_days, updated_at = now(), updated_by = auth.uid() where id = 1;
  return public.admin_credit_settings_get();
end $$;

-- 최고관리자: 이용자 목록(이메일 검색 · 비우면 크레딧이 있는/있었던 이용자)
create or replace function public.admin_credit_users(p_q text default '', p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare q text := lower(trim(coalesce(p_q, '')));
begin
  if not public.datasmith_is_super_admin() then raise exception 'forbidden'; end if;
  return coalesce((select jsonb_agg(x order by (x->>'last_at') desc nulls last) from (
    select jsonb_build_object('user_id', u.id, 'email', u.email, 'balance', coalesce(l.bal, 0), 'last_at', l.last_at) x
      from auth.users u left join (select user_id, public.ds_credit_bal(user_id) bal, max(created_at) last_at from public.ds_credit_ledger group by user_id) l on l.user_id = u.id
     where (q <> '' and lower(u.email) like '%' || q || '%') or (q = '' and l.user_id is not null)
     order by l.last_at desc nulls last, u.email limit greatest(1, least(coalesce(p_limit, 100), 200))) t), '[]'::jsonb);
end $$;

create or replace function public.admin_credit_ledger(p_user uuid, p_limit int default 50)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.datasmith_is_super_admin() then raise exception 'forbidden'; end if;
  return jsonb_build_object(
    'balance', public.ds_credit_bal(p_user),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'at', r.created_at, 'amount', r.amount, 'kind', r.kind, 'note', r.note, 'expires_at', r.expires_at,
                       'by', (select email from auth.users where id = r.created_by)) order by r.id desc)
                       from (select * from public.ds_credit_ledger where user_id = p_user order by id desc limit greatest(1, least(coalesce(p_limit, 50), 200))) r), '[]'::jsonb));
end $$;

-- 최고관리자: 발행(grant) · 회수(revoke, 잔액까지만) · 잔액 맞추기(set, 수정)
create or replace function public.admin_credit_apply(p_email text, p_action text, p_amount int, p_note text, p_expire_days int default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid; bal bigint; diff bigint; exd int; st public.ds_credit_settings; nt text := left(trim(coalesce(p_note, '')), 200);
begin
  if not public.datasmith_is_super_admin() then raise exception 'forbidden'; end if;
  if nt = '' then raise exception 'note_required'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(coalesce(p_email, ''))) limit 1;
  if uid is null then raise exception 'user_not_found'; end if;
  bal := public.ds_credit_bal(uid);
  select * into st from public.ds_credit_settings where id = 1;
  exd := coalesce(p_expire_days, st.expire_days);   -- 비우면 설정값(없으면 기간 없음)
  if exd is not null and (exd < 1 or exd > 3650) then raise exception 'invalid_expire'; end if;
  if p_action = 'grant' then
    if p_amount is null or p_amount < 1 or p_amount > 10000000 then raise exception 'invalid_amount'; end if;
    insert into public.ds_credit_ledger(user_id, amount, kind, note, created_by, expires_at) values (uid, p_amount, 'admin_grant', nt, auth.uid(), case when exd is null then null else now() + make_interval(days => exd) end);
  elsif p_action = 'revoke' then
    if p_amount is null or p_amount < 1 then raise exception 'invalid_amount'; end if;
    if p_amount > bal then raise exception 'exceeds_balance'; end if;
    insert into public.ds_credit_ledger(user_id, amount, kind, note, created_by) values (uid, -p_amount, 'admin_revoke', nt, auth.uid());
  elsif p_action = 'set' then
    if p_amount is null or p_amount < 0 or p_amount > 10000000 then raise exception 'invalid_amount'; end if;
    diff := p_amount - bal;
    if diff = 0 then raise exception 'no_change'; end if;
    insert into public.ds_credit_ledger(user_id, amount, kind, note, created_by, expires_at) values (uid, diff, 'admin_adjust', nt, auth.uid(), case when diff > 0 and exd is not null then now() + make_interval(days => exd) else null end);
  else raise exception 'invalid_action'; end if;
  return jsonb_build_object('user_id', uid, 'balance', public.ds_credit_bal(uid));
end $$;

revoke all on function public.ds_credit_day_ok(uuid, date, text), public.ds_credit_bal(uuid), public.ds_credit_state(), public.admin_credit_settings_get(), public.admin_credit_settings_set(boolean, int, int, int, text, int),
  public.admin_credit_users(text, int), public.admin_credit_ledger(uuid, int), public.admin_credit_apply(text, text, int, text, int) from public, anon;
grant execute on function public.ds_credit_state(), public.admin_credit_settings_get(), public.admin_credit_settings_set(boolean, int, int, int, text, int),
  public.admin_credit_users(text, int), public.admin_credit_ledger(uuid, int), public.admin_credit_apply(text, text, int, text, int) to authenticated;
-- 통합 백업(ds_export_complete)이 크레딧 「설정」표(운영자 설정)를 「확인 필요」로 띄우지 않게 제외 목록에 추가(이미 들어 있으면 건너뜀)
do $$
declare def text; anchor text := chr(39) || 'public.community_categories' || chr(39) || ']';
begin
  if to_regprocedure('public.ds_export_complete()') is null then return; end if;
  def := pg_get_functiondef('public.ds_export_complete()'::regprocedure);
  if position('ds_credit_settings' in def) = 0 and position(anchor in def) > 0 then
    execute replace(def, anchor, chr(39) || 'public.community_categories' || chr(39) || ',' || chr(39) || 'public.ds_credit_settings' || chr(39) || ']');
  end if;
end $$;

notify pgrst, 'reload schema';
