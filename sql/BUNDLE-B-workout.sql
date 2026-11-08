-- ============================================================
-- [묶음] Workout 저장소 전체(1017→1019, 1021→1023)
--   Workout 화면의 「저장소를 준비하는 중입니다」와 몸 분석·흐름·직접 만든 종목을 해결합니다. 멤버십 개편(1020)은 포함하지 않습니다(따로 실행). ※ 1018 은 1019 실행 후에는 다시 실행하지 마세요.
--   실행 위치: Supabase SQL Editor → 전체 붙여넣기 → Run (이미 실행된 부분이 있어도 안전한 파일들만 이어 붙였습니다)
--   포함: 1017-workout-core.sql, 1018-workout-community.sql, 1019-workout-ranking.sql, 1021-workout-body.sql, 1022-workout-flows.sql, 1023-workout-custom-sports.sql
--   자동 생성: scripts/build-sql-bundles.py (개별 파일을 고치면 다시 생성)
-- ============================================================


-- >>>>>>>>>> 1017-workout-core.sql <<<<<<<<<<
-- =====================================================================
-- DATASMITH v2.53.0 — 1017-workout-core.sql  (Workout 1단계: 운동 기록 · 직접 추가 종목 · 분할 루틴 · 백업)
-- ■ 선택 실행: 실행해야 Workout 에 기록이 저장됩니다. 기존 서비스·데이터는 건드리지 않습니다(새 표 4개 + 함수 2개만 추가).
-- ■ 하는 일
--   wk_sessions         운동 1회(종목 종류·부위·시작/종료·총 시간·메모)
--   wk_sets             세트 기록(종목·세트 번호·횟수·무게·쉬는 시간)
--   wk_custom_exercises 내가 직접 추가한 운동 종목
--   wk_plans            내 분할 루틴(주 몇 일 · 요일별 부위)
--   wk_export / wk_import  통합 백업·복원
-- ■ 보안: 모든 표 RLS — 본인 데이터만 읽기/쓰기. 다른 이용자에게 공개되는 기능은 이 단계에 없습니다(커뮤니티는 이후 단계).
-- ■ 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 되돌리기: sql/1017-workout-core-rollback.sql
-- =====================================================================

create table if not exists public.wk_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sport text not null default 'gym' check (sport in ('gym','golf','baseball','soccer','tennis','running','etc')),
  title text check (title is null or char_length(title) <= 40),
  parts text[] not null default '{}' check (cardinality(parts) <= 12),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_sec int check (duration_sec is null or (duration_sec >= 0 and duration_sec <= 86400)),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  check (ended_at is null or ended_at >= started_at)
);
create index if not exists wk_sessions_user_started on public.wk_sessions(user_id, started_at desc);

create table if not exists public.wk_sets (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.wk_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_key text not null check (char_length(exercise_key) between 1 and 60),
  exercise_name text not null check (char_length(exercise_name) between 1 and 40),
  part text not null check (char_length(part) between 1 and 20),
  set_no int not null check (set_no between 1 and 50),
  reps int not null default 0 check (reps between 0 and 1000),
  weight_kg numeric(6,1) not null default 0 check (weight_kg between 0 and 1000),
  rest_sec int check (rest_sec is null or (rest_sec between 0 and 3600)),
  done_at timestamptz not null default now()
);
create index if not exists wk_sets_session on public.wk_sets(session_id, done_at);
create index if not exists wk_sets_user_ex on public.wk_sets(user_id, exercise_key, done_at desc);

create table if not exists public.wk_custom_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  part text not null check (char_length(part) between 1 and 20),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.wk_plans (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  days_per_week int not null default 3 check (days_per_week between 1 and 7),
  split jsonb not null default '[]'::jsonb check (jsonb_typeof(split) = 'array' and jsonb_array_length(split) <= 14),
  updated_at timestamptz not null default now()
);

alter table public.wk_sessions enable row level security;
alter table public.wk_sets enable row level security;
alter table public.wk_custom_exercises enable row level security;
alter table public.wk_plans enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename='wk_sessions' and policyname='wk_sessions_own') then
    create policy wk_sessions_own on public.wk_sessions for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_sets' and policyname='wk_sets_own') then
    create policy wk_sets_own on public.wk_sets for all using (user_id = auth.uid())
      with check (user_id = auth.uid() and exists (select 1 from public.wk_sessions s where s.id = session_id and s.user_id = auth.uid()));
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_custom_exercises' and policyname='wk_custom_own') then
    create policy wk_custom_own on public.wk_custom_exercises for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_plans' and policyname='wk_plans_own') then
    create policy wk_plans_own on public.wk_plans for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;

revoke all on public.wk_sessions, public.wk_sets, public.wk_custom_exercises, public.wk_plans from anon;
grant select, insert, update, delete on public.wk_sessions, public.wk_sets, public.wk_custom_exercises, public.wk_plans to authenticated;

-- 백업 ------------------------------------------------------------------
create or replace function public.wk_export()
returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object(
    'app', 'datasmith-workout', 'version', 1,
    'exported_at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SS'),
    'sessions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.started_at), '[]'::jsonb) from public.wk_sessions t where t.user_id = me),
    'sets',     (select coalesce(jsonb_agg(to_jsonb(t) order by t.done_at), '[]'::jsonb) from public.wk_sets t where t.user_id = me),
    'custom',   (select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at), '[]'::jsonb) from public.wk_custom_exercises t where t.user_id = me),
    'plan',     (select to_jsonb(t) from public.wk_plans t where t.user_id = me)
  );
end $$;

-- 복원: 같은 id 는 백업 내용으로 덮어쓰고, 백업에 없는 현재 기록은 그대로 둡니다(지우지 않음)
create or replace function public.wk_import(p_json jsonb)
returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n_s int := 0; n_t int := 0; n_c int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-workout' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'sessions','[]'::jsonb)) loop
    insert into public.wk_sessions(id,user_id,sport,title,parts,started_at,ended_at,duration_sec,note)
    values ((r->>'id')::uuid, me, coalesce(r->>'sport','gym'), r->>'title',
            coalesce(array(select jsonb_array_elements_text(r->'parts')), '{}'),
            (r->>'started_at')::timestamptz, nullif(r->>'ended_at','')::timestamptz, nullif(r->>'duration_sec','')::int, r->>'note')
    on conflict (id) do update set sport=excluded.sport, title=excluded.title, parts=excluded.parts, started_at=excluded.started_at,
      ended_at=excluded.ended_at, duration_sec=excluded.duration_sec, note=excluded.note
      where public.wk_sessions.user_id = me;
    n_s := n_s + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'sets','[]'::jsonb)) loop
    if exists (select 1 from public.wk_sessions s where s.id = (r->>'session_id')::uuid and s.user_id = me) then
      insert into public.wk_sets(id,session_id,user_id,exercise_key,exercise_name,part,set_no,reps,weight_kg,rest_sec,done_at)
      values ((r->>'id')::uuid,(r->>'session_id')::uuid, me, r->>'exercise_key', r->>'exercise_name', r->>'part', (r->>'set_no')::int,
              coalesce((r->>'reps')::int,0), coalesce((r->>'weight_kg')::numeric,0), nullif(r->>'rest_sec','')::int, (r->>'done_at')::timestamptz)
      on conflict (id) do update set exercise_key=excluded.exercise_key, exercise_name=excluded.exercise_name, part=excluded.part,
        set_no=excluded.set_no, reps=excluded.reps, weight_kg=excluded.weight_kg, rest_sec=excluded.rest_sec, done_at=excluded.done_at
        where public.wk_sets.user_id = me;
      n_t := n_t + 1;
    end if;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'custom','[]'::jsonb)) loop
    insert into public.wk_custom_exercises(id,user_id,name,part) values ((r->>'id')::uuid, me, r->>'name', r->>'part')
    on conflict do nothing;
    n_c := n_c + 1;
  end loop;
  if jsonb_typeof(p_json->'plan') = 'object' then
    insert into public.wk_plans(user_id,days_per_week,split) values (me, coalesce((p_json->'plan'->>'days_per_week')::int,3), coalesce(p_json->'plan'->'split','[]'::jsonb))
    on conflict (user_id) do update set days_per_week=excluded.days_per_week, split=excluded.split, updated_at=now();
  end if;
  return jsonb_build_object('sessions', n_s, 'sets', n_t, 'custom', n_c);
end $$;
grant execute on function public.wk_export() to authenticated;
grant execute on function public.wk_import(jsonb) to authenticated;

-- >>>>>>>>>> 1018-workout-community.sql <<<<<<<<<<
-- =====================================================================
-- DATASMITH v2.54.0 — 1018-workout-community.sql  (Workout 2단계: 커뮤니티 · 실시간 공유 · 좋아요 · 전문가 조언 · 전문가 인증)
-- ■ 선택 실행(1017 을 먼저 실행해야 함). 기존 표·함수는 바꾸지 않고, wk_sessions 에 열 1개(is_public)만 추가합니다.
-- ■ 하는 일
--   wk_community   내 커뮤니티 사용 여부·닉네임(실명·이메일은 공개되지 않음)
--   wk_likes / wk_advice / wk_reports   좋아요 · 전문가 조언 · 신고   (표 직접 접근 없음 — 아래 함수로만)
--   wk_experts / wk_expert_requests     전문가 승인 목록 · 인증 신청(관리자 승인 필요, 거절 시 한 달 뒤 재신청)
--   Storage 비공개 버킷 wk-proofs       인증 자료(명함·재직증명서 등) — 본인과 최고관리자만 열람, 결정 후 파일 삭제
--   함수: wk_community_set · wk_set_public · wk_feed · wk_feed_detail · wk_like_toggle · wk_advice_add · wk_advice_delete · wk_report
--         wk_expert_apply · wk_expert_status · wk_admin_expert_list · wk_admin_expert_decide · wk_admin_expert_revoke · wk_admin_reports · wk_admin_report_handle
-- ■ 공개 범위: 커뮤니티를 「활성화」한 이용자끼리만 서로의 공개 운동을 봅니다. 공개는 이용자가 켠 운동만, 언제든 비활성화하면 즉시 모두 비공개.
--   다른 이용자에게는 닉네임·부위·시간·세트 기록만 보이며 계정 ID·이메일은 내려가지 않습니다.
-- ■ 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 되돌리기: sql/1018-workout-community-rollback.sql
-- =====================================================================

alter table public.wk_sessions add column if not exists is_public boolean not null default false;

create table if not exists public.wk_community (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  nickname text check (nickname is null or nickname ~ '^[가-힣A-Za-z0-9_]{2,12}$'),
  updated_at timestamptz not null default now()
);
create unique index if not exists wk_community_nick_uq on public.wk_community (lower(nickname)) where nickname is not null;

create table if not exists public.wk_likes (
  session_id uuid not null references public.wk_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (session_id, user_id)
);
create table if not exists public.wk_advice (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.wk_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists wk_advice_session on public.wk_advice(session_id, created_at);
create table if not exists public.wk_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('session','advice')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 200),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.wk_experts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  field text not null check (char_length(field) between 1 and 30),
  approved_at timestamptz not null default now(),
  approved_by uuid
);
create table if not exists public.wk_expert_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  field text not null check (char_length(field) between 1 and 30),
  intro text not null check (char_length(intro) between 1 and 300),
  proof_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 300),
  retry_after timestamptz,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create unique index if not exists wk_expert_req_one_pending on public.wk_expert_requests(user_id) where status = 'pending';

alter table public.wk_community enable row level security;
alter table public.wk_likes enable row level security;
alter table public.wk_advice enable row level security;
alter table public.wk_reports enable row level security;
alter table public.wk_experts enable row level security;
alter table public.wk_expert_requests enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='wk_community' and policyname='wk_community_own') then
    create policy wk_community_own on public.wk_community for select using (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_experts' and policyname='wk_experts_own') then
    create policy wk_experts_own on public.wk_experts for select using (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_expert_requests' and policyname='wk_expert_req_own') then
    create policy wk_expert_req_own on public.wk_expert_requests for select using (user_id = auth.uid());
  end if;
end $$;
revoke all on public.wk_community, public.wk_likes, public.wk_advice, public.wk_reports, public.wk_experts, public.wk_expert_requests from anon, authenticated;
grant select on public.wk_community, public.wk_experts, public.wk_expert_requests to authenticated;

-- 공개는 커뮤니티를 켠 이용자만 가능(직접 표를 고쳐도 막힘)
create or replace function public.wk_sessions_public_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_public and not exists (select 1 from public.wk_community c where c.user_id = new.user_id and c.enabled) then new.is_public := false; end if;
  return new;
end $$;
drop trigger if exists wk_sessions_public_guard on public.wk_sessions;
create trigger wk_sessions_public_guard before insert or update of is_public on public.wk_sessions for each row execute function public.wk_sessions_public_guard();

create or replace function public.wk_me_enabled() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select enabled from public.wk_community where user_id = auth.uid()), false) $$;

create or replace function public.wk_community_set(p_enabled boolean, p_nick text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nk text := nullif(btrim(coalesce(p_nick,'')), '');
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if nk is not null then
    if nk !~ '^[가-힣A-Za-z0-9_]{2,12}$' then raise exception 'NICK_INVALID'; end if;
    if lower(nk) ~ '(admin|datasmith|관리자|관리팀|운영자|운영진|공식)' then raise exception 'NICK_RESERVED'; end if;
    if exists (select 1 from public.wk_community c where lower(c.nickname) = lower(nk) and c.user_id <> me) then raise exception 'NICK_TAKEN'; end if;
  end if;
  if p_enabled and nk is null and not exists (select 1 from public.wk_community where user_id = me and nickname is not null) then raise exception 'NICK_REQUIRED'; end if;
  insert into public.wk_community(user_id, enabled, nickname) values (me, p_enabled, nk)
  on conflict (user_id) do update set enabled = excluded.enabled, nickname = coalesce(excluded.nickname, public.wk_community.nickname), updated_at = now();
  if not p_enabled then update public.wk_sessions set is_public = false where user_id = me and is_public; end if;
  return (select to_jsonb(c) - 'user_id' from public.wk_community c where c.user_id = me);
end $$;

create or replace function public.wk_set_public(p_session uuid, p_public boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare r boolean;
begin
  update public.wk_sessions set is_public = p_public where id = p_session and user_id = auth.uid() returning is_public into r;
  return coalesce(r, false);
end $$;

-- 공통: 공개 운동 요약
create or replace function public.wk_feed(p_limit int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  return coalesce((select jsonb_agg(x order by x.live desc, x.sort_at desc) from (
    select s.id, c.nickname as nick, e.field as expert, s.sport, s.parts, s.title, s.started_at, s.ended_at, s.duration_sec,
           (s.ended_at is null) as live, coalesce(s.ended_at, s.started_at) as sort_at,
           (select count(*) from public.wk_sets t where t.session_id = s.id) as sets_n,
           (select coalesce(sum(t.reps * t.weight_kg), 0) from public.wk_sets t where t.session_id = s.id) as volume,
           (select count(*) from public.wk_likes l where l.session_id = s.id) as likes,
           exists (select 1 from public.wk_likes l where l.session_id = s.id and l.user_id = me) as liked,
           (select count(*) from public.wk_advice a where a.session_id = s.id) as advice_n,
           (s.user_id = me) as mine
    from public.wk_sessions s
    join public.wk_community c on c.user_id = s.user_id and c.enabled and c.nickname is not null
    left join public.wk_experts e on e.user_id = s.user_id
    where s.is_public and (s.ended_at is not null or s.started_at > now() - interval '6 hours')
    order by (s.ended_at is null) desc, coalesce(s.ended_at, s.started_at) desc
    limit greatest(1, least(coalesce(p_limit, 30), 60))
  ) x), '[]'::jsonb);
end $$;

create or replace function public.wk_feed_detail(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); s record; owner uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  select * into s from public.wk_sessions where id = p_session and is_public;
  if not found or not exists (select 1 from public.wk_community c where c.user_id = s.user_id and c.enabled) then raise exception 'NOT_FOUND'; end if;
  owner := s.user_id;
  return jsonb_build_object(
    'id', s.id, 'mine', owner = me, 'live', s.ended_at is null,
    'sets', (select coalesce(jsonb_agg(jsonb_build_object('exercise_name', t.exercise_name, 'part', t.part, 'set_no', t.set_no, 'reps', t.reps, 'weight_kg', t.weight_kg) order by t.done_at), '[]'::jsonb) from public.wk_sets t where t.session_id = s.id),
    'advice', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'created_at', a.created_at, 'nick', c.nickname, 'expert', e.field,
                 'mine', a.user_id = me, 'can_delete', a.user_id = me or owner = me or public.livera_is_super_admin()) order by a.created_at), '[]'::jsonb)
               from public.wk_advice a left join public.wk_community c on c.user_id = a.user_id left join public.wk_experts e on e.user_id = a.user_id where a.session_id = s.id));
end $$;

create or replace function public.wk_like_toggle(p_session uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int; liked boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  if not exists (select 1 from public.wk_sessions s join public.wk_community c on c.user_id = s.user_id and c.enabled where s.id = p_session and s.is_public) then raise exception 'NOT_FOUND'; end if;
  if exists (select 1 from public.wk_likes where session_id = p_session and user_id = me) then
    delete from public.wk_likes where session_id = p_session and user_id = me; liked := false;
  else insert into public.wk_likes(session_id, user_id) values (p_session, me); liked := true; end if;
  select count(*) into n from public.wk_likes where session_id = p_session;
  return jsonb_build_object('liked', liked, 'count', n);
end $$;

create or replace function public.wk_advice_add(p_session uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); b text := btrim(coalesce(p_body,'')); id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  if not exists (select 1 from public.wk_experts where user_id = me) then raise exception 'NOT_EXPERT'; end if;
  if char_length(b) < 1 or char_length(b) > 500 then raise exception 'BODY_INVALID'; end if;
  if not exists (select 1 from public.wk_sessions s join public.wk_community c on c.user_id = s.user_id and c.enabled where s.id = p_session and s.is_public) then raise exception 'NOT_FOUND'; end if;
  if (select count(*) from public.wk_advice where user_id = me and created_at > now() - interval '1 hour') >= 20 then raise exception 'RATE_LIMIT'; end if;
  insert into public.wk_advice(session_id, user_id, body) values (p_session, me, b) returning wk_advice.id into id;
  return jsonb_build_object('id', id);
end $$;

create or replace function public.wk_advice_delete(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); a record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select a2.*, s.user_id as owner into a from public.wk_advice a2 join public.wk_sessions s on s.id = a2.session_id where a2.id = p_id;
  if not found then return false; end if;
  if a.user_id = me or a.owner = me or public.livera_is_super_admin() then delete from public.wk_advice where id = p_id; return true; end if;
  raise exception 'NO_PERMISSION';
end $$;

create or replace function public.wk_report(p_kind text, p_target uuid, p_reason text)
returns boolean language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  if p_kind not in ('session','advice') then raise exception 'BAD_KIND'; end if;
  if char_length(btrim(coalesce(p_reason,''))) < 1 then raise exception 'REASON_REQUIRED'; end if;
  if (select count(*) from public.wk_reports where reporter = me and created_at > now() - interval '1 hour') >= 10 then raise exception 'RATE_LIMIT'; end if;
  insert into public.wk_reports(reporter, kind, target_id, reason) values (me, p_kind, p_target, left(btrim(p_reason), 200));
  return true;
end $$;

-- 전문가 인증 ------------------------------------------------------------
create or replace function public.wk_expert_apply(p_field text, p_intro text, p_proof_path text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); last record; id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.wk_experts where user_id = me) then raise exception 'ALREADY_EXPERT'; end if;
  if exists (select 1 from public.wk_expert_requests where user_id = me and status = 'pending') then raise exception 'ALREADY_PENDING'; end if;
  select * into last from public.wk_expert_requests where user_id = me and status = 'rejected' order by decided_at desc limit 1;
  if found and last.retry_after is not null and last.retry_after > now() then raise exception 'RETRY_AFTER:%', to_char(last.retry_after at time zone 'Asia/Seoul', 'YYYY-MM-DD'); end if;
  if char_length(btrim(coalesce(p_field,''))) < 1 or char_length(btrim(coalesce(p_intro,''))) < 1 then raise exception 'FIELD_REQUIRED'; end if;
  if p_proof_path is null or p_proof_path not like (me::text || '/%') then raise exception 'PROOF_REQUIRED'; end if;
  insert into public.wk_expert_requests(user_id, field, intro, proof_path) values (me, left(btrim(p_field), 30), left(btrim(p_intro), 300), p_proof_path) returning wk_expert_requests.id into id;
  return jsonb_build_object('id', id);
end $$;

create or replace function public.wk_expert_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); e public.wk_experts%rowtype; r public.wk_expert_requests%rowtype; is_e boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into e from public.wk_experts where user_id = me; is_e := found;
  select * into r from public.wk_expert_requests where user_id = me order by created_at desc limit 1;
  return jsonb_build_object('expert', is_e, 'field', case when is_e then e.field end,
    'request', case when r.id is null then null else jsonb_build_object('status', r.status, 'created_at', r.created_at, 'decided_at', r.decided_at, 'retry_after', r.retry_after, 'reject_reason', r.reject_reason) end);
end $$;

create or replace function public.wk_admin_expert_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return jsonb_build_object(
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'user_id', r.user_id, 'email', u.email, 'nick', c.nickname, 'field', r.field, 'intro', r.intro, 'proof_path', r.proof_path,
                 'status', r.status, 'created_at', r.created_at, 'decided_at', r.decided_at, 'reject_reason', r.reject_reason) order by (r.status = 'pending') desc, r.created_at desc), '[]'::jsonb)
               from public.wk_expert_requests r left join auth.users u on u.id = r.user_id left join public.wk_community c on c.user_id = r.user_id),
    'experts', (select coalesce(jsonb_agg(jsonb_build_object('user_id', e.user_id, 'email', u.email, 'nick', c.nickname, 'field', e.field, 'approved_at', e.approved_at) order by e.approved_at desc), '[]'::jsonb)
               from public.wk_experts e left join auth.users u on u.id = e.user_id left join public.wk_community c on c.user_id = e.user_id));
end $$;

create or replace function public.wk_admin_expert_decide(p_id uuid, p_approve boolean, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; path text;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select * into r from public.wk_expert_requests where id = p_id and status = 'pending';
  if not found then raise exception 'NOT_PENDING'; end if;
  path := r.proof_path;
  if p_approve then
    insert into public.wk_experts(user_id, field, approved_by) values (r.user_id, r.field, auth.uid()) on conflict (user_id) do update set field = excluded.field, approved_at = now(), approved_by = auth.uid();
    update public.wk_expert_requests set status = 'approved', decided_at = now(), decided_by = auth.uid(), proof_path = null where id = p_id;
  else
    update public.wk_expert_requests set status = 'rejected', decided_at = now(), decided_by = auth.uid(), reject_reason = left(nullif(btrim(coalesce(p_reason,'')), ''), 300),
           retry_after = now() + interval '30 days', proof_path = null where id = p_id;
  end if;
  return jsonb_build_object('proof_path', path);
end $$;

create or replace function public.wk_admin_expert_revoke(p_user uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  delete from public.wk_experts where user_id = p_user;
  return true;
end $$;

create or replace function public.wk_admin_reports()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'target_id', r.target_id, 'reason', r.reason, 'created_at', r.created_at, 'handled', r.handled,
            'reporter', ru.email, 'target_text', case when r.kind = 'advice' then (select a.body from public.wk_advice a where a.id = r.target_id)
                                                     else (select array_to_string(s.parts, '·') || ' ' || coalesce(s.title,'') from public.wk_sessions s where s.id = r.target_id) end,
            'target_nick', case when r.kind = 'advice' then (select c.nickname from public.wk_advice a join public.wk_community c on c.user_id = a.user_id where a.id = r.target_id)
                                else (select c.nickname from public.wk_sessions s join public.wk_community c on c.user_id = s.user_id where s.id = r.target_id) end)
            order by r.handled, r.created_at desc) from public.wk_reports r left join auth.users ru on ru.id = r.reporter), '[]'::jsonb);
end $$;

create or replace function public.wk_admin_report_handle(p_id uuid, p_hide boolean default false)
returns boolean language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select * into r from public.wk_reports where id = p_id; if not found then return false; end if;
  if p_hide then
    if r.kind = 'advice' then delete from public.wk_advice where id = r.target_id;
    else update public.wk_sessions set is_public = false where id = r.target_id; end if;
  end if;
  update public.wk_reports set handled = true where id = p_id;
  return true;
end $$;

grant execute on function public.wk_community_set(boolean, text), public.wk_set_public(uuid, boolean), public.wk_feed(int), public.wk_feed_detail(uuid), public.wk_like_toggle(uuid),
  public.wk_advice_add(uuid, text), public.wk_advice_delete(uuid), public.wk_report(text, uuid, text), public.wk_expert_apply(text, text, text), public.wk_expert_status(),
  public.wk_admin_expert_list(), public.wk_admin_expert_decide(uuid, boolean, text), public.wk_admin_expert_revoke(uuid), public.wk_admin_reports(), public.wk_admin_report_handle(uuid, boolean) to authenticated;

-- 인증 자료 저장소(비공개) ---------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wk-proofs', 'wk-proofs', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='wk_proofs_insert') then
    create policy wk_proofs_insert on storage.objects for insert to authenticated with check (bucket_id = 'wk-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='wk_proofs_select') then
    create policy wk_proofs_select on storage.objects for select to authenticated using (bucket_id = 'wk-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.livera_is_super_admin()));
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='wk_proofs_delete') then
    create policy wk_proofs_delete on storage.objects for delete to authenticated using (bucket_id = 'wk-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.livera_is_super_admin()));
  end if;
end $$;

-- >>>>>>>>>> 1019-workout-ranking.sql <<<<<<<<<<
-- DATASMITH Workout 2-2단계: 실시간 랭킹 · 타이틀 (선택 · 1018 적용 후 실행)
-- 안전장치: 이미 있으면 건너뜀(여러 번 실행 가능) · 기존 표/데이터 삭제 없음 · 되돌리기: 1019-workout-ranking-rollback.sql
-- 순서: 1017 → 1018 → 1019. (1019 를 적용한 뒤에는 1018 을 다시 실행하지 마세요 — 피드 함수의 타이틀 표시가 사라집니다)
-- 랭킹은 커뮤니티를 켠 이용자가 「공개」한 오늘(KST) 운동만 집계합니다. 타이틀은 서버가 기록을 보고 직접 부여하므로 조작할 수 없습니다.

alter table public.wk_community add column if not exists title_key text;

create table if not exists public.wk_titles (
  user_id uuid not null references auth.users(id) on delete cascade,
  key text not null check (key ~ '^[a-z0-9_]{2,30}$'),
  earned_at timestamptz not null default now(),
  primary key (user_id, key)
);
alter table public.wk_titles enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='wk_titles' and policyname='wk_titles_own') then
    create policy wk_titles_own on public.wk_titles for select using (user_id = auth.uid());
  end if;
end $$;
revoke all on public.wk_titles from anon, authenticated;
grant select on public.wk_titles to authenticated;

-- 내부용: 오늘(KST) 공개 운동 집계 (직접 호출 불가)
create or replace function public.wk_rank_rows(p_metric text)
returns table(user_id uuid, value numeric, live boolean) language sql stable security definer set search_path = public as $$
  select s.user_id,
         case when p_metric = 'volume'
              then coalesce(sum((select coalesce(sum(t.reps * t.weight_kg), 0) from public.wk_sets t where t.session_id = s.id)), 0)::numeric
              else coalesce(sum(least(coalesce(s.duration_sec, extract(epoch from now() - s.started_at)::int), 14400)), 0)::numeric end as value,
         bool_or(s.ended_at is null) as live
  from public.wk_sessions s
  join public.wk_community c on c.user_id = s.user_id and c.enabled and c.nickname is not null
  where s.is_public and (s.started_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date
  group by s.user_id
  having case when p_metric = 'volume' then sum((select coalesce(sum(t.reps * t.weight_kg), 0) from public.wk_sets t where t.session_id = s.id)) > 0 else true end;
$$;
revoke all on function public.wk_rank_rows(text) from public, anon, authenticated;

create or replace function public.wk_rank_today(p_metric text default 'time')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); m text := case when p_metric = 'volume' then 'volume' else 'time' end;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  return jsonb_build_object('metric', m, 'total', (select count(*) from public.wk_rank_rows(m)),
    'rows', coalesce((select jsonb_agg(x order by x.rank) from (
      select rank() over (order by r.value desc) as rank, c.nickname as nick, c.title_key as ttl, r.value, r.live, (r.user_id = me) as mine
      from public.wk_rank_rows(m) r join public.wk_community c on c.user_id = r.user_id
      order by r.value desc limit 20) x), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', q.rank, 'value', q.value) from (
      select r.user_id, r.value, rank() over (order by r.value desc) as rank from public.wk_rank_rows(m) r) q where q.user_id = me));
end $$;

-- 내 기록을 보고 타이틀을 부여(이미 가진 것은 그대로). 새로 얻은 타이틀 키 목록과 보유 목록을 돌려줍니다.
create or replace function public.wk_titles_sync()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int; vol numeric; best int; cur int; k text; newk text[] := '{}'; ins int; top_v numeric; my_v numeric; cnt int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select count(*) into n from public.wk_sessions where user_id = me and ended_at is not null;
  select coalesce(sum(t.reps * t.weight_kg), 0) into vol from public.wk_sets t join public.wk_sessions s on s.id = t.session_id where s.user_id = me and s.ended_at is not null;
  select coalesce(max(c), 0) into best from (
    select count(*) c from (select d, d - (row_number() over (order by d))::int g from (
      select distinct (started_at at time zone 'Asia/Seoul')::date d from public.wk_sessions where user_id = me and ended_at is not null) z) y group by g) w;
  for k in select unnest(array[
      case when n >= 10 then 'ses10' end, case when n >= 50 then 'ses50' end, case when n >= 100 then 'ses100' end,
      case when vol >= 10000 then 'vol10t' end, case when vol >= 100000 then 'vol100t' end,
      case when best >= 3 then 'streak3' end, case when best >= 7 then 'streak7' end, case when best >= 30 then 'streak30' end]) loop
    if k is not null then insert into public.wk_titles(user_id, key) values (me, k) on conflict do nothing; get diagnostics ins = row_count; if ins > 0 then newk := array_append(newk, k); end if; end if;
  end loop;
  -- 오늘 1등(참여자 2명 이상, 본인 10분 이상 / 볼륨은 1,000kg 이상)
  if public.wk_me_enabled() then
    select count(*), max(value) into cnt, top_v from public.wk_rank_rows('time');
    select value into my_v from public.wk_rank_rows('time') where user_id = me;
    if cnt >= 2 and my_v is not null and my_v >= 600 and my_v >= top_v then
      insert into public.wk_titles(user_id, key) values (me, 'first_rank') on conflict do nothing; get diagnostics ins = row_count; if ins > 0 then newk := array_append(newk, 'first_rank'::text); end if;
    end if;
    select count(*), max(value) into cnt, top_v from public.wk_rank_rows('volume');
    select value into my_v from public.wk_rank_rows('volume') where user_id = me;
    if cnt >= 2 and my_v is not null and my_v >= 1000 and my_v >= top_v then
      insert into public.wk_titles(user_id, key) values (me, 'vol_rank') on conflict do nothing; get diagnostics ins = row_count; if ins > 0 then newk := array_append(newk, 'vol_rank'::text); end if;
    end if;
  end if;
  return jsonb_build_object('new', to_jsonb(newk), 'owned', (select coalesce(jsonb_agg(key order by earned_at), '[]'::jsonb) from public.wk_titles where user_id = me),
    'current', (select title_key from public.wk_community where user_id = me), 'stats', jsonb_build_object('sessions', n, 'volume', vol, 'streak', best));
end $$;

create or replace function public.wk_title_set(p_key text)
returns text language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_key is not null and not exists (select 1 from public.wk_titles where user_id = me and key = p_key) then raise exception 'TITLE_NOT_OWNED'; end if;
  update public.wk_community set title_key = p_key, updated_at = now() where user_id = me;
  if not found then raise exception 'COMMUNITY_OFF'; end if;
  return p_key;
end $$;

grant execute on function public.wk_rank_today(text), public.wk_titles_sync(), public.wk_title_set(text) to authenticated;

-- 타이틀 표시를 위해 피드·상세 함수를 교체(내용은 1018 과 같고 title 항목만 추가)
create or replace function public.wk_feed(p_limit int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  return coalesce((select jsonb_agg(x order by x.live desc, x.sort_at desc) from (
    select s.id, c.nickname as nick, c.title_key as ttl, e.field as expert, s.sport, s.parts, s.title, s.started_at, s.ended_at, s.duration_sec,
           (s.ended_at is null) as live, coalesce(s.ended_at, s.started_at) as sort_at,
           (select count(*) from public.wk_sets t where t.session_id = s.id) as sets_n,
           (select coalesce(sum(t.reps * t.weight_kg), 0) from public.wk_sets t where t.session_id = s.id) as volume,
           (select count(*) from public.wk_likes l where l.session_id = s.id) as likes,
           exists (select 1 from public.wk_likes l where l.session_id = s.id and l.user_id = me) as liked,
           (select count(*) from public.wk_advice a where a.session_id = s.id) as advice_n,
           (s.user_id = me) as mine
    from public.wk_sessions s
    join public.wk_community c on c.user_id = s.user_id and c.enabled and c.nickname is not null
    left join public.wk_experts e on e.user_id = s.user_id
    where s.is_public and (s.ended_at is not null or s.started_at > now() - interval '6 hours')
    order by (s.ended_at is null) desc, coalesce(s.ended_at, s.started_at) desc
    limit greatest(1, least(coalesce(p_limit, 30), 60))
  ) x), '[]'::jsonb);
end $$;

create or replace function public.wk_feed_detail(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); s record; owner uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  select * into s from public.wk_sessions where id = p_session and is_public;
  if not found or not exists (select 1 from public.wk_community c where c.user_id = s.user_id and c.enabled) then raise exception 'NOT_FOUND'; end if;
  owner := s.user_id;
  return jsonb_build_object(
    'id', s.id, 'mine', owner = me, 'live', s.ended_at is null,
    'sets', (select coalesce(jsonb_agg(jsonb_build_object('exercise_name', t.exercise_name, 'part', t.part, 'set_no', t.set_no, 'reps', t.reps, 'weight_kg', t.weight_kg) order by t.done_at), '[]'::jsonb) from public.wk_sets t where t.session_id = s.id),
    'advice', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'created_at', a.created_at, 'nick', c.nickname, 'ttl', c.title_key, 'expert', e.field,
                 'mine', a.user_id = me, 'can_delete', a.user_id = me or owner = me or public.livera_is_super_admin()) order by a.created_at), '[]'::jsonb)
               from public.wk_advice a left join public.wk_community c on c.user_id = a.user_id left join public.wk_experts e on e.user_id = a.user_id where a.session_id = s.id));
end $$;

grant execute on function public.wk_feed(int), public.wk_feed_detail(uuid) to authenticated;

-- >>>>>>>>>> 1021-workout-body.sql <<<<<<<<<<
-- =====================================================================
-- DATASMITH v2.60.0 — 1021-workout-body.sql  (Workout: 내 신체 정보 · 인바디 누적 · 칼로리 추정)
-- ■ 선택 실행(1017 이후). 새 표 2개만 추가하며 기존 표·함수는 바꾸지 않습니다.
-- ■ 하는 일
--   wk_profile    성별 · 키 · 몸무게 · 출생연도 (이용자가 직접 입력, 건강정보이므로 별도 동의 시각을 함께 저장)
--   wk_body_logs  인바디 등 신체 측정값 누적(날짜별 JSON). AI 도구로 인바디 사진을 JSON 으로 바꿔 올린 값
--   wk_sets.active_sec  세트 시작~끝난 시간(초) 칸 1개 추가(칼로리 추정용, 비어 있어도 됨)
-- ■ 보안: 모든 표 RLS — 본인만 읽기/쓰기. 다른 이용자·커뮤니티에는 절대 공개되지 않습니다. 동의 철회(삭제) 시 즉시 삭제됩니다.
-- ■ 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 되돌리기: sql/1021-workout-body-rollback.sql
-- =====================================================================

create table if not exists public.wk_profile (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  sex text check (sex is null or sex in ('male','female','other')),
  height_cm numeric(5,1) check (height_cm is null or height_cm between 80 and 250),
  weight_kg numeric(5,1) check (weight_kg is null or weight_kg between 20 and 400),
  birth_year int check (birth_year is null or birth_year between 1900 and 2100),
  consent_at timestamptz not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.wk_body_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  measured_at date not null,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 8000),
  created_at timestamptz not null default now(),
  unique (user_id, measured_at)
);
create index if not exists wk_body_logs_user on public.wk_body_logs(user_id, measured_at desc);

alter table public.wk_profile enable row level security;
alter table public.wk_body_logs enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where tablename='wk_profile' and policyname='wk_profile_own') then
    create policy wk_profile_own on public.wk_profile for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_body_logs' and policyname='wk_body_own') then
    create policy wk_body_own on public.wk_body_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;

revoke all on public.wk_profile, public.wk_body_logs from anon;
grant select, insert, update, delete on public.wk_profile, public.wk_body_logs to authenticated;

-- 세트 진행 시간(초): 칼로리 추정에만 사용. 기존 기록은 비어 있고, 비어 있으면 횟수로 추정합니다.
alter table public.wk_sets add column if not exists active_sec int;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'wk_sets_active_sec_chk') then
    alter table public.wk_sets add constraint wk_sets_active_sec_chk check (active_sec is null or (active_sec >= 0 and active_sec <= 3600));
  end if;
end $$;

-- >>>>>>>>>> 1022-workout-flows.sql <<<<<<<<<<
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

-- >>>>>>>>>> 1023-workout-custom-sports.sql <<<<<<<<<<
-- =====================================================================
-- DATASMITH v2.62.0 — 1023-workout-custom-sports.sql  (Workout: 내가 종목 이름을 직접 추가)
-- ■ 선택 실행(1017 다음, 1022 를 썼다면 그 다음). 새 표는 없고, 「종목」 칸에 허용하는 값만 넓힙니다.
-- ■ 하는 일: wk_sessions.sport · wk_flows.sport 가 기본 7종(헬스·골프·야구·축구·테니스·러닝·기타)만 허용하던 것을
--           한글·영문·숫자·공백·_·- 1~12자 이름으로 넓힙니다. 기존 기록은 그대로입니다.
-- ■ 실행하지 않으면: 기본 7종만 쓸 수 있고 「+ 종목 추가」는 준비 중 안내가 나옵니다.
-- ■ 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 되돌리기: sql/1023-workout-custom-sports-rollback.sql
-- =====================================================================
alter table public.wk_sessions drop constraint if exists wk_sessions_sport_check;
alter table public.wk_sessions drop constraint if exists wk_sessions_sport_name_chk;
alter table public.wk_sessions add constraint wk_sessions_sport_name_chk check (sport ~ '^[0-9A-Za-z가-힣 _-]{1,12}$');
do $$ begin
  if to_regclass('public.wk_flows') is not null then
    alter table public.wk_flows drop constraint if exists wk_flows_sport_check;
    alter table public.wk_flows drop constraint if exists wk_flows_sport_name_chk;
    alter table public.wk_flows add constraint wk_flows_sport_name_chk check (sport ~ '^[0-9A-Za-z가-힣 _-]{1,12}$');
  end if;
end $$;
