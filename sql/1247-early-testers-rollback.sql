-- 1247 되돌리기: 날짜 조건을 예전대로(12월 20일 전에는 아무도 못 씀). 시험 계정이 그사이 저장한 육아 기록은 지우지 않음(이용자 기록).
do $$ declare f text; d text; begin
  foreach f in array array['public._ds_baby_photo_ok()', 'public.ds_share_auto_get()', 'public.ds_share_auto_set(text,boolean)',
                           'public.ds_share_auto_person_set(text,uuid,boolean)', 'public.ds_link_set_share(uuid,text,boolean,jsonb)'] loop
    d := pg_get_functiondef(f::regprocedure);
    d := replace(d, '(now() >= ''2026-12-20 00:00:00+09'' or public.ds_early_tester())', 'now() >= ''2026-12-20 00:00:00+09''');
    d := replace(d, '(now() < ''2026-12-20 00:00:00+09'' and not public.ds_early_tester())', 'now() < ''2026-12-20 00:00:00+09''');
    execute d;
  end loop;
end $$;
drop policy if exists baby_own_insert on public.ds_baby_state;
create policy baby_own_insert on public.ds_baby_state for insert
  with check (user_id = auth.uid() and now() >= '2026-12-20 00:00:00+09');
drop function if exists public.ds_early_tester();
drop table if exists public.ds_early_testers;
