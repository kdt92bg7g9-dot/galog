-- ============================================================
-- [1162] 포스트잇(메모판) + 다이어리 (2026-11-15 대표 지시, 재실행 안전)
--   · 공방 아이템 값표에 fx_memo(메모판)·fx_diary(다이어리) — 무료, 모든 공방
--   · 포스트잇 = 캘린더 메모(ds_calendar_items, kind 'memo')와 같은 자료. 칸 3개 추가: color(종이 색) · remind_at(알림 받을 때) · reminded_at(보낸 때)
--     → 메모판에 붙이면 캘린더에 보이고, 캘린더 메모도 메모판에 보입니다.
--   · 포스트잇 알림: 5분마다 정한 때가 된 포스트잇을 알림함에 넣고, 넣은 것이 있을 때만 알림 발송(notify-run)을 부릅니다.
--     이용자가 직접 정한 알림이라 광고성 아님. 알림 설정 「캘린더 → 포스트잇 알림」으로 끌 수 있음.
--   · 다이어리 ds_diary: 날짜별 기분(1~5)·한 줄(300자). 본인만 읽고 씀. 탈퇴하면 함께 삭제.
--   · ds_diary_range: 기간의 날짜별 기분·한 줄 + 그날 기록한 서비스(ds_engage_days) + 캘린더 일정·메모 수(내용 없이 개수만)
--   · 이용자 데이터를 바꾸거나 지우지 않습니다. 되돌리기: sql/1162-postit-diary-rollback.sql
-- ============================================================
do $$
declare add jsonb := '{"fx_memo":[0,0,"fx","memo",0],"fx_diary":[0,0,"fx","diary",0]}';
begin
  execute format('create or replace function public._ds_ws_cat() returns jsonb language sql immutable set search_path = public, pg_temp as $c$ select %L::jsonb $c$', (public._ds_ws_cat() || add)::text);
end $$;
revoke all on function public._ds_ws_cat() from public, anon, authenticated;

alter table public.ds_calendar_items add column if not exists color text;
alter table public.ds_calendar_items add column if not exists remind_at timestamptz;
alter table public.ds_calendar_items add column if not exists reminded_at timestamptz;
do $$ begin
  alter table public.ds_calendar_items add constraint ds_cal_color_chk check (color is null or color in ('y', 'p', 'b', 'g', 'o'));
exception when duplicate_object then null; end $$;
create index if not exists ds_cal_remind_idx on public.ds_calendar_items (remind_at) where remind_at is not null and reminded_at is null;

insert into public.datasmith_notif_events (service, category, event_key, label)
values ('os', '캘린더', 'postit.remind', '포스트잇 알림(정한 때)') on conflict do nothing;

create or replace function public.ds_postit_due_notifications(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path to 'public' as $fn$
declare n int := 0; c int; r record;
begin
  for r in select i.id, i.user_id, i.body, i.remind_at from public.ds_calendar_items i
            where i.kind = 'memo' and i.remind_at is not null and i.reminded_at is null and i.done = false
              and i.remind_at <= p_now and i.remind_at > p_now - interval '1 day'
            order by i.remind_at limit 500
  loop
    update public.ds_calendar_items set reminded_at = p_now where id = r.id;
    if not public.datasmith_notif_channel_ok(r.user_id, 'os', '캘린더', 'postit.remind', 'in_app') then continue; end if;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (r.user_id, 'os', 'event', '포스트잇: ' || left(regexp_replace(coalesce(r.body, ''), '\s+', ' ', 'g'), 60),
            to_char(r.remind_at at time zone 'Asia/Seoul', 'MM"월 "DD"일 "HH24":"MI') || '에 알려 달라고 하신 포스트잇입니다.',
            '/diary/?tab=memo', false, '캘린더', 'os:postit.remind:' || r.id, 'os:postit.remind:' || r.id || ':' || extract(epoch from r.remind_at)::bigint)
    on conflict do nothing;
    get diagnostics c = row_count; n := n + c;
  end loop;
  return n;
end $fn$;
revoke all on function public.ds_postit_due_notifications(timestamptz) from public, anon, authenticated;

create table if not exists public.ds_diary (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null check (day between '2000-01-01' and '2100-12-31'),
  mood smallint check (mood between 1 and 5),
  line text check (char_length(line) <= 300),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.ds_diary enable row level security;
drop policy if exists ds_diary_own on public.ds_diary;
create policy ds_diary_own on public.ds_diary for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.ds_diary from anon;
grant select, insert, update, delete on public.ds_diary to authenticated;

create or replace function public.ds_diary_range(p_from date, p_to date) returns json
language plpgsql stable security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); a date := least(p_from, p_to); b date := greatest(p_from, p_to);
begin
  if me is null then return '[]'::json; end if;
  if b - a > 62 then b := a + 62; end if;
  return (select coalesce(json_agg(x order by x.day desc), '[]'::json) from (
    select g::date as day,
      (select d.mood from public.ds_diary d where d.user_id = me and d.day = g::date) mood,
      (select d.line from public.ds_diary d where d.user_id = me and d.day = g::date) line,
      (select coalesce(array_agg(e.service order by e.service), '{}') from public.ds_engage_days e where e.user_id = me and e.day = g::date) svcs,
      (select count(*) from public.ds_calendar_items i where i.user_id = me and i.day = g::date and i.kind = 'event')::int ev,
      (select count(*) from public.ds_calendar_items i where i.user_id = me and i.day = g::date and i.kind = 'memo')::int memo
    from generate_series(a, b, interval '1 day') g) x);
end $fn$;
revoke all on function public.ds_diary_range(date, date) from public, anon;
grant execute on function public.ds_diary_range(date, date) to authenticated;

select cron.unschedule(jobid) from cron.job where jobname = 'ds-postit-due';
select cron.schedule('ds-postit-due', '*/5 * * * *', $cron$select case when public.ds_postit_due_notifications() > 0 then net.http_post(url := 'https://rnyfvhttbqkuaixotloc.supabase.co/functions/v1/notify-run', headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='ds_cron_secret')), body := '{}'::jsonb, timeout_milliseconds := 120000) end$cron$);
notify pgrst, 'reload schema';
select '1162 ok' as ok;
