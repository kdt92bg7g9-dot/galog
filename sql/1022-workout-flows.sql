-- =====================================================================
-- DATASMITH v2.60.0 — 1022-workout-flows.sql  (Workout: 내가 만드는 기록 방식(로직) · 구간 기록 · 커뮤니티 공유/불러오기)
-- ■ 선택 실행(1017 이후, 공유 기능은 1018 이후). 기존 표·함수는 바꾸지 않습니다.
-- ■ 하는 일
--   wk_flows        내가 만든 기록 방식(예: 골프 18홀 = 홀마다 타수·시간·거리를 기록). 공개하면 다른 이용자가 불러와 똑같이 사용
--   wk_laps         구간 기록(홀·랩·세트 등 구간마다 걸린 시간과 이용자가 정한 항목 값·메모)
--   wk_session_metrics  운동 1회 요약 값(보고서 분석용)   wk_plans.report_defs  내가 만든 보고서 항목 설정
--   wk_flow_reports 공유된 방식 신고(서로 다른 3명이 신고하면 자동으로 숨김)
--   함수: wk_flow_public(목록) · wk_flow_publish(공개/비공개) · wk_flow_import(불러오기) · wk_flow_report(신고)
-- ■ 공개 범위: 이용자가 「공유」를 켠 방식(이름·구간 구성)만 커뮤니티를 켠 이용자에게 보입니다. 닉네임만 표시되며 계정 ID·이메일은 내려가지 않습니다.
--   내 운동 기록(구간 기록 포함)은 공유되지 않습니다.
-- ■ 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 되돌리기: sql/1022-workout-flows-rollback.sql
-- =====================================================================

create table if not exists public.wk_flows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  sport text not null default 'etc' check (sport in ('gym','golf','baseball','soccer','tennis','running','etc')),
  steps jsonb not null check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 40 and pg_column_size(steps) <= 16000),
  is_public boolean not null default false,
  hidden boolean not null default false,
  uses int not null default 0,
  source_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists wk_flows_user on public.wk_flows(user_id, created_at desc);
create index if not exists wk_flows_public on public.wk_flows(is_public, hidden, uses desc) where is_public and not hidden;

create table if not exists public.wk_laps (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.wk_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  lap_no int not null check (lap_no between 1 and 400),
  label text not null check (char_length(label) between 1 and 40),
  duration_sec int check (duration_sec is null or duration_sec between 0 and 86400),
  vals jsonb not null default '{}'::jsonb check (jsonb_typeof(vals) = 'object' and pg_column_size(vals) <= 2000),
  note text check (note is null or char_length(note) <= 200),
  done_at timestamptz not null default now()
);
create index if not exists wk_laps_session on public.wk_laps(session_id, lap_no);

-- 세션 요약 값(구간 기록을 합계·평균·최대 등으로 줄인 값) — 보고서에서 여러 번의 운동을 비교·분석할 때 사용
create table if not exists public.wk_session_metrics (
  session_id uuid not null references public.wk_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sport text not null default 'etc',
  mkey text not null check (char_length(mkey) between 1 and 40),
  label text not null check (char_length(label) between 1 and 40),
  unit text check (unit is null or char_length(unit) <= 10),
  value numeric(14,3) not null,
  started_at timestamptz not null default now(),
  primary key (session_id, mkey)
);
create index if not exists wk_session_metrics_user on public.wk_session_metrics(user_id, sport, started_at desc);

-- 내가 만든 보고서 항목(어떤 값을 합계/평균/최소/최대로 볼지, 계산식) 저장
alter table public.wk_plans add column if not exists report_defs jsonb not null default '[]'::jsonb;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'wk_plans_report_defs_chk') then
    alter table public.wk_plans add constraint wk_plans_report_defs_chk check (jsonb_typeof(report_defs) = 'array' and jsonb_array_length(report_defs) <= 40 and pg_column_size(report_defs) <= 12000);
  end if;
end $$;

create table if not exists public.wk_flow_reports (
  flow_id uuid not null references public.wk_flows(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reason text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (flow_id, user_id)
);

alter table public.wk_flows enable row level security;
alter table public.wk_laps enable row level security;
alter table public.wk_session_metrics enable row level security;
alter table public.wk_flow_reports enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename='wk_flows' and policyname='wk_flows_own') then
    create policy wk_flows_own on public.wk_flows for all using (user_id = auth.uid())
      with check (user_id = auth.uid() and hidden = false);
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_session_metrics' and policyname='wk_metrics_own') then
    create policy wk_metrics_own on public.wk_session_metrics for all using (user_id = auth.uid())
      with check (user_id = auth.uid() and exists (select 1 from public.wk_sessions s where s.id = session_id and s.user_id = auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_laps' and policyname='wk_laps_own') then
    create policy wk_laps_own on public.wk_laps for all using (user_id = auth.uid())
      with check (user_id = auth.uid() and exists (select 1 from public.wk_sessions s where s.id = session_id and s.user_id = auth.uid()));
  end if;
end $$;

revoke all on public.wk_flows, public.wk_laps, public.wk_session_metrics, public.wk_flow_reports from anon;
grant select, insert, update, delete on public.wk_flows, public.wk_laps, public.wk_session_metrics to authenticated;
revoke all on public.wk_flow_reports from authenticated;


-- 공개 여부·숨김·사용 횟수는 이용자가 직접 바꿀 수 없습니다(공개는 wk_flow_publish, 숨김·횟수는 서버가 관리)
create or replace function public.wk_flows_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated','anon') then
    if tg_op = 'INSERT' then
      new.is_public := false; new.hidden := false; new.uses := 0; new.source_id := null;
    else
      new.hidden := old.hidden; new.uses := old.uses; new.source_id := old.source_id; new.user_id := old.user_id;
      if new.is_public and not old.is_public then new.is_public := false; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists wk_flows_guard on public.wk_flows;
create trigger wk_flows_guard before insert or update on public.wk_flows for each row execute function public.wk_flows_guard();

-- 공유: 공개 켜기/끄기 (커뮤니티를 켜고 닉네임이 있어야 공개 가능)
create or replace function public.wk_flow_publish(p_id uuid, p_public boolean)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); f public.wk_flows;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into f from public.wk_flows where id = p_id and user_id = me;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_public then
    if f.hidden then raise exception 'FLOW_HIDDEN'; end if;
    if not exists (select 1 from public.wk_community c where c.user_id = me and c.enabled and c.nickname is not null) then raise exception 'COMMUNITY_OFF'; end if;
  end if;
  update public.wk_flows set is_public = p_public, updated_at = now() where id = p_id;
end $$;

-- 공유된 방식 목록 (커뮤니티를 켠 이용자만)
create or replace function public.wk_flow_public(p_sport text default null, p_q text default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.wk_community c where c.user_id = me and c.enabled) then raise exception 'COMMUNITY_OFF'; end if;
  return coalesce((select jsonb_agg(x) from (
    select f.id, f.name, f.sport, f.steps, f.uses, c.nickname as nick, (f.user_id = me) as mine
    from public.wk_flows f join public.wk_community c on c.user_id = f.user_id and c.enabled and c.nickname is not null
    where f.is_public and not f.hidden
      and (p_sport is null or f.sport = p_sport)
      and (p_q is null or f.name ilike '%' || left(p_q, 30) || '%')
    order by f.uses desc, f.created_at desc limit 60) x), '[]'::jsonb);
end $$;

-- 불러오기: 내 방식으로 복사(공유 상태는 꺼진 채로). 내 방식은 최대 50개
create or replace function public.wk_flow_import(p_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); f public.wk_flows; nid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.wk_community c where c.user_id = me and c.enabled) then raise exception 'COMMUNITY_OFF'; end if;
  select * into f from public.wk_flows where id = p_id and is_public and not hidden;
  if not found then raise exception 'NOT_FOUND'; end if;
  if (select count(*) from public.wk_flows where user_id = me) >= 50 then raise exception 'TOO_MANY_FLOWS'; end if;
  insert into public.wk_flows(user_id, name, sport, steps, source_id) values (me, f.name, f.sport, f.steps, f.id) returning id into nid;
  if f.user_id <> me then update public.wk_flows set uses = uses + 1 where id = f.id; end if;
  return nid;
end $$;

-- 신고: 서로 다른 3명이 신고하면 자동 숨김(작성자 본인 목록에서도 공개가 꺼집니다)
create or replace function public.wk_flow_report(p_id uuid, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.wk_flows where id = p_id and is_public and not hidden and user_id <> me) then raise exception 'NOT_FOUND'; end if;
  insert into public.wk_flow_reports(flow_id, user_id, reason) values (p_id, me, left(p_reason, 200)) on conflict do nothing;
  select count(*) into n from public.wk_flow_reports where flow_id = p_id;
  if n >= 3 then update public.wk_flows set hidden = true, is_public = false where id = p_id; end if;
end $$;

revoke all on function public.wk_flow_publish(uuid, boolean), public.wk_flow_public(text, text), public.wk_flow_import(uuid), public.wk_flow_report(uuid, text) from public, anon;
grant execute on function public.wk_flow_publish(uuid, boolean), public.wk_flow_public(text, text), public.wk_flow_import(uuid), public.wk_flow_report(uuid, text) to authenticated;
