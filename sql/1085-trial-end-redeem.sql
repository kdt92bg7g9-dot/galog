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
