-- 1198 되돌리기: Everwalk 계정 알림을 다시 영어로, 구글 가입 체험 보류 함수와 Tailstar 계정 저장 표를 없앱니다.
-- 주의: everwalk_tailstar 표를 지우면 계정에 저장된 Tailstar 진행이 사라집니다(기기에 저장된 진행은 그대로). 표를 남기려면 아래 drop table 줄을 빼고 실행하시길 바랍니다.
begin;
create or replace function public.ds_user_lang(p_uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select case when (select prefs->>'lang' from public.datasmith_user_prefs where user_id = p_uid) = 'en' or public.ds_is_everwalk(p_uid) then 'en' else 'kr' end;
$$;
do $do$
declare def text; f text;
begin
  foreach f in array array['public.ds_pet_med_due_notifications(timestamptz)', 'public.ds_pet_groom_due_notifications(timestamptz)'] loop
    def := pg_get_functiondef(f::regprocedure);
    def := replace(def, $x$case when false then to_char(slot, 'FMHH12:MI AM')$x$, $x$case when v_ew then to_char(slot, 'FMHH12:MI AM')$x$);
    def := replace(def, $x$case when false then coalesce(nullif(left(petn, 30), '') || ' · ', '')$x$, $x$case when v_ew then coalesce(nullif(left(petn, 30), '') || ' · ', '')$x$);
    def := replace(def, $x$case when false then coalesce(nullif(left(p->>'name', 30), ''), 'Your pet')$x$, $x$case when v_ew then coalesce(nullif(left(p->>'name', 30), ''), 'Your pet')$x$);
    def := replace(def, $x$case when false then 'It has been '$x$, $x$case when v_ew then 'It has been '$x$);
    execute def;
  end loop;
end $do$;
drop function if exists public.everwalk_trial_hold();
drop table if exists public.everwalk_tailstar;
commit;
notify pgrst, 'reload schema';
select '1198 rollback ok' as ok;
