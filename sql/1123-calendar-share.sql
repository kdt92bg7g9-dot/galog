-- 1123 홈 캘린더 공유 (2026-11-12 대표 지시)
-- · 연결된 계정(내 계정 → 함께 쓰기)에게 「내가 직접 넣은 일정」을 보여 줄 수 있게 합니다. 켜고 끄기는 다른 서비스와 같은 자리(ds_link_set_share, 서비스 값 'calendar').
-- · 보여 주는 것: ds_calendar_items 의 일정(kind='event')만. 메모(kind='memo')와 각 서비스에서 온 내역은 보여 주지 않습니다. 상대는 보기만 할 수 있고 고치거나 지울 수 없습니다.
-- · 이용자 데이터를 바꾸거나 지우지 않습니다. 재실행 안전.
-- · 되돌리기: sql/1123-calendar-share-rollback.sql
alter table public.ds_link_shares drop constraint if exists ds_link_shares_service_key_check;
alter table public.ds_link_shares add constraint ds_link_shares_service_key_check check (service_key = any (array['asset','pet','cv','business','workout','calendar']));
-- 캘린더의 「숨길 항목」 목록에 '공유받은 일정(shared)'을 넣을 수 있게 합니다
alter table public.ds_calendar_prefs drop constraint if exists ds_cal_prefs_chk;
alter table public.ds_calendar_prefs add constraint ds_cal_prefs_chk check (hidden <@ array['asset','pet','cv','workout','envelope','business','mine','shared']::text[]);
do $do$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'ds_link_set_share' limit 1;
  if d is null then raise exception '1123: ds_link_set_share 가 없습니다'; end if;
  if position('''calendar''' in d) = 0 then
    if position('(''asset'',''pet'',''cv'',''business'',''workout'')' in d) = 0 then raise exception '1123: ds_link_set_share 의 서비스 목록이 예상과 다릅니다'; end if;
    execute replace(d, '(''asset'',''pet'',''cv'',''business'',''workout'')', '(''asset'',''pet'',''cv'',''business'',''workout'',''calendar'')');
  end if;
end $do$;
create or replace function public.ds_calendar_shared(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $fn$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 400 then raise exception 'INVALID_RANGE'; end if;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into r from (
    select jsonb_build_object('id', c.id, 'day', c.day, 'at_time', c.at_time, 'title', c.title, 'body', c.body, 'done', c.done, 'owner', public._ds_disp(c.user_id)) x
      from public.ds_calendar_items c
     where c.kind = 'event' and c.day between p_from and p_to
       and c.user_id in (select public.ds_shared_with_me('calendar'))
     order by c.day, c.at_time nulls first
     limit 1000
  ) q;
  return r;
end $fn$;
revoke all on function public.ds_calendar_shared(date, date) from public, anon;
grant execute on function public.ds_calendar_shared(date, date) to authenticated;
select '1123 ok' as ok;
