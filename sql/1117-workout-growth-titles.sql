-- 1117 Workout 「성장」 타이틀: 기록이 좋아지거나 운동이 잦아지면 받는 타이틀 10개를 더합니다 (2026-11-12 대표 지시)
-- · 상승세(헬스 볼륨이 연속으로 늘어남) · 기록 경신(종목 최고 무게를 새로 씀) · 한 걸음 더(내가 만든 기록 방식의 값이 지난번보다 커짐 — 클라이밍·러닝 등 모든 종목)
--   · 한 달 열두 번/스무 번(최근 4주 운동 횟수) · 발동 걸린 사람(최근 4주가 그 앞 4주보다 많음)
-- · wk_titles_sync 함수만 바꿉니다. 이미 얻은 타이틀(wk_titles)과 운동 기록은 그대로입니다. 재실행 안전.
-- · 되돌리기: sql/1117-workout-growth-titles-rollback.sql (1112의 함수로. 새로 얻은 타이틀 줄은 남지만 화면에 이름이 없어 보이지 않습니다)
create or replace function public.wk_titles_sync()
returns jsonb language plpgsql security definer set search_path = public as $function$
declare me uuid := auth.uid(); n int; vol numeric; best int; k text; newk text[] := '{}'; ins int; top_v numeric; my_v numeric; cnt int;
  hrs numeric; early int; night int; wkend int; longest int; bigv numeric; heavy numeric; nparts int; nsports int; comeback boolean; wk_run int; nsets int; nreps bigint; first_d date; last_d date; pub int; days_since int;
  up_run int; prs int; more_n int; m28 int; m_prev int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select count(*), coalesce(sum(duration_sec), 0) / 3600.0,
         count(*) filter (where extract(hour from started_at at time zone 'Asia/Seoul') between 4 and 6),
         count(*) filter (where extract(hour from started_at at time zone 'Asia/Seoul') >= 22 or extract(hour from started_at at time zone 'Asia/Seoul') < 3),
         count(*) filter (where extract(dow from started_at at time zone 'Asia/Seoul') in (0, 6)),
         coalesce(max(duration_sec) filter (where duration_sec <= 14400), 0), count(distinct sport),
         min((started_at at time zone 'Asia/Seoul')::date), max((started_at at time zone 'Asia/Seoul')::date),
         count(*) filter (where is_public)
    into n, hrs, early, night, wkend, longest, nsports, first_d, last_d, pub
    from public.wk_sessions where user_id = me and ended_at is not null;
  select coalesce(sum(t.reps * t.weight_kg), 0), count(*), coalesce(sum(t.reps), 0), coalesce(max(t.weight_kg) filter (where t.reps >= 1), 0), count(distinct t.part)
    into vol, nsets, nreps, heavy, nparts
    from public.wk_sets t join public.wk_sessions s on s.id = t.session_id where s.user_id = me and s.ended_at is not null;
  select coalesce(max(v), 0) into bigv from (
    select sum(t.reps * t.weight_kg) v from public.wk_sets t join public.wk_sessions s on s.id = t.session_id
     where s.user_id = me and s.ended_at is not null group by t.session_id) q;
  select coalesce(max(c), 0) into best from (
    select count(*) c from (select d, d - (row_number() over (order by d))::int g from (
      select distinct (started_at at time zone 'Asia/Seoul')::date d from public.wk_sessions where user_id = me and ended_at is not null) z) y group by g) w;
  -- (긴 운동 타이틀은 4시간 이하 기록만 봅니다 — 끝내기를 잊고 켜 둔 기록으로 얻지 않도록)
  -- 14일 넘게 쉬었다가 다시 온 적이 있는지
  select exists (select 1 from (
    select started_at - lag(started_at) over (order by started_at) gap from public.wk_sessions where user_id = me and ended_at is not null) q where gap >= interval '14 days') into comeback;
  -- 주 3회 이상 운동한 주가 몇 주 연속 이어졌는지(가장 긴 것)
  select coalesce(max(c), 0) into wk_run from (
    select count(*) c from (select w, (w - date '2000-01-03') / 7 - (row_number() over (order by w))::int g from (
      select date_trunc('week', started_at at time zone 'Asia/Seoul')::date w from public.wk_sessions
       where user_id = me and ended_at is not null group by 1 having count(*) >= 3) z) y group by g) x;
  days_since := case when first_d is null then 0 else (now() at time zone 'Asia/Seoul')::date - first_d end;

  -- [1117 성장] 헬스 볼륨이 바로 앞 운동보다 늘어난 것이 가장 길게 몇 번 이어졌는지
  select coalesce(max(c), 0) into up_run from (
    select count(*) c from (select rn - row_number() over (order by rn) g from (
      select row_number() over (order by st) rn, v > lag(v) over (order by st) up from (
        select s.started_at st, sum(t.reps * t.weight_kg) v from public.wk_sets t join public.wk_sessions s on s.id = t.session_id
         where s.user_id = me and s.ended_at is not null group by s.id, s.started_at having sum(t.reps * t.weight_kg) > 0) a) b where up) c group by g) d;
  -- 종목별 최고 무게를 새로 쓴 횟수(그 종목의 첫 기록은 세지 않음)
  select count(*) into prs from (
    select mx, max(mx) over (partition by ek order by st rows between unbounded preceding and 1 preceding) prev from (
      select t.exercise_key ek, s.started_at st, max(t.weight_kg) mx from public.wk_sets t join public.wk_sessions s on s.id = t.session_id
       where s.user_id = me and s.ended_at is not null and t.reps >= 1 and t.weight_kg > 0 group by t.exercise_key, s.id, s.started_at) a) b
   where prev is not null and mx > prev;
  -- 내가 만든 기록 방식(헬스 밖 종목 포함)에서 같은 항목의 값이 바로 앞 운동보다 커진 운동 수
  select count(distinct session_id) into more_n from (
    select session_id, value, lag(value) over (partition by sport, mkey order by started_at) pv
      from public.wk_session_metrics where user_id = me and mkey <> '구간 평균 시간') a where pv is not null and value > pv;
  -- 최근 4주 운동 횟수와 그 앞 4주 운동 횟수
  select count(*) filter (where started_at >= now() - interval '28 days'),
         count(*) filter (where started_at < now() - interval '28 days' and started_at >= now() - interval '56 days')
    into m28, m_prev from public.wk_sessions where user_id = me and ended_at is not null;

  for k in select unnest(array[
      case when n >= 1 then 'ses1' end, case when n >= 10 then 'ses10' end, case when n >= 30 then 'ses30' end, case when n >= 50 then 'ses50' end,
      case when n >= 100 then 'ses100' end, case when n >= 200 then 'ses200' end, case when n >= 365 then 'ses365' end, case when n >= 500 then 'ses500' end,
      case when vol >= 1000 then 'vol1t' end, case when vol >= 10000 then 'vol10t' end, case when vol >= 50000 then 'vol50t' end,
      case when vol >= 100000 then 'vol100t' end, case when vol >= 500000 then 'vol500t' end, case when vol >= 1000000 then 'vol1000t' end,
      case when best >= 3 then 'streak3' end, case when best >= 7 then 'streak7' end, case when best >= 14 then 'streak14' end,
      case when best >= 30 then 'streak30' end, case when best >= 60 then 'streak60' end, case when best >= 100 then 'streak100' end,
      case when hrs >= 10 then 'hrs10' end, case when hrs >= 50 then 'hrs50' end, case when hrs >= 100 then 'hrs100' end, case when hrs >= 500 then 'hrs500' end,
      case when early >= 5 then 'early5' end, case when early >= 30 then 'early30' end,
      case when night >= 5 then 'night5' end, case when night >= 30 then 'night30' end,
      case when wkend >= 10 then 'wkend10' end, case when wkend >= 50 then 'wkend50' end,
      case when longest >= 5400 then 'long90' end, case when longest >= 7200 then 'long120' end,
      case when bigv >= 5000 then 'day5t' end, case when bigv >= 10000 then 'day10t' end,
      case when heavy >= 100 then 'heavy100' end, case when heavy >= 150 then 'heavy150' end, case when heavy >= 200 then 'heavy200' end,
      case when nparts >= 5 then 'parts5' end, case when nparts >= 7 then 'parts7' end,
      case when nsports >= 3 then 'sports3' end, case when nsports >= 5 then 'sports5' end,
      case when comeback then 'comeback' end,
      case when wk_run >= 4 then 'week4' end, case when wk_run >= 12 then 'week12' end,
      case when nsets >= 1000 then 'sets1000' end, case when nsets >= 5000 then 'sets5000' end,
      case when nreps >= 10000 then 'reps10k' end, case when nreps >= 100000 then 'reps100k' end,
      case when days_since >= 180 and last_d >= (now() at time zone 'Asia/Seoul')::date - 30 then 'half_year' end,
      case when days_since >= 365 and last_d >= (now() at time zone 'Asia/Seoul')::date - 30 then 'one_year' end,
      case when pub >= 10 then 'pub10' end, case when pub >= 50 then 'pub50' end,
      case when up_run >= 3 then 'up3' end, case when up_run >= 5 then 'up5' end,
      case when prs >= 5 then 'pr5' end, case when prs >= 20 then 'pr20' end, case when prs >= 50 then 'pr50' end,
      case when more_n >= 5 then 'more5' end, case when more_n >= 20 then 'more20' end,
      case when m28 >= 12 then 'mon12' end, case when m28 >= 20 then 'mon20' end,
      case when m28 >= 8 and m_prev >= 1 and m28 > m_prev then 'freq_up' end]) loop
    if k is not null then insert into public.wk_titles(user_id, key) values (me, k) on conflict do nothing; get diagnostics ins = row_count; if ins > 0 then newk := array_append(newk, k); end if; end if;
  end loop;
  -- 오늘 1등(참여자 2명 이상, 본인 10분 이상 / 볼륨은 1,000kg 이상)
  if public.wk_me_enabled() then
    select count(*), max(value) into cnt, top_v from public.wk_rank_rows('time');
    select value into my_v from public.wk_rank_rows('time') where user_id = me;
    if cnt >= 2 and my_v is not null and my_v >= 600 and my_v >= top_v then
      insert into public.wk_titles(user_id, key) values (me, 'first_rank') on conflict do nothing; get diagnostics ins = row_count; if ins > 0 then newk := array_append(newk, 'first_rank'::text); end if;
    end if;
    select count(*), max(value) into cnt, top_v from public.wk_rank_rows('volume');
    select value into my_v from public.wk_rank_rows('volume') where user_id = me;
    if cnt >= 2 and my_v is not null and my_v >= 1000 and my_v >= top_v then
      insert into public.wk_titles(user_id, key) values (me, 'vol_rank') on conflict do nothing; get diagnostics ins = row_count; if ins > 0 then newk := array_append(newk, 'vol_rank'::text); end if;
    end if;
  end if;
  return jsonb_build_object('new', to_jsonb(newk), 'owned', (select coalesce(jsonb_agg(key order by earned_at), '[]'::jsonb) from public.wk_titles where user_id = me),
    'current', (select title_key from public.wk_community where user_id = me),
    'stats', jsonb_build_object('sessions', n, 'volume', vol, 'streak', best, 'hours', round(hrs, 1), 'early', early, 'night', night, 'weekend', wkend,
      'longest_min', longest / 60, 'day_volume', bigv, 'heaviest', heavy, 'parts', nparts, 'sports', nsports, 'week_run', wk_run, 'sets', nsets, 'reps', nreps, 'days', days_since, 'public', pub,
      'up_run', up_run, 'prs', prs, 'more', more_n, 'month', m28, 'growth', true));
end $function$;
select '1117 ok' as ok;
