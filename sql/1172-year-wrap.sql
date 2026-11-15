-- ============================================================
-- [1172] 올해의 기록 — 한 해 결산 한 장 (v3.43.0, 2026-11-16 대표 지시)
--   · ds_year_wrap(p_year): 로그인한 본인의 그해(1월 1일 ~ 오늘 또는 12월 31일) 숫자를 돌려줍니다. 남의 기록은 볼 수 없습니다.
--   · 숫자는 팩스 보고서와 같은 계산(ds_fax_nums) + 기록한 날·가장 많이 기록한 달·가장 긴 연속 기록·가장 자주 쓴 서비스.
--   · 읽기만 합니다. 이용자 데이터를 바꾸거나 저장하지 않습니다. 재실행 안전. 되돌리기: drop function public.ds_year_wrap(int);
-- ============================================================
create or replace function public.ds_year_wrap(p_year int default null) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  y int := coalesce(p_year, extract(year from (now() at time zone 'Asia/Seoul'))::int);
  s date; e date; today date := (now() at time zone 'Asia/Seoul')::date;
  nums jsonb; best_m int; best_m_n int; streak int := 0; run int := 0; prev date; d date; top_svc text; days int; first_day date;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if y < 2020 or y > extract(year from today)::int then return jsonb_build_object('ok', false, 'why', 'year'); end if;
  s := make_date(y, 1, 1); e := least(make_date(y, 12, 31), today);
  nums := public.ds_fax_nums(me, s, e);
  select count(distinct day), min(day) into days, first_day from public.ds_engage_days where user_id = me and day between s and e;
  select extract(month from day)::int, count(distinct day) into best_m, best_m_n from public.ds_engage_days where user_id = me and day between s and e group by 1 order by 2 desc, 1 limit 1;
  for d in select distinct day from public.ds_engage_days where user_id = me and day between s and e order by 1 loop
    if prev is not null and d = prev + 1 then run := run + 1; else run := 1; end if;
    if run > streak then streak := run; end if; prev := d;
  end loop;
  select service into top_svc from public.ds_engage_days where user_id = me and day between s and e group by service order by count(*) desc, service limit 1;
  return jsonb_build_object('ok', true, 'year', y, 's', s, 'e', e, 'full', e = make_date(y, 12, 31),
    'days', coalesce(days, 0), 'first_day', first_day, 'best_month', best_m, 'best_month_days', coalesce(best_m_n, 0), 'streak', streak, 'top_svc', top_svc, 'nums', nums);
end $$;
revoke all on function public.ds_year_wrap(int) from public, anon;
grant execute on function public.ds_year_wrap(int) to authenticated;
