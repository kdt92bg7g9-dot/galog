-- 1188 Everwalk 돌봄 기록(everwalk.app/care) 이용 권한 — 오픈 베타 동안 (2026-11-16 대표 결정)
-- · everwalk.app 에서 가입한 계정(Everwalk 약관 동의 기록이 있는 계정)이 돌봄 기록에 들어올 때, Pet 이용 권한을 30일씩 이어 줍니다.
--   평생 무료가 아닙니다: 스위치(everwalk_settings.care_open)를 끄면 더 이어 주지 않고, 이미 준 권한은 30일 안에 끝납니다(유료 전환·종료에 대비).
-- · 이미 있는 권한을 줄이거나 지우지 않습니다. 기한 없는 권한·더 긴 권한은 그대로 둡니다. 이용자 기록은 건드리지 않습니다.
-- · 스위치는 처음에 꺼져 있습니다(care_open 없음 = 꺼짐). 관리 화면(everwalk.app 관리)에서 켭니다.
-- · 재실행 안전. 되돌리기: sql/1188-everwalk-care-access-rollback.sql
create or replace function public.everwalk_care_join() returns jsonb
language plpgsql volatile security definer set search_path = public, auth, pg_temp as $f$
declare uid uuid := auth.uid(); v_open boolean; v_until timestamptz := now() + interval '30 days'; cur record;
begin
  if uid is null then return jsonb_build_object('ok', false, 'reason', 'login'); end if;
  select (value #>> '{}')::boolean into v_open from public.everwalk_settings where key = 'care_open';
  if not coalesce(v_open, false) then return jsonb_build_object('ok', false, 'reason', 'closed'); end if;
  if not exists (select 1 from auth.users u where u.id = uid and u.raw_user_meta_data ? 'consent_everwalk') then
    return jsonb_build_object('ok', false, 'reason', 'consent'); end if;
  select * into cur from public.datasmith_entitlements where user_id = uid and service_key = 'pet';
  if not found then
    insert into public.datasmith_entitlements(user_id, service_key, source, expires_at, note)
      values (uid, 'pet', 'everwalk_beta', v_until, 'Everwalk 돌봄 기록 오픈 베타');
  elsif cur.expires_at is not null and cur.expires_at < v_until then
    update public.datasmith_entitlements set expires_at = v_until,
      source = case when cur.expires_at < now() then 'everwalk_beta' else source end
      where user_id = uid and service_key = 'pet';
  end if;
  return jsonb_build_object('ok', true, 'until', (select expires_at from public.datasmith_entitlements where user_id = uid and service_key = 'pet'));
end $f$;
revoke all on function public.everwalk_care_join() from public, anon;
grant execute on function public.everwalk_care_join() to authenticated;

-- 관리 화면 설정에 care_open(돌봄 기록 열기) 더하기 — 나머지는 1141 과 같습니다.
create or replace function public.everwalk_admin_setting(p_key text, p_value jsonb) returns text
language plpgsql security definer set search_path = public, pg_temp as $f$
begin
  if not public.datasmith_is_super_admin() then raise exception 'FORBIDDEN'; end if;
  if p_key not in ('open', 'notice', 'together', 'care_open') then raise exception 'BAD_KEY'; end if;
  if p_key = 'notice' and char_length(coalesce(p_value #>> '{}', '')) > 200 then raise exception 'TOO_LONG'; end if;
  insert into public.everwalk_settings(key, value, updated_at, updated_by) values (p_key, p_value, now(), auth.uid())
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = auth.uid();
  perform public.datasmith_audit_write('everwalk_setting', p_key, jsonb_build_object('value', p_value));
  return 'ok';
end $f$;
select '1188 ok' as ok;
