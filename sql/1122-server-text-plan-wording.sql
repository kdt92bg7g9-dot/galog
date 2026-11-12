-- 1122 서버가 만드는 글의 말 바꾸기 (2026-11-12 대표 지시)
-- · 「멤버십」→「플랜」, 「~십시오」→「~시길 바랍니다」. 함수 안의 글만 바꿉니다. 계산·조건·표는 그대로입니다.
-- · 건드리지 않는 것: 알림 분류 값 「계정 및 멤버십」(이용자의 알림 설정에 저장된 값), 샘플 데이터 함수, 이용자 데이터, 이미 보낸 알림(새로 만들어지는 알림부터 적용).
-- · 실행 전 원래 함수 내용을 public._ds_fn_backup(tag '1122')에 담아 둡니다. 재실행 안전.
-- · 되돌리기: sql/1122-server-text-plan-wording-rollback.sql
create table if not exists public._ds_fn_backup (tag text not null, fn text not null, def text not null, saved_at timestamptz not null default now(), primary key (tag, fn));
alter table public._ds_fn_backup enable row level security;
revoke all on public._ds_fn_backup from public, anon, authenticated;
do $do$
declare r record; d text; n int := 0;
begin
  for r in
    select n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' fn, pg_get_functiondef(p.oid) def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname in ('public', 'datasmith_asset', 'datasmith_cv', 'datasmith_pet') and p.prokind = 'f'
       and p.proname <> '_ds_sample_src'
       and (p.prosrc like '%멤버십%' or p.prosrc like '%십시오%')
  loop
    d := replace(r.def, '십시오', '시길 바랍니다');
    d := replace(d, '멤버십', '플랜');
    d := replace(d, '계정 및 플랜', '계정 및 멤버십');
    if d is distinct from r.def then
      insert into public._ds_fn_backup(tag, fn, def) values ('1122', r.fn, r.def) on conflict do nothing;
      execute d; n := n + 1;
    end if;
  end loop;
  raise notice '1122: % functions updated', n;
end $do$;
select '1122 ok' as ok;
