-- 1231 가입할 때 7일 무료 체험 · 플랜 알림을 더 만들지 않습니다(2026-11-20 대표 지적: 새 가입자에게 「DATASMITH 스포츠 이용 권한이 추가됐습니다 · 7일 무료 체험이 시작됐습니다」 알림이 감).
-- · 플랜 · 체험은 2026-11-19 에 끝났고 로그인한 회원은 장부 · 돌봄을 모두 씁니다(sql/1205 has_service_access) — 체험 권한을 줄 필요가 없음.
-- · 가입 때 체험을 주던 trg_free_trial_on_signup 을 「가록 환영 알림 한 통만 남기기」로 바꾸고, 권한이 생길 때 보내던 플랜 알림(os_notify_entitlement)과 옛 환영 알림(os_notify_membership_ins)은 보내지 않습니다.
-- · 저장된 플랜 · 권한 기록은 바꾸거나 지우지 않습니다. 되돌리기: 1231-signup-no-trial-rollback.sql
create or replace function public.trg_free_trial_on_signup()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  begin
    if coalesce(new.raw_user_meta_data->>'app', '') = 'everwalk' then return new; end if;
  exception when others then null; end;
  begin
    insert into public.datasmith_notifications(user_id, svc, title, body, href, important)
    values (new.id, 'os', '가록에 오신 것을 환영합니다.', '홈에서 장부 · 돌봄을 골라 첫 기록을 남겨 보시길 바랍니다.', '/', false);
  exception when others then null; end;
  return new;
end $function$;

create or replace function public.os_notify_entitlement()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  return new;   -- 플랜 · 체험 종료(2026-11-19): 권한 알림을 보내지 않습니다
end $function$;

create or replace function public.os_notify_membership_ins()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  return new;   -- 환영 알림은 가입 때(trg_free_trial_on_signup) 한 번만
end $function$;
