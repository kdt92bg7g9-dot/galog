-- 1058 Workout: 다른 이용자들이 자주 하는 종목 추천 (통계만, 누가 했는지는 알 수 없음)
-- · 최근 90일 기록 기준, 서로 다른 이용자 3명 이상이 한 종목만 나와요
-- · 부위별 상위 8개, 이용자 수만 돌려주고 계정·기록 내용은 돌려주지 않아요
-- 되돌리기: sql/1058-workout-popular-rollback.sql
begin;
create or replace function public.wk_popular_exercises()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'NEED_LOGIN'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('part', part, 'key', exercise_key, 'users', users) order by part, users desc)
    from (
      select part, exercise_key, users, row_number() over (partition by part order by users desc, exercise_key) rn
      from (
        select part, exercise_key, count(distinct user_id) users
        from public.wk_sets
        where done_at > now() - interval '90 days'
        group by part, exercise_key
        having count(distinct user_id) >= 3
      ) a
    ) b where rn <= 8), '[]'::jsonb);
end $$;
revoke all on function public.wk_popular_exercises() from public, anon;
grant execute on function public.wk_popular_exercises() to authenticated;
commit;
