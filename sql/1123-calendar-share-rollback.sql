-- 1123 되돌리기: 캘린더 공유를 끕니다. 일정 자체(ds_calendar_items)는 건드리지 않습니다.
-- 주의: 「캘린더 공유」 켜고 끈 설정 줄(ds_link_shares 의 service_key='calendar')은 지워집니다(설정 값일 뿐, 일정은 그대로).
drop function if exists public.ds_calendar_shared(date, date);
delete from public.ds_link_shares where service_key = 'calendar';
alter table public.ds_link_shares drop constraint if exists ds_link_shares_service_key_check;
alter table public.ds_link_shares add constraint ds_link_shares_service_key_check check (service_key = any (array['asset','pet','cv','business','workout']));
do $do$
declare d text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'ds_link_set_share' limit 1;
  if d is not null then execute replace(d, ',''workout'',''calendar'')', ',''workout'')'); end if;
end $do$;
update public.ds_calendar_prefs set hidden = array_remove(hidden, 'shared') where 'shared' = any(hidden);
alter table public.ds_calendar_prefs drop constraint if exists ds_cal_prefs_chk;
alter table public.ds_calendar_prefs add constraint ds_cal_prefs_chk check (hidden <@ array['asset','pet','cv','workout','envelope','business','mine']::text[]);
select '1123 rollback ok' as ok;
