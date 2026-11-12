-- 1121 가입 환영 알림의 옛 문장 고치기 (2026-11-12)
-- · 「홈 화면에서 세 개의 서비스를 확인해 보십시오.」 → 「홈 화면에서 쓸 수 있는 서비스를 확인해 보십시오.」 (서비스가 여섯 개로 늘어 숫자를 뺌)
-- · os_notify_membership_ins 함수의 글만 바꿉니다. 이용자 데이터와 이미 보낸 알림은 그대로. 실행 전 원래 함수는 public._ds_fn_backup(tag '1121')에 보관. 재실행 안전.
-- · 되돌리기: do $$ declare r record; begin for r in select def from public._ds_fn_backup where tag = '1121' loop execute r.def; end loop; end $$;
do $do$
declare d text; o text;
begin
  select pg_get_functiondef(p.oid) into o from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'os_notify_membership_ins';
  if o is null then raise exception 'function missing'; end if;
  d := replace(o, '홈 화면에서 세 개의 서비스를 확인해 보십시오.', '홈 화면에서 쓸 수 있는 서비스를 확인해 보십시오.');
  if d is distinct from o then
    insert into public._ds_fn_backup(tag, fn, def) values ('1121', 'public.os_notify_membership_ins()', o) on conflict do nothing;
    execute d;
  end if;
end $do$;
select '1121 ok' as ok;
