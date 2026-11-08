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
