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
