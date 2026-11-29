-- 1278 되돌리기: 아이마다 가리기를 끔(가려 둔 목록은 사라지고, 모든 아이가 예전처럼 함께 보임). 이용자 기록은 바꾸지 않음.
begin;
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('datasmith_pet.household_partner_states(jsonb)'::regprocedure);
  n := replace(d, $a$datasmith_pet._hide_payload(us.payload, pv.hide_kinds, pv.hide_pets)$a$, $b$datasmith_pet._hide_payload(us.payload, pv.hide_kinds)$b$);
  execute n;
  d := pg_get_functiondef('datasmith_pet.pet_activity_notify()'::regprocedure);
  n := replace(d, $a$ or apid = any(g.hide_pets)));$a$, $b$));$b$);
  execute n;
end $do$;
create or replace function public.ds_share_kinds_get(p_member uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'datasmith_pet', 'pg_temp' as $fn$
declare _me uuid := auth.uid(); _p boolean;
begin
  if _me is null then raise exception 'not_authenticated'; end if;
  _p := p_member is not null and p_member <> _me and exists (select 1 from datasmith_pet._partners(_me) x where x.uid = p_member);
  return jsonb_build_object('partner', _p, 'hide', coalesce((select to_jsonb(hide_kinds) from public.ds_share_perms where owner_id = _me and member_id = p_member and svc = 'pet'), '[]'::jsonb),
    'view', coalesce((select can_view from public.ds_share_perms where owner_id = _me and member_id = p_member and svc = 'pet'), true));
end $fn$;
drop function if exists public.ds_share_pets_set(uuid, text[]);
drop function if exists datasmith_pet._hide_payload(jsonb, text[], text[]);
alter table public.ds_share_perms drop column if exists hide_pets;
commit;
notify pgrst, 'reload schema';
