-- [1214 되돌리기] 함께 쓰기 권한을 걷어 내고 동기화 함수를 예전 그대로(모든 연결된 보호자가 전부 허용)로. 권한 설정 줄만 사라지고 기록은 그대로입니다.
begin;
create or replace function datasmith_pet.household_partner_states(_seen jsonb default '{}'::jsonb)
 returns jsonb language plpgsql stable security definer set search_path to 'datasmith_pet' as $function$
declare _me uuid := auth.uid(); _res jsonb;
begin
  if _me is null then return '[]'::jsonb; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'owner_id', x.uid,
           'owner_name', coalesce(pr.display_name, '공동 보호자'),
           'updated_at', us.updated_at,
           'payload', case when coalesce(_seen->>(x.uid::text), '') = coalesce(to_jsonb(us.updated_at) #>> '{}', 'none')
                           then null else us.payload end)), '[]'::jsonb)
    into _res
    from datasmith_pet._partners(_me) x
    left join datasmith_pet.profiles pr on pr.id = x.uid
    left join lateral (select u.payload, u.updated_at from datasmith_pet.user_state u
                        where u.user_id = x.uid order by u.updated_at desc limit 1) us on true;
  return _res;
end $function$;
drop function if exists public.ds_share_set(text, uuid, boolean, boolean, boolean, boolean);
drop function if exists public.ds_share_people(text);
drop table if exists public.ds_share_perms;
commit;
notify pgrst, 'reload schema';
select '1214 rollback ok' as ok;
