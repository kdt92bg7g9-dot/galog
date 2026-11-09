-- [1041 롤백] 학교로 저장된 줄을 「친구」로 바꾸고 허용 목록을 원래대로 되돌림
do $$
declare t text; c record;
begin
  foreach t in array array['cnc_entries','cnc_contacts'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('update public.%I set relation = ''friend'' where relation = ''school''', t);
    for c in select conname from pg_constraint
              where conrelid = ('public.' || t)::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%relation%' loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
    execute format('alter table public.%I add constraint %I check (relation in (''family'',''relative'',''friend'',''work'',''acquaint'',''etc''))', t, t || '_relation_check');
  end loop;
end $$;
drop function if exists public.cnc_has_school();
