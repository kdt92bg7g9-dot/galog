-- ============================================================
-- DATASMITH 번들 — 1083 → 1084 → 1085 → 1086 → 1087 → 1088 (한 번에 실행)
-- 순서대로 이어 붙인 것이라 내용은 각 파일과 같아요. 이미 실행한 파일이 있어도 다시 실행해도 안전해요(재실행 안전).
-- 중간에 오류가 나면 거기서 멈추고, 앞 단계는 이미 적용된 상태예요. 오류 문구를 알려 주세요.
-- 되돌리기: 각 파일의 -rollback.sql (뒤 번호부터 거꾸로)
-- ============================================================

-- >>>>>>>>>> 1083-exclude-superadmin-from-analytics.sql >>>>>>>>>>
-- ============================================================
-- 1083-exclude-superadmin-from-analytics.sql — 최고관리자(super_admin) 계정을 접속·이용 분석 지표에서 제외
-- ① 앞으로: 화면 열림·방문 경로·이탈·이벤트·체류 시간 수집 함수 5개가 최고관리자의 요청이면 아무것도 세지 않고 돌아갑니다.
--    (ds_traffic_hit · ds_visit_hit · ds_exit_hit · ds_event_hit · ds_dwell_add)
-- ② 이미 쌓인 기록: 계정 단위로 남은 표(이용한 날·체류 시간)와 회원·가입 수 계산에서 최고관리자 계정을 빼고 보여 줍니다.
--    (admin_usage_summary · admin_growth_summary · admin_growth_trend 3개 함수의 계산만 바뀜 — 저장된 행은 하나도 지우지 않아요)
-- ※ 접속 횟수 표(시간대별 화면 열림·방문 경로·이탈·이벤트)는 계정 정보 없이 합계만 저장돼 있어서, 과거 최고관리자 접속분은 따로 뺄 수 없습니다(이후부터 제외).
-- ※ 「이번 주 목표」 같은 본인용 기록(ds_engage_days)은 그대로 저장되어 본인 화면은 그대로입니다. 분석 계산에서만 뺍니다.
-- 안전장치: 바꾸기 전 원래 함수 정의를 _ds_fn_1083 에 보관(되돌리기: 1083-exclude-superadmin-from-analytics-rollback.sql) · 한 번에 전부 성공하거나 전부 취소 · 여러 번 실행해도 안전
-- ============================================================
begin;

do $a$ begin
  if to_regclass('public.user_roles') is null then raise exception '먼저 권한 표(user_roles)가 필요합니다.'; end if;
end $a$;

create table if not exists public._ds_fn_1083 (fn text primary key, def text not null);
alter table public._ds_fn_1083 enable row level security;
revoke all on public._ds_fn_1083 from public, anon, authenticated;

create or replace function public.ds_is_super_uid(p uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as
$$ select p is not null and exists (select 1 from public.user_roles ur where ur.user_id = p and ur.role = 'super_admin') $$;
revoke all on function public.ds_is_super_uid(uuid) from public, anon, authenticated;

-- 도우미: 함수 정의 안의 표 이름을 「최고관리자 제외 하위 조회」로 바꿈(별칭이 있으면 유지, 없으면 표 이름을 별칭으로)
create or replace function public._ds_wrap_1083(def text, tbl text, col text, als text) returns text
language plpgsql as $f$
declare sub text := '(select x.* from ' || tbl || ' x where not public.ds_is_super_uid(x.' || col || '))'; pat text := replace(tbl, '.', '\.');
begin
  def := regexp_replace(def, pat || '(\s+(?!(where|group|order|union|join|left|right|inner|full|cross|limit|on|having|using|offset|returning|select|set)\M)[a-z_][a-z0-9_]*)', '@@T@@\1', 'gi');
  def := regexp_replace(def, pat || '\M', replace(sub, '\', '\\') || ' ' || als, 'g');
  return replace(def, '@@T@@', sub);
end $f$;

-- ① 수집 함수: 최고관리자 요청이면 세지 않음
do $b$
declare r record; d text; nd text;
begin
  for r in select p.oid, p.proname, p.prorettype from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('ds_traffic_hit','ds_visit_hit','ds_exit_hit','ds_event_hit','ds_dwell_add') loop
    d := pg_get_functiondef(r.oid);
    if position('ds_is_super_uid' in d) > 0 then continue; end if;
    if r.prorettype <> 'void'::regtype then raise exception '% 의 반환 형식이 예상과 달라 중단합니다.', r.proname; end if;
    insert into public._ds_fn_1083(fn, def) values (r.oid::regprocedure::text, d) on conflict (fn) do nothing;
    nd := regexp_replace(d, '\mbegin\M', E'begin\n  if auth.uid() is not null and public.ds_is_super_uid(auth.uid()) then return; end if;', 'i');
    if nd = d then raise exception '% 에서 시작 위치를 찾지 못해 중단합니다.', r.proname; end if;
    execute nd;
  end loop;
end $b$;

-- ② 집계 함수: 계정 단위 계산에서 최고관리자 제외
do $c$
declare r record; d text; nd text;
begin
  for r in select p.oid, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('admin_usage_summary','admin_growth_summary','admin_growth_trend') loop
    d := pg_get_functiondef(r.oid);
    if position('ds_is_super_uid' in d) > 0 then continue; end if;
    insert into public._ds_fn_1083(fn, def) values (r.oid::regprocedure::text, d) on conflict (fn) do nothing;
    nd := public._ds_wrap_1083(d, 'public.ds_engage_days', 'user_id', 'ds_engage_days');
    nd := public._ds_wrap_1083(nd, 'public.ds_dwell_days', 'user_id', 'ds_dwell_days');
    nd := public._ds_wrap_1083(nd, 'auth.users', 'id', 'users');
    nd := regexp_replace(nd, '(from public\.datasmith_entitlements e where e\.source = ''free7'')', '\1 and not public.ds_is_super_uid(e.user_id)');
    nd := regexp_replace(nd, '(from public\.datasmith_notifications where created_at >= now\(\) - make_interval\(days => n\))', '\1 and not public.ds_is_super_uid(user_id)');
    nd := regexp_replace(nd, '(from datasmith_pet\.user_state);', '\1 where not public.ds_is_super_uid(user_id);');
    if nd = d then raise exception '% 의 계산식을 찾지 못해 중단합니다.', r.proname; end if;
    execute nd;
  end loop;
end $c$;

drop function if exists public._ds_wrap_1083(text, text, text, text);
commit;

-- >>>>>>>>>> 1084-credits.sql >>>>>>>>>>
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

-- >>>>>>>>>> 1085-trial-end-redeem.sql >>>>>>>>>>
-- =====================================================================
-- 1085 · 7일 무료 체험 종료 → 설문 → 플랜 추천 → Redeem Code 자동 발급   (v3.9.0)
-- ■ 무엇을 하나
--   · 7일 무료 체험(Free)이 끝났고 다른 이용 권한이 없는 이용자에게 화면이 「체험 종료」 안내를 띄울 수 있게 상태를 알려 줍니다(ds_trial_state).
--   · 「Redeem Code 요청하기」 → 짧은 설문(사용 편의 · 유료화 시 희망 월 금액 · 가장 관심 있는 서비스 · 개선할 점)을 저장(ds_trial_survey_submit)
--   · 체험 기간에 실제로 쓴 서비스(화면을 1분 이상 본 날 또는 기록을 저장한 날이 있는 서비스)를 찾아, 그 개수가 모두 들어가는
--     가장 작은 등급(Plus → Premium → Elite → Master)을 추천합니다. 등급별 서비스 개수는 기존 규칙(tier_slots)을 그대로 씁니다.
--   · 이용자가 「네」(추천 플랜) 또는 「아니요, 다른 서비스도 써 볼래요」(서비스 직접 선택)를 고르면, 그 서비스가 모두 열리는 등급의
--     Redeem Code 를 1개(1회용) 자동 발급합니다(ds_trial_issue_code). 계정당 1번만 발급하며, 다시 누르면 이미 발급한 코드를 돌려줍니다.
--   · 발급한 코드의 메모(note)에 「자동 발급」 사유·선택 방식·등급·대상 서비스·기간·설문 ID 를 자세히 남깁니다(관리자 코드 목록에서 확인).
--   · 최고관리자: 설문 집계(ds_trial_survey_summary) · 응답 목록(ds_trial_survey_list, 이메일 없음) · 자동 발급 켜기/끄기·기간 설정(ds_trial_set_config)
-- ■ 기본 설정(관리자 화면에서 바꿀 수 있음): 자동 발급 켜짐 · 코드로 여는 이용 기간 90일 · 코드 사용 기한(발급 후) 30일
-- ■ 안전장치(v3.9.1 보완)
--   · 코드는 화면에 보여 주지 않고, 「지금 바로 시작하기」를 누르면 서버가 그 계정에 바로 적용합니다(ds_trial_apply) → 남에게 넘길 수 없음.
--   · 자동 발급은 Premium 까지만(설정 가능). Elite 이상이 필요한 경우(추천·직접 선택 모두)는 발급하지 않고 「팀 확인 요청」으로 저장하고
--     최고관리자에게 알립니다. 이용자 화면은 메신저(실시간 문의)로 안내합니다.
--   · 자동 발급 코드는 발급한 계정에만 묶입니다(bound_user). 다른 계정에서 입력하면 「CODE_BOUND_OTHER」로 거절(사유 표시).
--   · 재가입·여러 계정 악용 방지: 자동 발급 때 이메일을 되돌릴 수 없는 값(SHA-256 + 비공개 값)으로 바꿔 보관하고(탈퇴 후에도 2년),
--     같은 이메일(지메일 점·+ 별칭 포함)로 다시 요청하면 팀 확인으로 넘깁니다. 체험 기간에 기록을 한 번도 저장하지 않은 계정도 팀 확인.
--   · 적용하지 않은 채 코드 사용 기한이 지나면, 적용할 때 1번만 기한을 자동 연장합니다.
--   · Business 패밀리(사업장 초대 멤버)도 개인 7일 체험을 썼다면 개인 서비스 안내를 받습니다(사업장 이용과 별개 · 화면에 함께 안내).
--   · 하루 자동 발급이 기준(기본 20개)을 넘으면 최고관리자에게 알림, 더 많아지면(기본 50개) 자동 발급을 스스로 멈추고 알립니다.
-- ■ 이 파일은 1085 첫 판(v3.9.0)을 이미 실행했어도 다시 실행하면 보완판으로 바뀝니다(데이터 유지).
-- ■ 건드리지 않는 것: 기존 표·함수·데이터. 새 표 2개 + 새 함수만 추가합니다. 코드 적용은 기존 redeem_code 를 그대로 씁니다. 재실행 안전.
-- ■ 선행: 999(멤버십) · 1020(등급별 개수) · 1060(ds_engage_days) · 1068(ds_dwell_days) · 1074(이름 변경 datasmith_…) · 1077(서비스 구분값 통일)
-- ■ 되돌리기: 1085-trial-end-redeem-rollback.sql (이미 발급된 코드는 남습니다 — 관리자 코드 목록에서 중지할 수 있어요)
-- =====================================================================
do $$ begin
  if to_regclass('public.datasmith_redeem_codes') is null then raise exception '먼저 1074(이름 변경: datasmith_redeem_codes)가 필요합니다.'; end if;
  if to_regclass('public.datasmith_free_used') is null then raise exception '먼저 999·1074(datasmith_free_used)가 필요합니다.'; end if;
  if to_regprocedure('public.tier_slots(text)') is null then raise exception '먼저 1020(tier_slots)이 필요합니다.'; end if;
  if to_regprocedure('public.counted_services()') is null then raise exception '먼저 1020(counted_services)이 필요합니다.'; end if;
  if to_regprocedure('public.datasmith_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(datasmith_is_super_admin)가 필요합니다.'; end if;
  if to_regclass('public.ds_dwell_days') is null then raise exception '먼저 1068(ds_dwell_days)이 필요합니다.'; end if;
  if to_regclass('public.ds_engage_days') is null then raise exception '먼저 1060(ds_engage_days)이 필요합니다.'; end if;
end $$;

begin;

-- 1) 설정 (한 줄) ---------------------------------------------------------
create table if not exists public.ds_trial_config (
  id               boolean primary key default true check (id),
  enabled          boolean not null default true,          -- 자동 발급 켜기/끄기
  duration_days    int not null default 90  check (duration_days between 1 and 3650),   -- 코드로 여는 이용 기간
  code_valid_days  int not null default 30  check (code_valid_days between 1 and 365),  -- 발급 후 코드 사용 기한
  min_secs         int not null default 60  check (min_secs between 0 and 3600),        -- 「이용한 서비스」로 볼 하루 최소 화면 시간(초)
  updated_at       timestamptz not null default now()
);
alter table public.ds_trial_config add column if not exists max_custom_tier text not null default 'premium';
alter table public.ds_trial_config add column if not exists alert_daily int not null default 20;
alter table public.ds_trial_config add column if not exists pause_daily int not null default 50;
alter table public.ds_trial_config add column if not exists last_alert_at timestamptz;
alter table public.ds_trial_config add column if not exists require_records boolean not null default true;   -- 체험 중 기록 저장 1일 이상일 때만 자동 발급
alter table public.ds_trial_config add column if not exists pepper text not null default (md5(random()::text || clock_timestamp()::text) || md5(random()::text));
alter table public.ds_trial_config drop constraint if exists ds_trial_config_cap_chk;
alter table public.ds_trial_config add constraint ds_trial_config_cap_chk check (max_custom_tier in ('plus','premium','elite','master') and alert_daily between 1 and 10000 and pause_daily between 1 and 10000);
insert into public.ds_trial_config(id) values (true) on conflict (id) do nothing;
alter table public.ds_trial_config enable row level security;
revoke all on public.ds_trial_config from public, anon, authenticated;

-- 2) 설문 + 발급 기록 (계정당 1줄) -------------------------------------------
create table if not exists public.ds_trial_survey (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null unique references auth.users(id) on delete cascade,
  ease              int  not null check (ease between 1 and 5),                    -- 사용 편의(1 매우 불편 ~ 5 불편 없음)
  price_band        text not null check (price_band in ('free','p1','p2','p3','p4','p5','custom')),
  price_krw         int  check (price_krw between 0 and 1000000),
  fav_service       text check (fav_service is null or fav_service ~ '^[a-z]{2,20}$'),
  improve           text check (improve is null or char_length(improve) <= 500),
  used_services     text[] not null default '{}',                                  -- 체험 기간에 실제로 쓴 서비스(자동 판정)
  recommended_tier  text,
  choice            text check (choice is null or choice in ('recommended','custom')),
  selected_services text[],
  issued_tier       text,
  code_id           uuid references public.datasmith_redeem_codes(id) on delete set null,
  app_version       text check (app_version is null or char_length(app_version) <= 20),
  trial_ended_at    timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  issued_at         timestamptz
);
alter table public.ds_trial_survey add column if not exists reissued int not null default 0;
alter table public.ds_trial_survey add column if not exists review_requested_at timestamptz;
alter table public.ds_trial_survey add column if not exists review_reason text check (review_reason is null or review_reason in ('tier','repeat','no_record'));
alter table public.ds_trial_survey drop constraint if exists ds_trial_survey_choice_check;
alter table public.ds_trial_survey add constraint ds_trial_survey_choice_check check (choice is null or choice in ('recommended','custom','review'));
create index if not exists ds_trial_survey_time on public.ds_trial_survey(created_at desc);
create index if not exists ds_trial_survey_issued on public.ds_trial_survey(issued_at desc) where issued_at is not null;
alter table public.ds_trial_survey enable row level security;
revoke all on public.ds_trial_survey from public, anon, authenticated;   -- 표 직접 접근 없음 — 아래 함수로만

-- 2-1) 재가입 악용 방지 장부(이메일 원문 없음 · 계정과 연결 없음 · 탈퇴해도 남음, 2년 뒤 자동 삭제)
create table if not exists public.ds_trial_issue_ledger (
  email_hash text primary key check (email_hash ~ '^[0-9a-f]{64}$'),
  first_at   timestamptz not null default now(),
  last_at    timestamptz not null default now(),
  issues     int not null default 1
);
alter table public.ds_trial_issue_ledger enable row level security;
revoke all on public.ds_trial_issue_ledger from public, anon, authenticated;

-- 2-2) 자동 발급 코드를 발급 계정에 묶기: 묶인 코드는 다른 계정의 사용 기록이 생기지 않게 막음(기존 redeem_code 는 그대로)
alter table public.datasmith_redeem_codes add column if not exists bound_user uuid;
create or replace function public._ds_redeem_bound_guard()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
declare b uuid;
begin
  select bound_user into b from public.datasmith_redeem_codes where id = new.code_id;
  if b is not null and b <> new.user_id then raise exception 'CODE_BOUND_OTHER'; end if;
  return new;
end $f$;
revoke all on function public._ds_redeem_bound_guard() from public, anon, authenticated;
drop trigger if exists ds_redeem_bound_guard on public.datasmith_redeem_uses;
create trigger ds_redeem_bound_guard before insert on public.datasmith_redeem_uses
  for each row execute function public._ds_redeem_bound_guard();

-- 3) 내부 도우미 -----------------------------------------------------------
-- 이메일 → 되돌릴 수 없는 값(지메일 점·+별칭, 그 밖의 +별칭은 같은 주소로 봄)
create or replace function public._ds_trial_email_hash(p_uid uuid)
returns text language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare e text; l text; d text; pep text;
begin
  select lower(btrim(email)) into e from auth.users where id = p_uid;
  if e is null or position('@' in e) = 0 then return null; end if;
  l := split_part(e, '@', 1); d := split_part(e, '@', 2);
  l := split_part(l, '+', 1);
  if d in ('gmail.com', 'googlemail.com') then l := replace(l, '.', ''); d := 'gmail.com'; end if;
  select pepper into pep from public.ds_trial_config where id;
  return encode(sha256(convert_to(l || '@' || d || '|' || coalesce(pep, ''), 'UTF8')), 'hex');
end $f$;
revoke all on function public._ds_trial_email_hash(uuid) from public, anon, authenticated;

-- 체험 기간(시작~종료) 계산: 시작 = 무료 체험 시작 시각, 종료 = free7 권한의 가장 늦은 만료(없으면 시작+7일)
create or replace function public._ds_trial_window(p_uid uuid, out started timestamptz, out ended timestamptz)
language sql stable security definer set search_path = public, pg_temp as $f$
  select f.used_at,
         coalesce((select max(e.expires_at) from public.datasmith_entitlements e
                   where e.user_id = p_uid and e.source = 'free7'), f.used_at + interval '7 days')
  from public.datasmith_free_used f where f.user_id = p_uid;
$f$;
revoke all on function public._ds_trial_window(uuid) from public, anon, authenticated;

-- 체험이 끝났고(무료 권한 만료) 다른 이용 권한이 없는 Free 이용자인가
create or replace function public._ds_trial_expired(p_uid uuid)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare w record;
begin
  if p_uid is null then return false; end if;
  if exists (select 1 from public.datasmith_memberships m
             where m.user_id = p_uid and m.tier <> 'free' and m.status in ('active','grandfathered')) then return false; end if;
  select * into w from public._ds_trial_window(p_uid);
  if w.started is null then return false; end if;                 -- 체험을 시작한 적 없음
  if w.ended > now() then return false; end if;                   -- 아직 체험 중
  if exists (select 1 from public.datasmith_entitlements e        -- 다른 이용 권한(관리자 부여 등)이 살아 있음
             where e.user_id = p_uid and (e.expires_at is null or e.expires_at > now())) then return false; end if;
  return true;
end $f$;
revoke all on function public._ds_trial_expired(uuid) from public, anon, authenticated;

-- 체험 기간에 실제로 쓴 서비스(Business 제외, 등급 계산 대상만)
create or replace function public._ds_trial_used(p_uid uuid)
returns text[] language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare w record; ms int; d0 date; d1 date; res text[];
begin
  select * into w from public._ds_trial_window(p_uid);
  if w.started is null then return '{}'; end if;
  select min_secs into ms from public.ds_trial_config where id;
  d0 := (w.started at time zone 'Asia/Seoul')::date; d1 := (w.ended at time zone 'Asia/Seoul')::date;
  select coalesce(array_agg(s order by s), '{}') into res from (
    select distinct x.service as s from (
      select service from public.ds_dwell_days where user_id = p_uid and day between d0 and d1 and secs >= coalesce(ms, 60)
      union all
      select service from public.ds_engage_days where user_id = p_uid and day between d0 and d1
    ) x where x.service = any(public.counted_services())
  ) t;
  return res;
end $f$;
revoke all on function public._ds_trial_used(uuid) from public, anon, authenticated;

-- 서비스 k개가 모두 들어가는 가장 작은 등급
create or replace function public._ds_trial_tier_for(p_k int)
returns text language plpgsql stable set search_path = public, pg_temp as $f$
declare n int := coalesce(array_length(public.counted_services(), 1), 0); k int := greatest(1, coalesce(p_k, 1));
begin
  if k >= n then return 'master'; end if;
  if k <= public.tier_slots('plus') then return 'plus'; end if;
  if k <= public.tier_slots('premium') then return 'premium'; end if;
  if k <= public.tier_slots('elite') then return 'elite'; end if;
  return 'master';
end $f$;
revoke all on function public._ds_trial_tier_for(int) from public, anon, authenticated;

create or replace function public._ds_trial_rank(p_tier text)
returns int language sql immutable as $f$ select case p_tier when 'plus' then 1 when 'premium' then 2 when 'elite' then 3 when 'master' then 4 else 9 end $f$;
revoke all on function public._ds_trial_rank(text) from public, anon, authenticated;

-- 최고관리자 알림(알림 함수가 있을 때만, 실패해도 본 작업은 계속)
create or replace function public._ds_trial_notify_admins(p_title text, p_body text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare fn text; a record;
begin
  fn := case when to_regprocedure('public.datasmith_notif_insert(uuid,text,text,text,text,text,text,uuid)') is not null then 'datasmith_notif_insert'
             when to_regprocedure('public.livera_notif_insert(uuid,text,text,text,text,text,text,uuid)') is not null then 'livera_notif_insert' end;
  if fn is null or to_regclass('public.user_roles') is null then return; end if;
  for a in select distinct user_id from public.user_roles where role = 'super_admin' loop
    begin
      execute format('select public.%I($1,$2,$3,$4,$5,$6,$7,$8)', fn) using a.user_id, 'os', p_title, p_body, '/admin-feedback.html', 'os', null::text, null::uuid;
    exception when others then null;
    end;
  end loop;
end $f$;
revoke all on function public._ds_trial_notify_admins(text, text) from public, anon, authenticated;

-- 1086(부정 이용 감시)이 설치돼 있으면 감시 판정을 받음(없으면 통과). 오류 코드를 돌려줌(null = 통과)
create or replace function public._ds_trial_guard(p_kind text, p_ms numeric)
returns text language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare g text;
begin
  if to_regprocedure('public._ds_guard_hit(text,numeric)') is null then return null; end if;
  execute 'select public._ds_guard_hit($1, $2)' into g using p_kind, p_ms;
  return g;
end $f$;
revoke all on function public._ds_trial_guard(text, numeric) from public, anon, authenticated;

create or replace function public._ds_trial_rec(p_used text[])
returns jsonb language sql stable security definer set search_path = public, pg_temp as $f$
  select jsonb_build_object(
    'used', to_jsonb(coalesce(p_used, '{}')),
    'tier', case when coalesce(array_length(p_used, 1), 0) = 0 then null else public._ds_trial_tier_for(array_length(p_used, 1)) end,
    'services', (select coalesce(jsonb_agg(jsonb_build_object('key', key, 'label', label) order by sort), '[]'::jsonb)
                   from public.datasmith_services where counted and active),
    'slots', jsonb_build_object('plus', public.tier_slots('plus'), 'premium', public.tier_slots('premium'),
                                'elite', public.tier_slots('elite'), 'master', public.tier_slots('master')),
    'cap', (select max_custom_tier from public.ds_trial_config where id));
$f$;
revoke all on function public._ds_trial_rec(text[]) from public, anon, authenticated;

-- 4) 이용자 함수 -----------------------------------------------------------
-- 발급 정보(코드 본문은 보내지 않음 — 끝 4자리만)
create or replace function public._ds_trial_issued_json(p_s public.ds_trial_survey, p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare c public.datasmith_redeem_codes%rowtype;
begin
  if p_s.code_id is null then return null; end if;
  select * into c from public.datasmith_redeem_codes where id = p_s.code_id;
  if c.id is null then return null; end if;
  return jsonb_build_object('code_hint', right(c.code, 4), 'tier', c.tier, 'slots', public.tier_slots(c.tier),
    'services', to_jsonb(coalesce(p_s.selected_services, '{}')), 'duration_days', c.duration_days, 'code_expires_at', c.expires_at,
    'status', c.status, 'expired', (c.expires_at is not null and c.expires_at < now()), 'extend_left', greatest(0, 1 - p_s.reissued),
    'redeemed', exists (select 1 from public.datasmith_redeem_uses u where u.code_id = c.id and u.user_id = p_uid));
end $f$;
revoke all on function public._ds_trial_issued_json(public.ds_trial_survey, uuid) from public, anon, authenticated;

-- 지금 체험 종료 안내를 띄울지 + 진행 상태
create or replace function public.ds_trial_state()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare uid uuid := auth.uid(); s public.ds_trial_survey%rowtype; cfg public.ds_trial_config%rowtype; w record; iss jsonb; fam boolean;
begin
  if uid is null or public.datasmith_is_super_admin() then return jsonb_build_object('show', false); end if;
  if not public._ds_trial_expired(uid) then return jsonb_build_object('show', false); end if;
  if to_regprocedure('public.ds_is_restricted(uuid)') is not null then
    execute 'select public.ds_is_restricted($1)' into fam using uid;
    if fam then return jsonb_build_object('show', false); end if;
  end if;
  fam := false;
  if to_regprocedure('public.biz_is_member()') is not null then
    begin execute 'select coalesce(public.biz_is_member(), false)' into fam; exception when others then fam := false; end;
  end if;
  select * into cfg from public.ds_trial_config where id;
  select * into w from public._ds_trial_window(uid);
  select * into s from public.ds_trial_survey where user_id = uid;
  iss := case when s.id is null then null else public._ds_trial_issued_json(s, uid) end;
  return jsonb_build_object(
    'show', true, 'ended_at', w.ended, 'enabled', coalesce(cfg.enabled, false), 'biz_family', coalesce(fam, false),
    'survey_done', s.id is not null,
    'rec', case when s.id is null then null else public._ds_trial_rec(s.used_services) end,
    'review', case when s.choice = 'review' and s.code_id is null then jsonb_build_object('services', to_jsonb(coalesce(s.selected_services, '{}')), 'at', s.review_requested_at, 'reason', s.review_reason) end,
    'issued', iss);
end $f$;
revoke all on function public.ds_trial_state() from public, anon;
grant execute on function public.ds_trial_state() to authenticated;

-- 설문 제출(발급 전까지는 다시 제출하면 고쳐 씀) → 추천 결과 반환
create or replace function public.ds_trial_survey_submit(
  p_ease int, p_price_band text, p_price_krw int default null, p_fav text default null,
  p_improve text default null, p_app_version text default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare uid uuid := auth.uid(); used text[]; w record; t text; done uuid; g text;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  if not public._ds_trial_expired(uid) then raise exception 'NOT_ELIGIBLE'; end if;
  if p_ease is null or p_ease not between 1 and 5 then raise exception 'INVALID_EASE'; end if;
  if p_price_band is null or p_price_band not in ('free','p1','p2','p3','p4','p5','custom') then raise exception 'INVALID_PRICE'; end if;
  if p_price_band = 'custom' and (p_price_krw is null or p_price_krw not between 0 and 1000000) then raise exception 'INVALID_PRICE'; end if;
  if p_fav is not null and p_fav not in (select key from public.datasmith_services where active) then raise exception 'INVALID_SERVICE'; end if;
  select code_id into done from public.ds_trial_survey where user_id = uid;
  if done is null then
    g := public._ds_trial_guard('trial_survey', null);
    if g is not null then return jsonb_build_object('error', g); end if;   -- 예외 대신 돌려줘서 감시 기록이 남게 함
  end if;
  t := nullif(btrim(coalesce(p_improve, '')), '');                   -- 연락처·주민번호·이메일 형식 자동 가림
  if t is not null then
    t := left(t, 500);
    t := regexp_replace(t, '\d{6}\s*-?\s*[1-8]\d{6}', '[가림]', 'g');
    t := regexp_replace(t, '01[016789]\s*-?\s*\d{3,4}\s*-?\s*\d{4}', '[가림]', 'g');
    t := regexp_replace(t, '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', '[가림]', 'g');
  end if;
  used := public._ds_trial_used(uid);
  select * into w from public._ds_trial_window(uid);
  insert into public.ds_trial_survey(user_id, ease, price_band, price_krw, fav_service, improve, used_services, recommended_tier, app_version, trial_ended_at)
  values (uid, p_ease, p_price_band, case when p_price_band = 'custom' then p_price_krw end, p_fav, t, used,
          case when coalesce(array_length(used, 1), 0) = 0 then null else public._ds_trial_tier_for(array_length(used, 1)) end,
          left(p_app_version, 20), w.ended)
  on conflict (user_id) do update set
    ease = excluded.ease, price_band = excluded.price_band, price_krw = excluded.price_krw, fav_service = excluded.fav_service,
    improve = excluded.improve, used_services = excluded.used_services, recommended_tier = excluded.recommended_tier,
    app_version = excluded.app_version, updated_at = now()
  where public.ds_trial_survey.code_id is null;   -- 이미 코드를 받았으면 설문은 그대로 둠
  return public._ds_trial_rec(used) || jsonb_build_object('already_issued', done is not null);
end $f$;
revoke all on function public.ds_trial_survey_submit(int, text, int, text, text, text) from public, anon;
grant execute on function public.ds_trial_survey_submit(int, text, int, text, text, text) to authenticated;

-- 코드 자동 발급(계정당 1번). p_choice: 'recommended'(체험 중 쓴 서비스 기준) | 'custom'(직접 고른 서비스)
-- 직접 선택이 상한 등급(max_custom_tier)을 넘으면 발급하지 않고 「팀 확인 요청」으로 저장합니다.
create or replace function public.ds_trial_issue_code(p_choice text, p_services text[] default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare
  uid uuid := auth.uid(); s public.ds_trial_survey%rowtype; cfg public.ds_trial_config%rowtype;
  svc text[] := '{}'; x text; tier text; code text; newid uuid; labels text; tries int := 0; allsvc text[] := public.counted_services(); n24 int;
  eh text; reason text; g text;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  select * into s from public.ds_trial_survey where user_id = uid for update;
  if s.id is null then raise exception 'SURVEY_REQUIRED'; end if;
  if s.code_id is not null then                                    -- 이미 발급 → 같은 발급 정보를 돌려줌
    return public._ds_trial_issued_json(s, uid) || jsonb_build_object('again', true);
  end if;
  if not public._ds_trial_expired(uid) then raise exception 'NOT_ELIGIBLE'; end if;
  select * into cfg from public.ds_trial_config where id;
  if not coalesce(cfg.enabled, false) then raise exception 'AUTO_ISSUE_OFF'; end if;
  if p_choice is null or p_choice not in ('recommended','custom') then raise exception 'INVALID_CHOICE'; end if;
  g := public._ds_trial_guard('trial_issue', extract(epoch from (now() - s.updated_at)) * 1000);
  if g is not null then return jsonb_build_object('error', g); end if;

  if p_choice = 'recommended' then
    svc := public._ds_trial_used(uid);
  else
    foreach x in array coalesce(p_services, '{}') loop
      if not (x = any(allsvc)) then raise exception 'INVALID_SERVICE'; end if;
      if not (x = any(svc)) then svc := array_append(svc, x); end if;
    end loop;
  end if;
  if coalesce(array_length(svc, 1), 0) = 0 then raise exception 'SERVICE_SELECT_REQUIRED'; end if;
  tier := public._ds_trial_tier_for(array_length(svc, 1));
  select string_agg(coalesce(ds.label, v), ', ' order by coalesce(ds.sort, 999)) into labels
    from unnest(svc) v left join public.datasmith_services ds on ds.key = v;

  -- 자동 발급 조건: ① 등급이 상한(기본 Premium) 이하 ② 같은 이메일로 자동 발급받은 적 없음 ③ 체험 중 기록 저장 1일 이상(설정 시)
  eh := public._ds_trial_email_hash(uid);
  reason := case
    when public._ds_trial_rank(tier) > public._ds_trial_rank(cfg.max_custom_tier) then 'tier'
    when eh is not null and exists (select 1 from public.ds_trial_issue_ledger l where l.email_hash = eh) then 'repeat'
    when cfg.require_records and not exists (
      select 1 from public.ds_engage_days g, public._ds_trial_window(uid) w
       where g.user_id = uid and g.day between (w.started at time zone 'Asia/Seoul')::date and (w.ended at time zone 'Asia/Seoul')::date) then 'no_record'
  end;
  if reason is not null then
    update public.ds_trial_survey set choice = 'review', selected_services = svc, review_requested_at = now(), review_reason = reason, updated_at = now() where id = s.id;
    perform public._ds_trial_notify_admins('체험 종료 · 팀 확인 요청',
      format('%s · %s개(%s) → %s 등급 요청. 메신저 문의가 오면 확인 후 발급해 주세요(서비스 평가 집계 ▸ 체험 종료 설문).',
        case reason when 'tier' then 'Elite 이상(자동 발급 상한 ' || initcap(cfg.max_custom_tier) || ' 초과)' when 'repeat' then '같은 이메일로 자동 발급 이력 있음' else '체험 중 저장한 기록 없음' end,
        array_length(svc, 1), labels, initcap(tier)));
    return jsonb_build_object('review', true, 'reason', reason, 'tier', tier, 'services', to_jsonb(svc), 'cap', cfg.max_custom_tier);
  end if;

  loop                                                             -- 겹치지 않는 코드 만들기(DS-XXXX-XXXX-XXXX)
    tries := tries + 1;
    code := 'DS-' || upper(substr(md5(gen_random_uuid()::text), 1, 4)) || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 4))
            || '-' || upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 4));
    begin
      insert into public.datasmith_redeem_codes(code, tier, max_uses, duration_days, expires_at, note, created_by, bound_user)
      values (code, tier, 1, cfg.duration_days, now() + make_interval(days => cfg.code_valid_days),
        format('[자동 발급] 7일 무료 체험 종료 후 「Redeem Code 요청하기」 설문 제출에 따른 자동 발급 · 선택: %s · 등급: %s(서비스 %s개까지) · 대상 서비스: %s · 1회용 · 발급 계정 전용(다른 계정 적용 불가) · 서버에서 직접 적용(코드 비공개) · 이용 기간 %s일 · 코드 사용 기한 %s · 설문 ID %s · 사용 편의 %s/5',
          case p_choice when 'recommended' then '추천 플랜 수락(체험 기간에 이용한 서비스 기준)' else '다른 서비스 직접 선택(향후 이용 희망)' end,
          initcap(tier), public.tier_slots(tier), labels, cfg.duration_days,
          to_char((now() + make_interval(days => cfg.code_valid_days)) at time zone 'Asia/Seoul', 'YYYY-MM-DD'), s.id, s.ease),
        null, uid)
      returning id into newid;
      exit;
    exception when unique_violation then
      if tries >= 5 then raise exception 'CODE_GEN_FAILED'; end if;
    end;
  end loop;

  update public.ds_trial_survey set choice = p_choice, selected_services = svc, issued_tier = tier, code_id = newid,
         issued_at = now(), review_reason = null, updated_at = now() where id = s.id returning * into s;
  if eh is not null then
    insert into public.ds_trial_issue_ledger(email_hash) values (eh)
    on conflict (email_hash) do update set last_at = now(), issues = public.ds_trial_issue_ledger.issues + 1;
  end if;
  if random() < 0.02 then delete from public.ds_trial_issue_ledger where last_at < now() - interval '2 years'; end if;

  -- 대량 발급 감시: 24시간 발급 수가 기준을 넘으면 알림(6시간에 1번), 멈춤 기준을 넘으면 자동 발급 끄기
  select count(*) into n24 from public.ds_trial_survey where issued_at > now() - interval '24 hours';
  if n24 >= cfg.pause_daily then
    update public.ds_trial_config set enabled = false, last_alert_at = now(), updated_at = now() where id;
    perform public._ds_trial_notify_admins('체험 종료 자동 발급을 멈췄어요', format('최근 24시간 자동 발급이 %s개로 멈춤 기준(%s개)에 닿았어요. 악용 여부를 확인한 뒤 서비스 평가 집계에서 다시 켜 주세요.', n24, cfg.pause_daily));
  elsif n24 >= cfg.alert_daily and (cfg.last_alert_at is null or cfg.last_alert_at < now() - interval '6 hours') then
    update public.ds_trial_config set last_alert_at = now() where id;
    perform public._ds_trial_notify_admins('체험 종료 자동 발급이 많아요', format('최근 24시간 자동 발급 %s개(알림 기준 %s개). 같은 시간대 가입이 몰렸는지 확인해 주세요.', n24, cfg.alert_daily));
  end if;

  return public._ds_trial_issued_json(s, uid) || jsonb_build_object('again', false);
end $f$;
revoke all on function public.ds_trial_issue_code(text, text[]) from public, anon;
grant execute on function public.ds_trial_issue_code(text, text[]) to authenticated;

-- 발급된 코드를 이 계정에 바로 적용(코드 본문은 이용자에게 보이지 않음). 기존 redeem_code 를 그대로 사용.
-- p_services: Plus·Premium·Elite 는 등급 개수만큼(발급 때 고른 서비스 포함), Master 는 무시.
create or replace function public.ds_trial_apply(p_services text[] default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare uid uuid := auth.uid(); s public.ds_trial_survey%rowtype; c public.datasmith_redeem_codes%rowtype; cfg public.ds_trial_config%rowtype; svc text[]; x text;
begin
  if uid is null then raise exception 'LOGIN_REQUIRED'; end if;
  select * into s from public.ds_trial_survey where user_id = uid for update;
  if s.id is null or s.code_id is null then raise exception 'NOT_ISSUED'; end if;
  select * into c from public.datasmith_redeem_codes where id = s.code_id for update;
  if c.id is null or c.status <> 'active' then raise exception 'CODE_INVALID'; end if;
  if exists (select 1 from public.datasmith_redeem_uses u where u.code_id = c.id and u.user_id = uid) then
    return jsonb_build_object('ok', true, 'tier', c.tier, 'already', true);
  end if;
  if c.expires_at is not null and c.expires_at < now() then           -- 적용 안 한 채 기한이 지났으면 1번만 자동 연장
    if s.reissued >= 1 then raise exception 'CODE_EXPIRED'; end if;
    select * into cfg from public.ds_trial_config where id;
    update public.datasmith_redeem_codes
       set expires_at = now() + make_interval(days => coalesce(cfg.code_valid_days, 30)),
           note = coalesce(note, '') || format(' · [기한 1회 자동 연장 %s]', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM-DD'))
     where id = c.id;
    update public.ds_trial_survey set reissued = reissued + 1, updated_at = now() where id = s.id;
  end if;
  svc := coalesce(s.selected_services, '{}');
  if c.tier <> 'master' then
    foreach x in array coalesce(p_services, '{}') loop
      if not (x = any(svc)) then svc := array_append(svc, x); end if;
    end loop;
  end if;
  perform public.redeem_code(c.code, svc);                             -- 기존 규칙(개수·서비스 검사·멤버십 갱신) 그대로
  return jsonb_build_object('ok', true, 'tier', c.tier, 'services', to_jsonb(svc));
end $f$;
revoke all on function public.ds_trial_apply(text[]) from public, anon;
grant execute on function public.ds_trial_apply(text[]) to authenticated;

-- 5) 최고관리자 함수 --------------------------------------------------------
create or replace function public.ds_trial_survey_summary()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare res jsonb;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  with t as (select * from public.ds_trial_survey)
  select jsonb_build_object(
    'n', (select count(*) from t),
    'avg_ease', (select round(avg(ease)::numeric, 2) from t),
    'ease', (select coalesce(jsonb_object_agg(ease, c), '{}') from (select ease, count(*) c from t group by ease) z),
    'bands', (select coalesce(jsonb_object_agg(price_band, c), '{}') from (select price_band, count(*) c from t group by price_band) z),
    'price_median', (select percentile_cont(0.5) within group (order by price_krw) from t where price_krw is not null),
    'fav', (select coalesce(jsonb_object_agg(coalesce(fav_service, 'none'), c), '{}') from (select fav_service, count(*) c from t group by fav_service) z),
    'choice', (select coalesce(jsonb_object_agg(coalesce(choice, 'pending'), c), '{}') from (select choice, count(*) c from t group by choice) z),
    'tiers', (select coalesce(jsonb_object_agg(issued_tier, c), '{}') from (select issued_tier, count(*) c from t where issued_tier is not null group by issued_tier) z),
    'issued', (select count(*) from t where code_id is not null),
    'issued_24h', (select count(*) from t where issued_at > now() - interval '24 hours'),
    'review', (select count(*) from t where choice = 'review' and code_id is null),
    'review_reason', (select coalesce(jsonb_object_agg(review_reason, c), '{}') from (select review_reason, count(*) c from t where choice = 'review' and code_id is null group by review_reason) z),
    'redeemed', (select count(*) from t where code_id is not null and exists
                 (select 1 from public.datasmith_redeem_uses u where u.code_id = t.code_id and u.user_id = t.user_id)),
    'used', (select coalesce(jsonb_object_agg(v, c), '{}') from (select v, count(*) c from t, unnest(t.used_services) v group by v) z),
    'config', (select to_jsonb(cf) - 'id' - 'pepper' from public.ds_trial_config cf where id)
  ) into res;
  return res;
end $f$;
revoke all on function public.ds_trial_survey_summary() from public, anon;
grant execute on function public.ds_trial_survey_summary() to authenticated;

create or replace function public.ds_trial_survey_list(p_limit int default 5000)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return (select coalesce(jsonb_agg(r order by r.created_at desc), '[]') from (
    select t.created_at, t.ease, t.price_band, t.price_krw, t.fav_service, t.improve, t.used_services, t.recommended_tier,
           t.choice, t.selected_services, t.issued_tier, t.issued_at, t.review_requested_at, t.review_reason, t.reissued, t.app_version, t.trial_ended_at,
           c.code, c.status as code_status,
           exists (select 1 from public.datasmith_redeem_uses u where u.code_id = t.code_id and u.user_id = t.user_id) as redeemed,
           left(md5(t.user_id::text), 8) as anon
    from public.ds_trial_survey t left join public.datasmith_redeem_codes c on c.id = t.code_id
    order by t.created_at desc limit greatest(1, least(coalesce(p_limit, 5000), 20000))) r);
end $f$;
revoke all on function public.ds_trial_survey_list(int) from public, anon;
grant execute on function public.ds_trial_survey_list(int) to authenticated;

drop function if exists public.ds_trial_set_config(boolean, int, int, int);     -- 첫 판(인자 4개) 정리
drop function if exists public.ds_trial_set_config(boolean, int, int, int, text, int, int);
create or replace function public.ds_trial_set_config(p_enabled boolean default null, p_duration_days int default null, p_code_valid_days int default null,
  p_min_secs int default null, p_max_custom_tier text default null, p_alert_daily int default null, p_pause_daily int default null,
  p_require_records boolean default null)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_max_custom_tier is not null and p_max_custom_tier not in ('plus','premium','elite','master') then raise exception 'INVALID_TIER'; end if;
  update public.ds_trial_config set
    enabled = coalesce(p_enabled, enabled), duration_days = coalesce(p_duration_days, duration_days),
    code_valid_days = coalesce(p_code_valid_days, code_valid_days), min_secs = coalesce(p_min_secs, min_secs),
    max_custom_tier = coalesce(p_max_custom_tier, max_custom_tier), alert_daily = coalesce(p_alert_daily, alert_daily),
    pause_daily = coalesce(p_pause_daily, pause_daily), require_records = coalesce(p_require_records, require_records), updated_at = now()
  where id;
  return (select to_jsonb(cf) - 'id' - 'pepper' from public.ds_trial_config cf where id);
end $f$;
revoke all on function public.ds_trial_set_config(boolean, int, int, int, text, int, int, boolean) from public, anon;
grant execute on function public.ds_trial_set_config(boolean, int, int, int, text, int, int, boolean) to authenticated;

commit;
select '완료: 1085 체험 종료 설문·자동 발급 (보완판 v3.9.1 — Premium 상한·팀 확인 · 계정 묶음 · 재가입 방지 · 바로 적용 · 기한 1회 연장 · Business 패밀리 안내 · 대량 발급 감시 · 1086 감시 연동)' as result;

-- >>>>>>>>>> 1086-abuse-guard.sql >>>>>>>>>>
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

-- >>>>>>>>>> 1087-input-strikes.sql >>>>>>>>>>
-- 1087 공격용 코드 입력 경고 · 3번이면 자동 계정 이용 제한 (v3.11.0)
-- 선행: 1086(부정 이용 감시). 재실행 안전. 기존 데이터는 바꾸지 않아요(표·칸·함수 추가만, 제한 사유 목록에 1개 추가).
-- 동작: 화면(datasmith-guard.js)이 공격용 코드가 든 글의 저장을 막을 때 ds_input_strike() 를 불러 경고 1회를 기록.
--       최근 strike_window_days(기본 90일) 안에 strike_limit(기본 3)번이면 _ds_guard_restrict(…, 'malicious_input') → 이용 제한 + 최고관리자 알림.
--       같은 계정의 4초 안 중복 기록은 1번으로 셈(두 번 누름 방지). 최고관리자는 기록만 하고 제한하지 않음.
-- 되돌리기: 1087-input-strikes-rollback.sql

begin;

-- 1) 제한 사유 목록에 'malicious_input' 추가 (기존 제한 기록은 그대로)
do $$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.ds_account_restrictions'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%reason%' loop
    execute format('alter table public.ds_account_restrictions drop constraint %I', c);
  end loop;
  alter table public.ds_account_restrictions add constraint ds_account_restrictions_reason_check
    check (reason in ('ip_issue_burst','ip_survey_burst','too_fast','blocked_ip','manual','malicious_input'));
end $$;

-- 2) 설정: 몇 번이면 제한할지 · 며칠 안의 경고를 셀지
alter table public.ds_guard_config add column if not exists strike_limit int not null default 3;
alter table public.ds_guard_config add column if not exists strike_window_days int not null default 90;

-- 3) 경고 기록 (입력한 글 원문은 저장하지 않음 — 사유·화면 위치·시각만)
create table if not exists public.ds_input_strikes (
  id         bigserial primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null,             -- 화면 위치(예: datasmith-pet, community)
  reason     text not null,             -- 사유(예: 웹페이지 조작 코드(스크립트))
  ip_hash    text,
  created_at timestamptz not null default now()
);
create index if not exists ds_input_strikes_user_idx on public.ds_input_strikes(user_id, created_at desc);
alter table public.ds_input_strikes enable row level security;
revoke all on public.ds_input_strikes from public, anon, authenticated;

-- 4) 제한 알림 문구에 새 사유 추가 (1086 의 함수와 같고 label 한 줄만 추가)
create or replace function public._ds_guard_restrict(p_user uuid, p_reason text, p_detail text, p_ip text)
returns void language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare label text;
begin
  if p_user is null or public.ds_is_super_uid(p_user) then return; end if;
  insert into public.ds_account_restrictions(user_id, reason, detail, ip_hash)
  values (p_user, p_reason, left(p_detail, 300), p_ip)
  on conflict (user_id) do update set reason = excluded.reason, detail = excluded.detail, ip_hash = excluded.ip_hash,
    created_at = now(), lifted_at = null, lifted_by = null, lift_note = null
  where public.ds_account_restrictions.lifted_at is not null;
  if not found then return; end if;
  update public.datasmith_redeem_codes c set status = 'revoked', note = coalesce(note, '') || ' · [부정 이용 감시로 중지]'
   where c.bound_user = p_user and c.status = 'active'
     and not exists (select 1 from public.datasmith_redeem_uses u where u.code_id = c.id);
  label := case p_reason when 'ip_issue_burst' then '같은 IP 에서 자동 발급이 연속으로 요청됨' when 'ip_survey_burst' then '같은 IP 에서 설문이 짧은 시간에 몰림'
                         when 'too_fast' then '사람이 읽을 수 없는 속도로 발급 요청' when 'blocked_ip' then '차단된 IP 에서 다시 요청'
                         when 'malicious_input' then '공격용 코드 입력 경고 누적' else '관리자 제한' end;
  perform public._ds_trial_notify_admins('계정 이용을 제한했어요', format('%s · 사유: %s. 확인 후 서비스 평가 집계 ▸ 부정 이용 감시에서 풀 수 있어요.', public._ds_guard_mask(p_user), label));
end $f$;
revoke all on function public._ds_guard_restrict(uuid, text, text, text) from public, anon, authenticated;

-- 5) 경고 1회 기록 (로그인한 이용자만)
create or replace function public.ds_input_strike(p_kind text, p_reason text)
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
declare uid uuid := auth.uid(); cfg public.ds_guard_config%rowtype; n int; lim int; win int; ip text; last timestamptz; done boolean := false;
begin
  if uid is null then return jsonb_build_object('error', 'LOGIN_REQUIRED'); end if;
  select * into cfg from public.ds_guard_config limit 1;
  lim := greatest(coalesce(cfg.strike_limit, 3), 1); win := greatest(coalesce(cfg.strike_window_days, 90), 1);
  if coalesce(cfg.enabled, true) is false then return jsonb_build_object('count', 0, 'limit', lim, 'restricted', false, 'off', true); end if;
  select max(created_at) into last from public.ds_input_strikes where user_id = uid;
  begin ip := public._ds_req_ip_hash(); exception when others then ip := null; end;
  if last is null or last < now() - interval '4 seconds' then
    insert into public.ds_input_strikes(user_id, kind, reason, ip_hash)
    values (uid, left(coalesce(nullif(p_kind, ''), 'unknown'), 60), left(coalesce(nullif(p_reason, ''), '공격용 코드'), 80), ip);
  end if;
  select count(*) into n from public.ds_input_strikes where user_id = uid and created_at > now() - make_interval(days => win);
  if n >= lim and not public.ds_is_super_uid(uid) then
    perform public._ds_guard_restrict(uid, 'malicious_input', format('최근 %s일 안 경고 %s번 · 마지막 사유: %s', win, n, left(coalesce(p_reason, ''), 80)), ip);
    done := true;
  end if;
  return jsonb_build_object('count', least(n, lim), 'limit', lim, 'restricted', done or public.ds_is_restricted(uid));
end $f$;
revoke all on function public.ds_input_strike(text, text) from public, anon;
grant execute on function public.ds_input_strike(text, text) to authenticated;

-- 6) 오래된 경고 정리(보관 기간 = 경고를 세는 기간의 2배, 최소 180일) — 1086 의 정리와 같은 방식, 호출은 관리자 목록을 열 때
create or replace function public._ds_input_strike_cleanup()
returns void language sql volatile security definer set search_path = public, pg_temp as $f$
  delete from public.ds_input_strikes where created_at < now() - make_interval(days => greatest(180, 2 * coalesce((select strike_window_days from public.ds_guard_config limit 1), 90)))
$f$;
revoke all on function public._ds_input_strike_cleanup() from public, anon, authenticated;

-- 7) 관리자: 최근 경고 목록(이메일은 가려서)
create or replace function public.ds_guard_admin_strikes()
returns jsonb language plpgsql volatile security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  perform public._ds_input_strike_cleanup();
  return coalesce((select jsonb_agg(x order by x->>'at' desc) from (
    select jsonb_build_object('who', public._ds_guard_mask(s.user_id), 'user_id', s.user_id, 'kind', s.kind, 'reason', s.reason, 'at', s.created_at,
           'total', (select count(*) from public.ds_input_strikes z where z.user_id = s.user_id)) x
      from public.ds_input_strikes s order by s.created_at desc limit 100) q), '[]'::jsonb);
end $f$;
revoke all on function public.ds_guard_admin_strikes() from public, anon;
grant execute on function public.ds_guard_admin_strikes() to authenticated;

-- 8) 보안 점검(데이터 변경 없음): 예전 선택 SQL(991)로 만들 수 있었던 백업 표가 남아 있으면 외부에서 못 읽게 잠금
do $$ begin
  if to_regclass('public._bk_pet_members_991') is not null then
    execute 'alter table public._bk_pet_members_991 enable row level security';
    execute 'revoke all on public._bk_pet_members_991 from public, anon, authenticated';
  end if;
end $$;

-- 9) 관리자 보안 점검표: 행 보안(RLS)이 꺼진 표 목록(읽기 전용, 아무것도 바꾸지 않음)
create or replace function public.ds_security_report()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'tables_without_rls', coalesce((select jsonb_agg(n.nspname || '.' || c.relname order by 1)
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where c.relkind = 'r' and not c.relrowsecurity
        and n.nspname not in ('pg_catalog','information_schema','auth','storage','realtime','supabase_functions','extensions','graphql','graphql_public','vault','pgsodium','net','cron','supabase_migrations','pgbouncer')
        and n.nspname not like 'bk_%' and n.nspname not like 'pg_%'), '[]'::jsonb),
    'checked_at', now());
end $f$;
revoke all on function public.ds_security_report() from public, anon;
grant execute on function public.ds_security_report() to authenticated;

commit;

-- >>>>>>>>>> 1088-security-events.sql >>>>>>>>>>
-- 1088 공격 의심 내역 집계 (v3.11.1) — 관리자 「오류·상태」 ▸ 「보안 이벤트 집계」
-- 선행: 1086(부정 이용 감시) · 1087(공격용 코드 입력 경고). 재실행 안전. 기존 데이터는 바꾸지 않아요(표 1개·함수 3개 추가만).
-- 하는 일
--   · 이미 쌓이는 의심 기록(공격용 코드 입력 경고 · 계정 이용 제한 · IP 차단 · 차단된 IP 재접근)을 한 화면에서 기간별로 집계
--   · 앞으로 새 방어 로직이 생기면 _ds_security_log('종류','심각도','설명', 계정, IP해시) 한 줄만 부르면 같은 집계에 자동으로 합쳐짐
--     (이용자 화면에서는 부를 수 없고, 서버 함수·트리거에서만 부를 수 있어요 — 이용자가 가짜 기록을 만들지 못하게)
--   · 설명에는 입력한 글 원문·비밀번호·토큰을 넣지 마세요(사유·위치만). 180일 뒤 자동 삭제
-- 되돌리기: 1088-security-events-rollback.sql
begin;

do $$ begin
  if to_regclass('public.ds_input_strikes') is null then raise exception '먼저 sql/1087 (ds_input_strikes)이 필요합니다.'; end if;
  if to_regclass('public.ds_guard_events') is null then raise exception '먼저 sql/1086 (ds_guard_events)이 필요합니다.'; end if;
end $$;

create table if not exists public.ds_security_events (
  id         bigserial primary key,
  at         timestamptz not null default now(),
  kind       text not null check (char_length(kind) between 1 and 40),
  severity   text not null default 'warn' check (severity in ('info','warn','high')),
  detail     text not null default '',
  user_id    uuid references auth.users(id) on delete set null,
  ip_hash    text
);
create index if not exists ds_security_events_at on public.ds_security_events (at desc);
alter table public.ds_security_events enable row level security;
revoke all on public.ds_security_events from public, anon, authenticated;
revoke all on sequence public.ds_security_events_id_seq from public, anon, authenticated;

-- 서버 안에서만 부르는 기록 함수(이용자에게 실행 권한 없음)
create or replace function public._ds_security_log(p_kind text, p_severity text default 'warn', p_detail text default '', p_user uuid default null, p_ip text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into public.ds_security_events(kind, severity, detail, user_id, ip_hash)
  values (left(coalesce(nullif(trim(p_kind), ''), 'other'), 40), case when p_severity in ('info','warn','high') then p_severity else 'warn' end, left(coalesce(p_detail, ''), 300), p_user, p_ip);
  if random() < 0.02 then delete from public.ds_security_events where at < now() - interval '180 days'; end if;
exception when others then null;   -- 기록 실패가 원래 동작을 막지 않게
end $$;
revoke all on function public._ds_security_log(text, text, text, uuid, text) from public, anon, authenticated;

-- 최고관리자: 기간별 집계 (읽기 전용)
create or replace function public.ds_security_summary(p_days int default 7)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $f$
declare dd int := greatest(1, least(coalesce(p_days, 7), 180)); since timestamptz; res jsonb;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  since := now() - make_interval(days => dd);
  with ev as (
    select s.created_at as at, 'input_strike'::text as typ, 'warn'::text as sev, (s.kind || ' · ' || s.reason) as detail, s.user_id as uid, s.ip_hash as ip from public.ds_input_strikes s
    union all select r.created_at, 'restricted', 'high', (r.reason || coalesce(' · ' || r.detail, '')), r.user_id, r.ip_hash from public.ds_account_restrictions r
    union all select b.created_at, 'ip_block', 'high', b.reason, null::uuid, b.ip_hash from public.ds_ip_blocks b
    union all select g.at, 'blocked_try', 'warn', '차단된 IP 접근', g.user_id, g.ip_hash from public.ds_guard_events g where g.kind = 'blocked_try'
    union all select e.at, e.kind, e.severity, e.detail, e.user_id, e.ip_hash from public.ds_security_events e
  ), w as (select * from ev where at >= since)
  select jsonb_build_object(
    'days', dd, 'since', since, 'total', (select count(*) from w),
    'high', (select count(*) from w where sev = 'high'),
    'accounts', (select count(distinct uid) from w where uid is not null),
    'ips', (select count(distinct ip) from w where ip is not null),
    'by_type', coalesce((select jsonb_agg(jsonb_build_object('type', typ, 'count', c, 'accounts', a, 'last_at', l) order by c desc)
        from (select typ, count(*) c, count(distinct uid) a, max(at) l from w group by typ) t), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d, 'count', c) order by d)
        from (select (at at time zone 'Asia/Seoul')::date d, count(*) c from w group by 1) t), '[]'::jsonb),
    'top_accounts', coalesce((select jsonb_agg(jsonb_build_object('who', public._ds_guard_mask(uid), 'user_id', uid, 'count', c, 'last_at', l) order by c desc, l desc)
        from (select uid, count(*) c, max(at) l from w where uid is not null group by uid order by count(*) desc, max(at) desc limit 10) t), '[]'::jsonb),
    'top_ips', coalesce((select jsonb_agg(jsonb_build_object('ip', left(ip, 8), 'count', c, 'accounts', a, 'last_at', l) order by c desc, l desc)
        from (select ip, count(*) c, count(distinct uid) a, max(at) l from w where ip is not null group by ip order by count(*) desc, max(at) desc limit 10) t), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('at', at, 'type', typ, 'severity', sev, 'detail', detail, 'who', case when uid is null then null else public._ds_guard_mask(uid) end, 'ip', left(ip, 8)) order by at desc)
        from (select * from w order by at desc limit 50) t), '[]'::jsonb)
  ) into res;
  return res;
end $f$;
revoke all on function public.ds_security_summary(int) from public, anon;
grant execute on function public.ds_security_summary(int) to authenticated;

-- 통합 백업(ds_export_complete)에 이 표가 이용자 개인 기록으로 섞이지 않게 제외 목록에 추가(이미 들어 있으면 건너뜀)
do $$
declare def text; anchor text := chr(39) || 'public.ds_input_strikes' || chr(39) || ']';
begin
  if to_regprocedure('public.ds_export_complete()') is null then return; end if;
  def := pg_get_functiondef('public.ds_export_complete()'::regprocedure);
  if position('ds_security_events' in def) = 0 and position(anchor in def) > 0 then
    execute replace(def, anchor, chr(39) || 'public.ds_input_strikes' || chr(39) || ',' || chr(39) || 'public.ds_security_events' || chr(39) || ']');
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
