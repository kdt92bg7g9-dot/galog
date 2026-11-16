-- [1184] 되돌리기 — 주간 요약 숫자에서 계획서를 뺍니다(보관해 둔 이전 정의를 다시 실행). 이용자 데이터는 건드리지 않습니다.
do $do$ declare r record; begin for r in select def from public.backup_1184_fn where sig = 'ds_fax_nums(uuid,date,date)' loop execute r.def; end loop; end $do$;
