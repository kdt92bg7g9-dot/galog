-- =====================================================================
-- 1113 · 홈 캘린더 — 빠른 입력(내 일정) · 빠른 메모 · 서비스별 표시 설정   (2026-11-12)
-- ■ 무엇을 하나
--   · 홈 화면 위쪽 가로 캘린더에서 이용자가 직접 적는 「내 일정」과 「메모」를 저장하는 표(ds_calendar_items)
--   · 캘린더에 어느 서비스 일정을 보일지(끄기) 저장하는 표(ds_calendar_prefs) — 기기를 바꿔도 같은 설정
--   · 다른 서비스 일정은 새로 저장하지 않습니다. 각 서비스에 이미 있는 기록(접종 예정일·결제일 등)을 화면에서 읽어 보여 줄 뿐입니다.
-- ■ 보호: 본인 행만 읽고 쓸 수 있음(RLS) · 글자 수 제한(제목 80자, 메모 1,000자) · 계정당 3,000개까지
-- ■ 백업: user_id 칸이 있어 통합 백업(1040)에 자동으로 들어갑니다.
-- ■ 건드리지 않는 것: 기존 표·함수·데이터. 새 표 2개만 추가합니다. 재실행 안전.
-- ■ 되돌리기: 1113-home-calendar-rollback.sql (이 표의 내용이 함께 지워지므로 백업 후 실행)
-- =====================================================================
begin;

create table if not exists public.ds_calendar_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,
  at_time text,
  kind text not null default 'event',
  title text not null default '',
  body text not null default '',
  done boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ds_cal_kind_chk check (kind in ('event','memo')),
  constraint ds_cal_time_chk check (at_time is null or at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  constraint ds_cal_title_chk check (char_length(title) <= 80),
  constraint ds_cal_body_chk check (char_length(body) <= 1000),
  constraint ds_cal_day_chk check (day between date '2000-01-01' and date '2100-12-31')
);
create index if not exists ds_calendar_items_user_day on public.ds_calendar_items (user_id, day);

create table if not exists public.ds_calendar_prefs (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  hidden text[] not null default '{}',
  updated_at timestamptz not null default now(),
  constraint ds_cal_prefs_chk check (hidden <@ array['asset','pet','cv','workout','envelope','business','mine']::text[])
);

alter table public.ds_calendar_items enable row level security;
alter table public.ds_calendar_prefs enable row level security;

drop policy if exists ds_cal_items_own on public.ds_calendar_items;
create policy ds_cal_items_own on public.ds_calendar_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists ds_cal_prefs_own on public.ds_calendar_prefs;
create policy ds_cal_prefs_own on public.ds_calendar_prefs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on public.ds_calendar_items, public.ds_calendar_prefs from anon;
grant select, insert, update, delete on public.ds_calendar_items, public.ds_calendar_prefs to authenticated;

-- 수정 시각 · 계정당 개수 제한
create or replace function public.ds_calendar_items_guard()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  new.updated_at := now();
  new.title := btrim(new.title); new.body := btrim(new.body);
  if tg_op = 'INSERT' and (select count(*) from public.ds_calendar_items where user_id = new.user_id) >= 3000 then
    raise exception 'CAL_LIMIT';
  end if;
  if new.title = '' and new.body = '' then raise exception 'CAL_EMPTY'; end if;
  return new;
end $$;
revoke all on function public.ds_calendar_items_guard() from public, anon, authenticated;
drop trigger if exists ds_calendar_items_guard on public.ds_calendar_items;
create trigger ds_calendar_items_guard before insert or update on public.ds_calendar_items
  for each row execute function public.ds_calendar_items_guard();

commit;
