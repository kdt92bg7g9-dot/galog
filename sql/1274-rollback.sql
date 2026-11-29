-- 1274 되돌리기 · household_partner_states 를 1214 그대로, 새 함수 4개 삭제. hide_kinds 칸은 값이 남아 있어도 쓰이지 않으므로 마지막에 지움(가린 설정만 사라짐 — 이용자 기록은 그대로)
-- (1274 를 되돌리려면 먼저 1275-rollback · 1276-rollback 을 실행 — 두 파일이 hide_kinds 칸을 씀)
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
           'grant', jsonb_build_object('add', coalesce(pg.can_add, true), 'edit', coalesce(pg.can_edit, true), 'del', coalesce(pg.can_del, true)),
           'payload', case when coalesce(_seen->>(x.uid::text), '') = coalesce(to_jsonb(us.updated_at) #>> '{}', 'none')
                           then null else us.payload end)), '[]'::jsonb)
    into _res
    from datasmith_pet._partners(_me) x
    left join datasmith_pet.profiles pr on pr.id = x.uid
    left join public.ds_share_perms pv on pv.owner_id = x.uid and pv.member_id = _me and pv.svc = 'pet'
    left join public.ds_share_perms pg on pg.owner_id = _me and pg.member_id = x.uid and pg.svc = 'pet'
    left join lateral (select u.payload, u.updated_at from datasmith_pet.user_state u
                        where u.user_id = x.uid order by u.updated_at desc limit 1) us on true
   where coalesce(pv.can_view, true);
  return _res;
end $function$;
drop function if exists public.ds_share_kinds_set(uuid, text[]);
drop function if exists public.ds_share_kinds_get(uuid);
drop function if exists public._ds_share_kinds_ok(text[]);
drop function if exists datasmith_pet._hide_payload(jsonb, text[]);
alter table public.ds_share_perms drop column if exists hide_kinds;
commit;
notify pgrst, 'reload schema';
