-- 1083 되돌리기: 보관해 둔 원래 함수 정의로 복원 (수집·집계 함수 8개)
begin;
do $a$
declare r record;
begin
  if to_regclass('public._ds_fn_1083') is null then raise exception '보관 표가 없어 복원할 수 없습니다.'; end if;
  for r in select fn, def from public._ds_fn_1083 loop execute r.def; end loop;
end $a$;
drop function if exists public.ds_is_super_uid(uuid);
drop table if exists public._ds_fn_1083;
commit;
