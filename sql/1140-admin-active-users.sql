-- 1140 · 서비스별 활성 이용자 수 (2026-11-13 대표 지시) — ADMIN CONSOLE 「성장 분석」
-- 무엇: 1·3·7·14·21·30·60·90·120·150·180·210·240·270·300·330·365일 기간마다, 서비스별(전체 포함) 활동한 사람 수를 셉니다.
--   · 활동한 날 = 기록을 저장한 날(ds_engage_days) 또는 화면을 30초 넘게 실제로 본 날(ds_dwell_days).
--   · 「활동」 = 그 기간에 한 번이라도 활동. 「꾸준히 활동(활성)」 = 1일은 그날 활동, 3·7일은 2일 이상 활동,
--     14일 이상은 기간을 7일씩 나눴을 때 절반 이상의 주에 활동(그리고 2일 이상).
--   · 최고관리자는 세지 않습니다. 사람 수만 돌려주고 누구인지는 돌려주지 않습니다.
-- 이용자 데이터: 읽기만 합니다(바꾸거나 지우지 않음). 함수 하나만 더합니다. 되돌리기: sql/1140-admin-active-users-rollback.sql
create or replace function public.admin_active_users()
returns json language plpgsql stable security definer set search_path to 'public' as $fn$
declare res json; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  with act as (
    select user_id, service, day from public.ds_engage_days
    union select user_id, service, day from public.ds_dwell_days where secs >= 30
  ), a as (
    select user_id, public.ds_svc_norm(service) as service, day from act
     where day <= today and day > today - 365 and not public.ds_is_super_uid(user_id)
  ), w(n) as (select unnest(array[1,3,7,14,21,30,60,90,120,150,180,210,240,270,300,330,365])),
  s(svc) as (select unnest(array['all','asset','pet','cv','workout','envelope','business'])),
  per as (
    select w.n, s.svc, a.user_id, count(distinct a.day) as days, count(distinct ((today - a.day) / 7)) as weeks
      from w cross join s join a on (s.svc = 'all' or a.service = s.svc) and a.day > today - w.n
     group by 1, 2, 3
  )
  select json_build_object(
    'first', (select min(day)::text from act), 'today', today::text,
    'rows', coalesce((select json_agg(json_build_object('n', w.n, 'svc', s.svc,
        'any', (select count(*) from per p where p.n = w.n and p.svc = s.svc),
        'regular', (select count(*) from per p where p.n = w.n and p.svc = s.svc and (case when w.n = 1 then p.days >= 1 when w.n <= 7 then p.days >= 2
                                                                                        else p.days >= 2 and p.weeks >= ceil(ceil(w.n / 7.0) / 2.0) end)))
        order by w.n, s.svc) from w cross join s), '[]'::json)
  ) into res;
  return res;
end $fn$;
revoke all on function public.admin_active_users() from public, anon;
grant execute on function public.admin_active_users() to authenticated;
select '1140 ok' as ok;
