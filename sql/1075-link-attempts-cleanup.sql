-- ============================================================
-- 1075-link-attempts-cleanup.sql  (v3.4.7)
-- 계정 삭제(탈퇴) 때 계정 연결 시도 기록(ds_link_attempts: 회원번호+시각)도 함께 지웁니다.
-- · 기존 데이터는 건드리지 않습니다(이미 탈퇴한 사람의 남은 기록 포함 — 이후 탈퇴부터 적용).
-- · 여러 번 실행해도 안전. 표가 없으면 아무것도 하지 않습니다.
-- · 되돌리기: drop trigger ds_link_attempts_cleanup on auth.users; drop function public.ds_link_attempts_cleanup();
-- ============================================================
do $m$
begin
  if to_regclass('public.ds_link_attempts') is null then
    raise notice 'ds_link_attempts 표가 없어 건너뜁니다.'; return;
  end if;
  execute $f$
    create or replace function public.ds_link_attempts_cleanup() returns trigger
    language plpgsql security definer set search_path = public, pg_temp as $b$
    begin
      delete from public.ds_link_attempts where user_id = old.id;
      return old;
    end $b$ $f$;
  revoke all on function public.ds_link_attempts_cleanup() from public, anon, authenticated;
  drop trigger if exists ds_link_attempts_cleanup on auth.users;
  create trigger ds_link_attempts_cleanup after delete on auth.users
    for each row execute function public.ds_link_attempts_cleanup();
  raise notice '완료: 탈퇴 시 계정 연결 시도 기록도 함께 삭제됩니다.';
end
$m$;
