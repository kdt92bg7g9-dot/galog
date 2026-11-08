-- =====================================================================
-- DATASMITH v2.64.0 — 1026-workout-meals.sql  (Workout: 식단 기록)
-- ■ 선택 실행(1017 이후). 새 표 1개만 추가하며 기존 표·함수는 바꾸지 않습니다. 재실행 안전.
-- ■ wk_meals  내가 먹은 식사 기록(날짜·구분·음식 이름·칼로리·탄수·단백질·지방·당류·나트륨·출처·예상 여부)
--   · 출처(source): manual(직접) / label(성분표) / photo(사진 추정) / receipt(배달 구매내역 예상)
--   · 사진·구매내역 원본은 저장하지 않습니다(AI 도구가 JSON 으로 바꾼 값만 저장).
-- ■ 보안: RLS — 본인만 읽기/쓰기. 다른 이용자·커뮤니티에는 공개되지 않으며, 계정 삭제 시 함께 삭제됩니다.
-- ■ 되돌리기: sql/1026-workout-meals-rollback.sql (※ 식단 기록이 모두 삭제됩니다 — 먼저 백업을 내려받으세요)
-- =====================================================================
create table if not exists public.wk_meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  eaten_on date not null,
  meal_type text not null default 'other' check (meal_type in ('breakfast','lunch','dinner','snack','delivery','other')),
  name text not null check (char_length(name) between 1 and 60),
  kcal int not null check (kcal between 0 and 5000),
  carb_g numeric(6,1) check (carb_g is null or carb_g between 0 and 1000),
  protein_g numeric(6,1) check (protein_g is null or protein_g between 0 and 1000),
  fat_g numeric(6,1) check (fat_g is null or fat_g between 0 and 1000),
  sugar_g numeric(6,1) check (sugar_g is null or sugar_g between 0 and 1000),
  sodium_mg numeric(7,1) check (sodium_mg is null or sodium_mg between 0 and 20000),
  source text not null default 'manual' check (source in ('manual','label','photo','receipt')),
  estimated boolean not null default false,
  memo text check (memo is null or char_length(memo) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists wk_meals_user_day on public.wk_meals(user_id, eaten_on desc);
alter table public.wk_meals enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='wk_meals' and policyname='wk_meals_own') then
    create policy wk_meals_own on public.wk_meals for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;
revoke all on public.wk_meals from anon;
grant select, insert, update, delete on public.wk_meals to authenticated;
