-- [1233] 가입 환영 알림 글(2026-11-20 대표 「가입을 축하드립니다. 환영 메시지 하나라도」) — 함수 글만 바꿈, 이용자 데이터 변경 없음. 되돌리기: 1233-welcome-notice-rollback.sql
create or replace function public.trg_free_trial_on_signup()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  begin
    if coalesce(new.raw_user_meta_data->>'app', '') = 'everwalk' then return new; end if;
  exception when others then null; end;
  begin
    insert into public.datasmith_notifications(user_id, svc, title, body, href, important)
    values (new.id, 'os', '가록 가입을 축하드립니다.', '가록에 오신 것을 환영합니다. 장부에는 돈과 일정을, 돌봄에는 반려동물 · 육아 기록을 남길 수 있습니다. 홈에서 하나를 골라 첫 기록을 남겨 보시길 바랍니다.', '/', false);
  exception when others then null; end;
  return new;
end $function$;
