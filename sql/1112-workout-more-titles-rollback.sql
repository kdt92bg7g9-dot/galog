-- 1112 되돌리기: 타이틀 계산을 예전(10종) 방식으로. 이미 얻은 타이틀 줄과 운동 기록은 지우지 않습니다.
create or replace function public.wk_titles_sync()
returns jsonb language plpgsql security definer set search_path = public as $function$
declare me uuid := auth.uid(); n int; vol numeric; best int; cur int; k text; newk text[] := '{}'; ins int; top_v numeric; my_v numeric; cnt int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select count(*) into n from public.wk_sessions where user_id = me and ended_at is not null;
  select coalesce(sum(t.reps * t.weight_kg), 0) into vol from public.wk_sets t join public.wk_sessions s on s.id = t.session_id where s.user_id = me and s.ended_at is not null;
  select coalesce(max(c), 0) into best from (
    select count(*) c from (select d, d - (row_number() over (order by d))::int g from (
      select distinct (started_at at time zone 'Asia/Seoul')::date d from public.wk_sessions where user_id = me and ended_at is not null) z) y group by g) w;
  for k in select unnest(array[
      case when n >= 10 then 'ses10' end, case when n >= 50 then 'ses50' end, case when n >= 100 then 'ses100' end,
      case when vol >= 10000 then 'vol10t' end, case when vol >= 100000 then 'vol100t' end,
      case when best >= 3 then 'streak3' end, case when best >= 7 then 'streak7' end, case when best >= 30 then 'streak30' end]) loop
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
    'current', (select title_key from public.wk_community where user_id = me), 'stats', jsonb_build_object('sessions', n, 'volume', vol, 'streak', best));
end $function$;
select '1112 rollback ok' as ok;
