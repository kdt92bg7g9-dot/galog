-- 1094 되돌리기: 집계 함수 2개를 지우고 이탈 집계 함수를 1069 원문으로 되돌려요. 최소·최대 칸은 값이 쌓인 기록이라 남겨 둬요(비워도 동작에 영향 없음).
begin;
drop function if exists public.admin_dwell_summary(int, text, text, text, int);
drop function if exists public.admin_journey_summary(int);
commit;
select '1094 집계 함수 제거. ds_exit_hit 은 1069 를 다시 실행해 원문으로 되돌리세요(최소·최대 칸은 보존).' as result;
