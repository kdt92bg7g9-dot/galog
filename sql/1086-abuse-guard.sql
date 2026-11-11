-- =====================================================================
-- 1086 · 부정 이용 감시(IP 연속 발급·부자연스러운 행동) + 계정 이용 제한 + 이용 시간 부풀리기 차단   (v3.9.1)
-- ■ 무엇을 하나
--   ① IP 감시(자동 발급·체험 종료 설문): 요청한 IP 를 되돌릴 수 없는 값(SHA-256 + 비공개 값)으로만 기록(90일 뒤 자동 삭제)
--      · 같은 IP 에서 24시간 안에 서로 다른 계정이 자동 발급을 기준(기본 2회)보다 많이 받으려 하면 → 그 IP 차단 + 그 IP 로 24시간 안에
--        자동 발급을 받은 계정 모두 이용 제한 + 아직 적용하지 않은 자동 발급 코드 중지
--      · 같은 IP 에서 1시간 안에 설문이 기준(기본 4개 계정)보다 많으면 → IP 차단 + 해당 계정 이용 제한
--      · 설문 제출 직후 사람이 읽을 수 없을 만큼 빠르게(기본 1초 미만) 발급을 요청하면 → 그 계정 이용 제한
--      · 차단된 IP 에서 다시 요청하면 그 계정도 이용 제한
--   ② 이용 제한된 계정: 관리자가 풀기 전까지 모든 서비스 화면 이용 불가(화면 가드) · 코드 적용·자동 발급·크레딧 적립 서버에서 거절
--      · 제한이 걸릴 때마다 최고관리자 알림센터에 알림(사유·계정 이메일 일부 가림)
--   ③ 이용 시간 부풀리기 차단(크레딧 보호): 화면 이용 시간(ds_dwell_add)을 서버 시계 기준으로만 인정 —
--      직전 기록 이후 실제로 흐른 시간보다 많이 쌓이지 않음(여러 탭·여러 서비스를 동시에 열어도 합계가 실제 시간을 넘지 않음)
--      · 크레딧 「기록한 날」 기준도 그날 화면을 실제로 30초 이상 본 경우에만 인정(기록 표시만 보내는 꾸밈 차단) · 제한 계정은 적립 없음
--   ④ 최고관리자: 제한 계정·차단 IP 목록, 풀기(사유 기록), 감시 기준 설정
-- ■ 선행: 1083(ds_is_super_uid) · 1084(크레딧, 있으면 보호 적용) · 1085(체험 종료 자동 발급)
-- ■ 건드리는 기존 함수: ds_dwell_add(본문 교체 — 이용 시간 계산만 서버 시계 기준으로, 최고관리자 제외 규칙 유지),
--    ds_credit_day_ok(1084 가 있을 때 — 기록한 날 판정에 실제 화면 30초 조건 추가 · 제한 계정 제외). 원래 정의는 _ds_fn_1086 에 보관
-- ■ 되돌리기: 1086-abuse-guard-rollback.sql (원래 함수로 복원, 제한·차단 기록 삭제)
-- =====================================================================
do $$ begin
  if to_regclass('public.ds_trial_survey') is null then raise exception '먼저 1085(체험 종료 자동 발급)를 실행해 주세요.'; end if;
  if to_regprocedure('public.ds_is_super_uid(uuid)') is null then raise exception '먼저 1083(ds_is_super_uid)이 필요합니다.'; end if;
  if to_regclass('public.ds_dwell_days') is null then raise exception '먼저 1068(ds_dwell_days)이 필요합니다.'; end if;
end $$;

begin;

-- 0) 원래 함수 보관(되돌리기용, 처음 한 번만)
create table if not exists public._ds_fn_1086 (fn text primary key, def text not null);
alter table public._ds_fn_1086 enable row level security;
revoke all on public._ds_fn_1086 from public, anon, authenticated;
insert into public._ds_fn_1086(fn, def)
select p.oid::regprocedure::text, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('ds_dwell_add', 'ds_credit_day_ok')
on conflict (fn) do nothing;

-- 1) 설정 · 기록 표 -----------------------------------------------------------
create table if not exists public.ds_guard_config (
  id               boolean primary key default true check (id),
  enabled          boolean not null default true,
  ip_issue_limit   int not null default 2  check (ip_issue_limit between 1 and 100),   -- 같은 IP · 24시간 · 서로 다른 계정 자동 발급 허용 수
  ip_survey_limit  int not null default 4  check (ip_survey_limit between 1 and 200),  -- 같은 IP · 1시간 · 서로 다른 계정 설문 허용 수
  min_issue_ms     int not null default 1000 check (min_issue_ms between 0 and 60000), -- 설문 제출 → 발급 요청 최소 간격(밀리초)
  pepper           text not null default (md5(random()::text || clock_timestamp()::text) || md5(random()::text)),
  updated_at       timestamptz not null default now()
);
insert into public.ds_guard_config(id) values (true) on conflict (id) do nothing;
alter table public.ds_guard_config enable row level security;
revoke all on public.ds_guard_config from public, anon, authenticated;

create table if not exists public.ds_guard_events (       -- 감시용 요청 기록(IP 는 되돌릴 수 없는 값) · 90일 뒤 자동 삭제
  id       bigint generated always as identity primary key,
  ip_hash  text,
  user_id  uuid references auth.users(id) on delete set null,
  kind     text not null check (kind in ('trial_survey','trial_issue','blocked_try')),
  at       timestamptz not null default now()
);
create index if not exists ds_guard_events_ip on public.ds_guard_events(ip_hash, kind, at desc);
alter table public.ds_guard_events enable row level security;
revoke all on public.ds_guard_events from public, anon, authenticated;

create table if not exists public.ds_ip_blocks (
  ip_hash    text primary key,
  reason     text not null,
  created_at timestamptz not null default now(),
  lifted_at  timestamptz,
  lifted_by  uuid,
  lift_note  text
);
alter table public.ds_ip_blocks enable row level security;
revoke all on public.ds_ip_blocks from public, anon, authenticated;

create table if not exists public.ds_account_restrictions (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  reason     text not null check (reason in ('ip_issue_burst','ip_survey_burst','too_fast','blocked_ip','manual')),
  detail     text,
  ip_hash    text,
  created_at timestamptz not null default now(),
  lifted_at  timestamptz,
  lifted_by  uuid,
  lift_note  text
);
alter table public.ds_account_restrictions enable row level security;
revoke all on public.ds_account_restrictions from public, anon, authenticated;

create table if not exists public.ds_dwell_clock (         -- 이용 시간 서버 시계(계정당 1줄, 마지막 기록 시각만)
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_at timestamptz not null default now()
);
alter table public.ds_dwell_clock enable row level security;
revoke all on public.ds_dwell_clock from public, anon, authenticated;

-- 2) 도우미 -----------------------------------------------------------------
create or replace function public._ds_req_ip_hash()
returns text language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare h json; ip text; pep text;
begin
  begin h := nullif(current_setting('request.headers', true), '')::json; exception when others then h := null; end;
  if h is null then return null; end if;
  ip := coalesce(h->>'cf-connecting-ip', h->>'x-real-ip', split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1));
  ip := nullif(btrim(ip), '');
  if ip is null then return null; end if;
  select pepper into pep from public.ds_guard_config where id;
  return encode(sha256(convert_to(ip || '|' || coalesce(pep, ''), 'UTF8')), 'hex');
end $f$;
revoke all on function public._ds_req_ip_hash() from public, anon, authenticated;

create or replace function public.ds_is_restricted(p_user uuid)
returns boolean language sql stable security definer set search_path = public, pg_temp as $f$
  select p_user is not null and exists (select 1 from public.ds_account_restrictions r where r.user_id = p_user and r.lifted_at is null)
$f$;
revoke all on function public.ds_is_restricted(uuid) from public, anon, authenticated;

create or replace function public._ds_guard_mask(p_user uuid)
returns text language sql stable security definer set search_path = public, pg_temp as $f$
  select coalesce(left(split_part(email, '@', 1), 2) || '***@' || split_part(email, '@', 2), '알 수 없음') from auth.users where id = p_user
$f$;
revoke all on function public._ds_guard_mask(uuid) from public, anon, authenticated;

-- 계정 이용 제한(최고관리자는 제외) + 최고관리자 알림센터 알림
create or replace function public._ds_guard_restrict(p_user uuid, p_reason text, p_detail text, p_ip text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare label text;
begin
  if p_user is null or public.ds_is_super_uid(p_user) then return; end if;
  insert into public.ds_account_restrictions(user_id, reason, detail, ip_hash)
  values (p_user, p_reason, left(p_detail, 300), p_ip)
  on conflict (user_id) do update set reason = excluded.reason, detail = excluded.detail, ip_hash = excluded.ip_hash,
    created_at = now(), lifted_at = null, lifted_by = null, lift_note = null
  where public.ds_account_restrictions.lifted_at is not null;          -- 이미 제한 중이면 그대로
  if not found then return; end if;
  -- 아직 적용하지 않은 자동 발급 코드 중지
  update public.datasmith_redeem_codes c set status = 'revoked', note = coalesce(note, '') || ' · [부정 이용 감시로 중지]'
   where c.bound_user = p_user and c.status = 'active'
     and not exists (select 1 from public.datasmith_redeem_uses u where u.code_id = c.id);
  label := case p_reason when 'ip_issue_burst' then '같은 IP 에서 자동 발급이 연속으로 요청됨' when 'ip_survey_burst' then '같은 IP 에서 설문이 짧은 시간에 몰림'
                         when 'too_fast' then '사람이 읽을 수 없는 속도로 발급 요청' when 'blocked_ip' then '차단된 IP 에서 다시 요청' else '관리자 제한' end;
  perform public._ds_trial_notify_admins('계정 이용을 제한했어요', format('%s · 사유: %s. 확인 후 서비스 평가 집계 ▸ 부정 이용 감시에서 풀 수 있어요.', public._ds_guard_mask(p_user), label));
end $f$;
revoke all on function public._ds_guard_restrict(uuid, text, text, text) from public, anon, authenticated;

-- 감시 판정: null = 통과, 아니면 오류 코드. (예외를 던지지 않고 돌려줘서 제한·차단 기록이 남도록)
create or replace function public._ds_guard_hit(p_kind text, p_ms_since_survey numeric default null)
returns text language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare uid uuid := auth.uid(); cfg public.ds_guard_config%rowtype; iph text := public._ds_req_ip_hash(); n int; r record;
begin
  if uid is null then return 'LOGIN_REQUIRED'; end if;
  if public.ds_is_super_uid(uid) then return null; end if;
  if public.ds_is_restricted(uid) then return 'ACCOUNT_RESTRICTED'; end if;
  select * into cfg from public.ds_guard_config where id;
  if not coalesce(cfg.enabled, false) then return null; end if;
  if random() < 0.02 then delete from public.ds_guard_events where at < now() - interval '90 days'; end if;

  if iph is not null and exists (select 1 from public.ds_ip_blocks b where b.ip_hash = iph and b.lifted_at is null) then
    insert into public.ds_guard_events(ip_hash, user_id, kind) values (iph, uid, 'blocked_try');
    perform public._ds_guard_restrict(uid, 'blocked_ip', '차단된 IP 에서 ' || p_kind, iph);
    return 'IP_BLOCKED';
  end if;

  if p_kind = 'trial_issue' and p_ms_since_survey is not null and p_ms_since_survey < cfg.min_issue_ms then
    perform public._ds_guard_restrict(uid, 'too_fast', format('설문 제출 후 %s ms 만에 발급 요청', round(p_ms_since_survey)), iph);
    return 'ACCOUNT_RESTRICTED';
  end if;

  insert into public.ds_guard_events(ip_hash, user_id, kind) values (iph, uid, p_kind);
  if iph is null then return null; end if;

  if p_kind = 'trial_issue' then
    select count(distinct user_id) into n from public.ds_guard_events where ip_hash = iph and kind = 'trial_issue' and at > now() - interval '24 hours';
    if n > cfg.ip_issue_limit then
      insert into public.ds_ip_blocks(ip_hash, reason) values (iph, format('24시간 안에 서로 다른 계정 %s개가 자동 발급 요청', n))
      on conflict (ip_hash) do update set reason = excluded.reason, created_at = now(), lifted_at = null, lifted_by = null, lift_note = null;
      for r in select distinct user_id from public.ds_guard_events where ip_hash = iph and kind = 'trial_issue' and at > now() - interval '24 hours' and user_id is not null loop
        perform public._ds_guard_restrict(r.user_id, 'ip_issue_burst', format('같은 IP · 24시간 · 계정 %s개 자동 발급 요청', n), iph);
      end loop;
      return 'IP_BLOCKED';
    end if;
  elsif p_kind = 'trial_survey' then
    select count(distinct user_id) into n from public.ds_guard_events where ip_hash = iph and kind = 'trial_survey' and at > now() - interval '1 hour';
    if n > cfg.ip_survey_limit then
      insert into public.ds_ip_blocks(ip_hash, reason) values (iph, format('1시간 안에 서로 다른 계정 %s개가 설문 제출', n))
      on conflict (ip_hash) do update set reason = excluded.reason, created_at = now(), lifted_at = null, lifted_by = null, lift_note = null;
      for r in select distinct user_id from public.ds_guard_events where ip_hash = iph and kind = 'trial_survey' and at > now() - interval '1 hour' and user_id is not null loop
        perform public._ds_guard_restrict(r.user_id, 'ip_survey_burst', format('같은 IP · 1시간 · 계정 %s개 설문', n), iph);
      end loop;
      return 'IP_BLOCKED';
    end if;
  end if;
  return null;
end $f$;
revoke all on function public._ds_guard_hit(text, numeric) from public, anon, authenticated;

-- 3) 체험 종료 함수에 감시 연결(1085 함수를 감싸지 않고, 1085 안의 호출 지점이 이 함수를 찾아 씀) -------------
--    1085 의 ds_trial_survey_submit / ds_trial_issue_code 는 _ds_guard_hit 가 있으면 자동으로 호출합니다.

-- 4) 제한 계정: 코드 적용 막기(모든 코드) ---------------------------------------
create or replace function public._ds_redeem_restrict_guard()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  if public.ds_is_restricted(new.user_id) then raise exception 'ACCOUNT_RESTRICTED'; end if;
  return new;
end $f$;
revoke all on function public._ds_redeem_restrict_guard() from public, anon, authenticated;
drop trigger if exists ds_redeem_restrict_guard on public.datasmith_redeem_uses;
create trigger ds_redeem_restrict_guard before insert on public.datasmith_redeem_uses
  for each row execute function public._ds_redeem_restrict_guard();

-- 5) 이용자: 내 제한 상태(화면 가드용) -------------------------------------------
create or replace function public.ds_my_restriction()
returns jsonb language sql stable security definer set search_path = public, pg_temp as $f$
  select coalesce((select jsonb_build_object('restricted', true, 'since', r.created_at,
      'reason', case r.reason when 'manual' then '관리자 확인이 필요해요' else '짧은 시간에 비정상적인 요청이 감지됐어요' end)
    from public.ds_account_restrictions r where r.user_id = auth.uid() and r.lifted_at is null), jsonb_build_object('restricted', false))
$f$;
revoke all on function public.ds_my_restriction() from public, anon;
grant execute on function public.ds_my_restriction() to authenticated;

-- 6) 이용 시간: 서버 시계 기준으로만 인정 ---------------------------------------
create or replace function public.ds_dwell_add(p_service text, p_secs int)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $fn$
declare me uuid := auth.uid(); today date := (now() at time zone 'Asia/Seoul')::date; la timestamptz; el numeric; s int;
begin
  if me is null then return; end if;
  if public.ds_is_super_uid(me) then return; end if;                           -- 1083: 최고관리자는 집계 제외
  if p_service is null or not exists (select 1 from public.datasmith_services where key = p_service) then return; end if;
  select last_at into la from public.ds_dwell_clock where user_id = me for update;
  el := case when la is null then 60 else extract(epoch from (now() - la)) end;  -- 직전 기록 이후 실제로 흐른 시간
  s := greatest(0, least(coalesce(p_secs, 0), 180, floor(el * 1.05)::int));          -- 네트워크 지연 오차(5%)만 허용
  insert into public.ds_dwell_clock(user_id, last_at) values (me, now())
  on conflict (user_id) do update set last_at = now();
  if s <= 0 then return; end if;
  insert into public.ds_dwell_days(user_id, service, day, secs) values (me, p_service, today, s)
  on conflict (user_id, service, day) do update set secs = least(public.ds_dwell_days.secs + s, 14400);
  if random() < 0.02 then delete from public.ds_dwell_days where user_id = me and day < today - 180; end if;
end $fn$;
revoke all on function public.ds_dwell_add(text, int) from public, anon;
grant execute on function public.ds_dwell_add(text, int) to authenticated;

-- 7) 크레딧: 기록한 날 = 기록 표시 + 그날 실제 화면 30초 이상, 제한 계정 제외 (1084 가 있을 때만) ------------
do $c$ begin
  if to_regprocedure('public.ds_credit_day_ok(uuid,date,text)') is not null then
    execute $q$
      create or replace function public.ds_credit_day_ok(p_user uuid, p_day date, p_basis text)
      returns boolean language sql stable security definer set search_path = public, pg_temp as $b$
        select not public.ds_is_restricted(p_user) and
          coalesce((select sum(secs) from public.ds_dwell_days where user_id = p_user and day = p_day), 0) >= 30 and
          (p_basis = 'visit' or exists (select 1 from public.ds_engage_days where user_id = p_user and day = p_day))
      $b$;
    $q$;
  end if;
end $c$;

-- 8) 최고관리자 -----------------------------------------------------------------
create or replace function public.ds_guard_admin_list()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('user_id', r.user_id, 'who', public._ds_guard_mask(r.user_id), 'reason', r.reason,
        'detail', r.detail, 'ip', left(r.ip_hash, 10), 'at', r.created_at) order by r.created_at desc), '[]')
      from public.ds_account_restrictions r where r.lifted_at is null),
    'ips', (select coalesce(jsonb_agg(jsonb_build_object('ip', b.ip_hash, 'reason', b.reason, 'at', b.created_at,
        'accounts', (select count(*) from public.ds_account_restrictions r where r.ip_hash = b.ip_hash and r.lifted_at is null)) order by b.created_at desc), '[]')
      from public.ds_ip_blocks b where b.lifted_at is null),
    'lifted', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (
        select jsonb_build_object('who', public._ds_guard_mask(r.user_id), 'reason', r.reason, 'at', r.lifted_at, 'note', r.lift_note) x
        from public.ds_account_restrictions r where r.lifted_at is not null order by r.lifted_at desc limit 30) z),
    'config', (select to_jsonb(c) - 'id' - 'pepper' from public.ds_guard_config c where id));
end $f$;
revoke all on function public.ds_guard_admin_list() from public, anon;
grant execute on function public.ds_guard_admin_list() to authenticated;

create or replace function public.ds_guard_admin_lift(p_user uuid default null, p_ip text default null, p_note text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare me uuid := auth.uid(); na int := 0; ni int := 0;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_user is not null then
    update public.ds_account_restrictions set lifted_at = now(), lifted_by = me, lift_note = left(p_note, 200) where user_id = p_user and lifted_at is null;
    get diagnostics na = row_count;
  end if;
  if p_ip is not null then
    update public.ds_ip_blocks set lifted_at = now(), lifted_by = me, lift_note = left(p_note, 200) where ip_hash = p_ip and lifted_at is null;
    get diagnostics ni = row_count;
  end if;
  return jsonb_build_object('accounts', na, 'ips', ni);
end $f$;
revoke all on function public.ds_guard_admin_lift(uuid, text, text) from public, anon;
grant execute on function public.ds_guard_admin_lift(uuid, text, text) to authenticated;

create or replace function public.ds_guard_admin_restrict(p_email text, p_note text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare u uuid;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  select id into u from auth.users where lower(email) = lower(btrim(p_email));
  if u is null then raise exception 'USER_NOT_FOUND'; end if;
  perform public._ds_guard_restrict(u, 'manual', coalesce(nullif(btrim(p_note), ''), '관리자 수동 제한'), null);
  return jsonb_build_object('ok', true);
end $f$;
revoke all on function public.ds_guard_admin_restrict(text, text) from public, anon;
grant execute on function public.ds_guard_admin_restrict(text, text) to authenticated;

create or replace function public.ds_guard_admin_config(p_enabled boolean default null, p_ip_issue_limit int default null, p_ip_survey_limit int default null, p_min_issue_ms int default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  update public.ds_guard_config set enabled = coalesce(p_enabled, enabled), ip_issue_limit = coalesce(p_ip_issue_limit, ip_issue_limit),
    ip_survey_limit = coalesce(p_ip_survey_limit, ip_survey_limit), min_issue_ms = coalesce(p_min_issue_ms, min_issue_ms), updated_at = now() where id;
  return (select to_jsonb(c) - 'id' - 'pepper' from public.ds_guard_config c where id);
end $f$;
revoke all on function public.ds_guard_admin_config(boolean, int, int, int) from public, anon;
grant execute on function public.ds_guard_admin_config(boolean, int, int, int) to authenticated;

commit;
select '완료: 1086 부정 이용 감시 · 계정 이용 제한 · 이용 시간 서버 시계' as result;
