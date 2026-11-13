-- 1132 — 홈 캘린더 일정에 장소·종료 시각·링크 (2026-11-13 대표 지시)
--  · 필수(「자세히 입력」 칸을 쓰려면). 그 전에도 지금처럼 제목·시간만으로 저장됩니다.
--  · 이용자 데이터는 바꾸거나 지우지 않습니다. 칸 3개(place, end_time, url)를 더하고 함수 2개를 새로 씁니다. 설명은 원래 있던 body 칸을 씁니다.
--  · 되돌리기: sql/1132-calendar-details-rollback.sql
alter table public.ds_calendar_items add column if not exists place text;
alter table public.ds_calendar_items add column if not exists end_time text;
alter table public.ds_calendar_items add column if not exists url text;

create or replace function public.ds_calendar_items_guard() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
begin
  new.updated_at := now();
  new.title := btrim(new.title); new.body := btrim(new.body);
  new.place := nullif(left(btrim(coalesce(new.place, '')), 120), '');
  new.url := nullif(left(btrim(coalesce(new.url, '')), 500), '');
  if new.url is not null and new.url !~* '^https?://' then new.url := null; end if;          -- 웹 주소만 받습니다
  if new.end_time is not null and new.end_time !~ '^\d\d:\d\d$' then new.end_time := null; end if;
  if new.at_time is null then new.end_time := null; end if;                                     -- 시작 시각이 없으면 종료 시각도 없음
  if tg_op = 'INSERT' and (select count(*) from public.ds_calendar_items where user_id = new.user_id) >= 3000 then
    raise exception 'CAL_LIMIT';
  end if;
  if new.title = '' and new.body = '' then raise exception 'CAL_EMPTY'; end if;
  return new;
end $fn$;

create or replace function public.ds_calendar_shared(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception 'INVALID_RANGE'; end if;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into r from (
    select jsonb_build_object('id', c.id, 'day', c.day, 'at_time', c.at_time, 'end_time', c.end_time, 'place', c.place, 'title', c.title, 'body', c.body, 'done', c.done, 'owner', public._ds_disp(c.user_id)) x
      from public.ds_calendar_items c
     where c.kind = 'event' and c.day between p_from and p_to
       and c.user_id in (select public.ds_shared_with_me('calendar'))
     order by c.day, c.at_time nulls first
     limit 1000
  ) q;
  return r;
end $fn$;
notify pgrst, 'reload schema';
select '1132 ok' as ok;
