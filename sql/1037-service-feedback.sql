-- =====================================================================
-- DATASMITH v2.82.0 — 1037-service-feedback.sql  (서비스 평가 · 희망 구독료 설문 — 선택)
-- ■ 하는 일
--   1) ds_feedback 표: 이용자가 남긴 별점(1~5)·유료 전환 시 희망 월 구독료·한 줄 의견 (본인 외에는 최고관리자 집계로만 열람, 표 직접 접근 불가)
--   2) ds_feedback_config: 설문 단계(early 초창기=여러 번 / paid 유료화 후=1번)·간격 설정 1줄
--   3) ds_feedback_my_state(서비스) — 이 이용자에게 지금 설문을 보여도 되는지(불쾌하지 않은 간격) 판단
--   4) ds_feedback_submit — 제출 / 나중에 / 다시 보지 않기 기록 (서비스당 12시간에 1건까지)
--   5) 최고관리자 전용: ds_feedback_summary(집계) · ds_feedback_list(표·CSV용, 이메일 없이 익명 코드) · ds_feedback_set_phase(단계 변경)
-- ■ 건드리지 않는 것: 기존 표·함수·서비스 데이터. ■ 재실행 안전. ■ 되돌리기: sql/1037-service-feedback-rollback.sql
-- ■ 개인정보: 이메일을 저장하지 않고 user_id 만 보관(탈퇴 시 함께 삭제). 의견란에는 연락처·계좌를 적지 말라고 안내하고 숫자 6자리 이상은 서버에서 *** 처리합니다.
-- ■ 요금 안내: 이 설문은 "의견 수집"이며 실제 요금을 약속하지 않습니다(화면에도 표시).
-- =====================================================================
do $$ begin
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
end $$;

create table if not exists public.ds_feedback_config (
  id           int primary key default 1 check (id = 1),
  phase        text not null default 'early' check (phase in ('early','paid')),
  min_seconds  int  not null default 180  check (min_seconds between 30 and 3600),   -- 서비스에 머문 시간(초) 이상
  min_visits   int  not null default 3    check (min_visits between 1 and 50),       -- 방문 횟수 이상
  cooldown_days int not null default 7    check (cooldown_days between 1 and 365),   -- 이전 표시 후 최소 간격(일)
  max_prompts  int  not null default 6    check (max_prompts between 1 and 50),      -- early 단계에서 서비스당 최대 표시 수
  updated_at   timestamptz not null default now()
);
insert into public.ds_feedback_config(id) values (1) on conflict (id) do nothing;
alter table public.ds_feedback_config enable row level security;
revoke all on public.ds_feedback_config from anon, authenticated;

create table if not exists public.ds_feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  service     text not null check (service ~ '^[a-z]{2,20}$'),
  action      text not null check (action in ('submit','later','never')),
  stars       int check (stars between 1 and 5),
  intent      text check (intent in ('yes','maybe','no')),                       -- 유료가 되어도 계속 쓸 의향
  price_band  text check (price_band in ('free','p1','p2','p3','p4','p5','custom')), -- free 무료만 · p1 ~3천 · p2 3~5천 · p3 5천~1만 · p4 1~2만 · p5 2만 초과
  price_krw   int check (price_krw between 0 and 1000000),                      -- 직접 입력한 월 금액(원)
  comment     text check (comment is null or char_length(comment) <= 300),
  phase       text not null default 'early',
  app_version text check (app_version is null or char_length(app_version) <= 20),
  created_at  timestamptz not null default now(),
  check (action <> 'submit' or stars is not null)
);
create index if not exists ds_feedback_user_svc on public.ds_feedback(user_id, service, created_at desc);
create index if not exists ds_feedback_svc_time on public.ds_feedback(service, created_at desc);
alter table public.ds_feedback enable row level security;
revoke all on public.ds_feedback from anon, authenticated;   -- 표 직접 접근 없음 — 아래 함수로만

-- 지금 이 이용자에게 설문을 보여도 되는가 ---------------------------------
create or replace function public.ds_feedback_my_state(p_service text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); c public.ds_feedback_config; shown int; last_at timestamptz; last_sub timestamptz; nv boolean; elig boolean := true;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into c from public.ds_feedback_config where id = 1;
  select count(*)::int, max(created_at), max(created_at) filter (where action = 'submit'), coalesce(bool_or(action = 'never'), false)
    into shown, last_at, last_sub, nv from public.ds_feedback where user_id = me and service = p_service;
  if nv then elig := false;
  elsif c.phase = 'paid' and shown >= 1 then elig := false;                         -- 유료화 후에는 서비스당 딱 1번
  elsif c.phase = 'early' and shown >= c.max_prompts then elig := false;
  elsif last_sub is not null and last_sub > now() - interval '30 days' then elig := false;   -- 제출했다면 30일은 쉼
  elsif last_at is not null and last_at > now() - make_interval(days => c.cooldown_days) then elig := false;
  end if;
  return jsonb_build_object('eligible', elig, 'phase', c.phase, 'min_seconds', c.min_seconds, 'min_visits', c.min_visits, 'shown', shown);
end $$;

-- 기록 -------------------------------------------------------------------
create or replace function public.ds_feedback_submit(p_service text, p_action text, p_stars int default null, p_intent text default null,
  p_price_band text default null, p_price_krw int default null, p_comment text default null, p_version text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ph text; cm text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_service !~ '^[a-z]{2,20}$' then raise exception 'INVALID_SERVICE'; end if;
  if p_action not in ('submit','later','never') then raise exception 'INVALID_ACTION'; end if;
  if p_action = 'submit' and (p_stars is null or p_stars not between 1 and 5) then raise exception 'STARS_REQUIRED'; end if;
  if exists (select 1 from public.ds_feedback where user_id = me and service = p_service and created_at > now() - interval '12 hours') then
    return jsonb_build_object('ok', true, 'skipped', true);
  end if;
  select phase into ph from public.ds_feedback_config where id = 1;
  cm := nullif(btrim(coalesce(p_comment, '')), '');
  if cm is not null then cm := left(regexp_replace(cm, '[0-9][0-9 .-]{4,}[0-9]', '***', 'g'), 300); end if;
  insert into public.ds_feedback(user_id, service, action, stars, intent, price_band, price_krw, comment, phase, app_version)
  values (me, p_service, p_action,
          case when p_action = 'submit' then p_stars end, case when p_action = 'submit' then p_intent end,
          case when p_action = 'submit' then p_price_band end, case when p_action = 'submit' then p_price_krw end,
          case when p_action = 'submit' then cm end, coalesce(ph, 'early'), left(p_version, 20));
  return jsonb_build_object('ok', true);
end $$;

-- 최고관리자: 집계 ---------------------------------------------------------
create or replace function public.ds_feedback_summary() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select jsonb_build_object(
    'phase', (select phase from public.ds_feedback_config where id = 1),
    'config', (select to_jsonb(c) - 'id' from public.ds_feedback_config c where id = 1),
    'prompts', (select jsonb_build_object('submit', count(*) filter (where action='submit'), 'later', count(*) filter (where action='later'), 'never', count(*) filter (where action='never')) from public.ds_feedback),
    'raters', (select count(distinct user_id) from public.ds_feedback where action='submit'),
    'avg_stars', (select round(avg(stars)::numeric, 2) from public.ds_feedback where action='submit'),
    'stars', (select coalesce(jsonb_object_agg(s::text, n), '{}'::jsonb) from (select g s, (select count(*) from public.ds_feedback f where f.action='submit' and f.stars=g) n from generate_series(1,5) g) x),
    'intent', (select coalesce(jsonb_object_agg(intent, n), '{}'::jsonb) from (select intent, count(*) n from public.ds_feedback where action='submit' and intent is not null group by intent) x),
    'bands', (select coalesce(jsonb_object_agg(price_band, n), '{}'::jsonb) from (select price_band, count(*) n from public.ds_feedback where action='submit' and price_band is not null group by price_band) x),
    'price_median', (select round(percentile_cont(0.5) within group (order by price_krw))::int from public.ds_feedback where action='submit' and price_krw is not null),
    'price_avg', (select round(avg(price_krw))::int from public.ds_feedback where action='submit' and price_krw is not null),
    'by_service', (select coalesce(jsonb_agg(row_to_json(x) order by x.service), '[]'::jsonb) from (
        select service, count(*) filter (where action='submit') as n, round(avg(stars) filter (where action='submit')::numeric, 2) as avg_stars,
               round((percentile_cont(0.5) within group (order by price_krw) filter (where action='submit' and price_krw is not null))::numeric)::int as price_median,
               count(*) filter (where action='later') as later, count(*) filter (where action='never') as never
        from public.ds_feedback group by service) x)
  ) into r;
  return r;
end $$;

-- 최고관리자: 목록(CSV 용) — 이메일 없이 익명 코드만 ------------------------------
create or replace function public.ds_feedback_list(p_limit int default 2000, p_service text default null)
returns table(created_at timestamptz, service text, action text, stars int, intent text, price_band text, price_krw int, comment text, phase text, app_version text, anon text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return query select f.created_at, f.service, f.action, f.stars, f.intent, f.price_band, f.price_krw, f.comment, f.phase, f.app_version, left(md5(f.user_id::text), 6)
    from public.ds_feedback f where p_service is null or f.service = p_service order by f.created_at desc limit least(greatest(coalesce(p_limit, 2000), 1), 20000);
end $$;

-- 최고관리자: 설문 단계·간격 변경 -------------------------------------------------
create or replace function public.ds_feedback_set_phase(p_phase text, p_min_seconds int default null, p_min_visits int default null, p_cooldown_days int default null, p_max_prompts int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  if p_phase not in ('early','paid') then raise exception 'INVALID_PHASE'; end if;
  update public.ds_feedback_config set phase = p_phase, min_seconds = coalesce(p_min_seconds, min_seconds), min_visits = coalesce(p_min_visits, min_visits),
    cooldown_days = coalesce(p_cooldown_days, cooldown_days), max_prompts = coalesce(p_max_prompts, max_prompts), updated_at = now() where id = 1;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.ds_feedback_my_state(text), public.ds_feedback_submit(text,text,int,text,text,int,text,text),
  public.ds_feedback_summary(), public.ds_feedback_list(int,text), public.ds_feedback_set_phase(text,int,int,int,int) from public, anon;
grant execute on function public.ds_feedback_my_state(text), public.ds_feedback_submit(text,text,int,text,text,int,text,text),
  public.ds_feedback_summary(), public.ds_feedback_list(int,text), public.ds_feedback_set_phase(text,int,int,int,int) to authenticated;
notify pgrst, 'reload schema';
