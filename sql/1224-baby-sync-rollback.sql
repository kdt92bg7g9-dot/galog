-- 1224 되돌리기: 육아 기록 저장 표를 지운다. 저장된 육아 기록도 함께 지워지므로 실행 전 백업 필수(대표 승인 뒤에만).
begin;
drop table if exists public.ds_baby_state;
commit;
