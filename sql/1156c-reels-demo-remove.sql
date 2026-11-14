-- ============================================================
-- [1156c] 촬영용 데모 계정 지우기  (촬영이 끝난 뒤, 대표 확인 후에만 실행)
--   · ds_ws_demo 에 있고 메일이 「+demo숫자@」 모양인 계정만 지웁니다. 실제 회원 계정은 건드리지 않습니다.
--   · 계정을 지우면 그 계정의 공방·아이템·칭호·기록 진척·크레딧·서비스 기록도 함께 지워집니다(되돌릴 수 없음).
-- ============================================================
do $$
declare n int;
begin
  select count(*) into n from auth.users u join public.ds_ws_demo d on d.user_id = u.id where u.email ~ '\+demo[0-9]+@';
  if n = 0 then raise notice '지울 데모 계정이 없습니다'; return; end if;
  delete from auth.users u using public.ds_ws_demo d where d.user_id = u.id and u.email ~ '\+demo[0-9]+@';
  raise notice '데모 계정 %개를 지웠습니다', n;
end $$;
select count(*) as "남은 데모 공방" from public.ds_ws_profile where demo;
