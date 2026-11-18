-- 1200 되돌리기: 순위표 올리기를 1199 때의 모습으로 돌리고, 1200 이 만든 함수 · 표를 지움.
-- 지워지는 것: 「오늘 받았는지」 확인 기록(everwalk_ts_daily)과 오래 달리기 확인 기록(everwalk_ts_guard) — 게임 진행 · 순위표 기록은 그대로.
begin;
create or replace function public.everwalk_rank_submit(p_score integer, p_name text, p_kind text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); nm text;
begin
  if uid is null then return jsonb_build_object('ok', false); end if;
  if p_score is null or p_score < 1 or p_score > 200000 then return jsonb_build_object('ok', false); end if;
  nm := left(btrim(regexp_replace(coalesce(public.datasmith_scrub(p_name, 10), ''), '[<>&"'']', '', 'g')), 10);
  insert into public.everwalk_rank (user_id, name, kind, score) values (uid, nm, left(coalesce(p_kind, ''), 20), p_score)
  on conflict (user_id) do update set name = excluded.name, kind = excluded.kind, score = greatest(public.everwalk_rank.score, excluded.score),
    updated_at = case when excluded.score > public.everwalk_rank.score then now() else public.everwalk_rank.updated_at end;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.everwalk_rank_submit(integer, text, text) from public, anon;
grant execute on function public.everwalk_rank_submit(integer, text, text) to authenticated;
drop function if exists public.everwalk_ts_claim(text, integer);
drop function if exists public.everwalk_run_start();
drop function if exists public.everwalk_run_end(integer);
drop function if exists public.everwalk_now();
drop table if exists public.everwalk_ts_daily;
drop table if exists public.everwalk_ts_guard;
commit;
notify pgrst, 'reload schema';
select '1200 rollback ok' as ok;
