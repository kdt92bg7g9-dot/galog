-- 1188 되돌리기: 권한 이어 주기 함수를 지우고 설정 함수를 1141 모습으로 돌립니다. 이미 준 권한(source = everwalk_beta)은 기한이 되면 스스로 끝납니다(지우지 않음).
drop function if exists public.everwalk_care_join();
create or replace function public.everwalk_admin_setting(p_key text, p_value jsonb) returns text
language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_key not in ('open', 'notice', 'together') then raise exception 'BAD_KEY'; end if;
  if p_key = 'notice' and char_length(coalesce(p_value #>> '{}', '')) > 200 then raise exception 'TOO_LONG'; end if;
  insert into public.everwalk_settings(key, value, updated_at, updated_by) values (p_key, p_value, now(), auth.uid())
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  perform public.datasmith_audit_write('everwalk_setting', p_key, jsonb_build_object('value', p_value));
  return 'ok';
end $f$;
select '1188 rollback ok' as ok;
