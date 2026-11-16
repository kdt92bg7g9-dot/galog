-- ============================================================
-- [1175] PROJECT 1차안 — 여행·이사·출산 준비·이직 준비·결혼 준비 같은 큰 계획 (2026-11-16 대표 지시, 스테이징 먼저)
--   · 프로젝트(ds_proj) 하나에 할 일·예산·메모(ds_proj_items)를 담습니다. 본인 기록만 읽고 쓸 수 있습니다(RLS).
--   · 다른 서비스로 이어 주기(가계부 칸 채우기·캘린더 일정·이력서 열기 등)는 화면에서 이용자가 누를 때만 합니다. 이 표는 그 연결을 「어디로 보냈는지」만 적습니다.
--   · 한도: 프로젝트 50개, 프로젝트마다 항목 500개.
--   · 새 표 2개 + 함수만 만듭니다. 이용자 데이터를 바꾸거나 지우지 않습니다. 재실행 안전. 되돌리기: 1175-project-rollback.sql
-- ============================================================
create table if not exists public.ds_proj (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'etc' check (kind in ('trip', 'move', 'baby', 'job', 'wedding', 'etc')),
  title text not null check (char_length(title) between 1 and 60),
  start_on date,
  due_on date,
  budget bigint check (budget is null or (budget >= 0 and budget <= 100000000000)),
  status text not null default 'on' check (status in ('on', 'done', 'archived')),
  note text check (note is null or char_length(note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  done_at timestamptz,
  check (due_on is null or start_on is null or due_on >= start_on)
);
create index if not exists ds_proj_user on public.ds_proj(user_id, status, due_on);

create table if not exists public.ds_proj_items (
  id uuid primary key default gen_random_uuid(),
  proj_id uuid not null references public.ds_proj(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null default 'task' check (type in ('task', 'cost', 'note')),
  title text not null check (char_length(title) between 1 and 120),
  due_on date,
  done boolean not null default false,
  done_at timestamptz,
  amount bigint check (amount is null or (amount >= 0 and amount <= 100000000000)),
  paid boolean not null default false,
  link_svc text check (link_svc is null or link_svc in ('asset', 'pet', 'cv', 'workout', 'envelope', 'business', 'cal')),
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ds_proj_items_proj on public.ds_proj_items(proj_id, type, sort);
create index if not exists ds_proj_items_user on public.ds_proj_items(user_id);

alter table public.ds_proj enable row level security;
alter table public.ds_proj_items enable row level security;
drop policy if exists ds_proj_own on public.ds_proj;
create policy ds_proj_own on public.ds_proj for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists ds_proj_items_own on public.ds_proj_items;
create policy ds_proj_items_own on public.ds_proj_items for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.ds_proj p where p.id = proj_id and p.user_id = auth.uid()));
revoke all on public.ds_proj, public.ds_proj_items from anon;
grant select, insert, update, delete on public.ds_proj, public.ds_proj_items to authenticated;

/* 한도·고친 시각 — 넣기 전에 확인합니다(표마다 함수 하나: 칸 이름이 달라서) */
create or replace function public._ds_proj_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.ds_proj where user_id = new.user_id) >= 50 then raise exception 'proj_limit'; end if;
  new.updated_at := now();
  if new.status = 'done' and (tg_op = 'INSERT' or old.status <> 'done') then new.done_at := now(); elsif new.status <> 'done' then new.done_at := null; end if;
  return new;
end $$;
create or replace function public._ds_proj_item_guard() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.ds_proj_items where proj_id = new.proj_id) >= 500 then raise exception 'proj_item_limit'; end if;
  new.updated_at := now();
  if new.done and (tg_op = 'INSERT' or not old.done) then new.done_at := now(); elsif not new.done then new.done_at := null; end if;
  return new;
end $$;
revoke all on function public._ds_proj_guard(), public._ds_proj_item_guard() from public, anon, authenticated;
drop trigger if exists ds_proj_guard on public.ds_proj;
create trigger ds_proj_guard before insert or update on public.ds_proj for each row execute function public._ds_proj_guard();
drop trigger if exists ds_proj_items_guard on public.ds_proj_items;
create trigger ds_proj_items_guard before insert or update on public.ds_proj_items for each row execute function public._ds_proj_item_guard();
