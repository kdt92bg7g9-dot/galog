-- 1122 되돌리기: 실행 전에 담아 둔 원래 함수 내용(public._ds_fn_backup, tag '1122')으로 되돌립니다. 이용자 데이터는 건드리지 않습니다.
do $do$
declare r record;
begin
  for r in select def from public._ds_fn_backup where tag = '1122' loop execute r.def; end loop;
end $do$;
select '1122 rollback ok' as ok;
