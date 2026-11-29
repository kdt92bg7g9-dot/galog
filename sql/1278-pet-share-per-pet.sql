-- 1278 · 반려동물 기록을 「아이마다」 가리기 (2026-11-29 대표 「다 마무리해놔」 — 1274 종류별 가리기의 다음 차례)
-- 바뀌는 것(이용자 기록은 바꾸지 않음):
--   ① ds_share_perms 에 hide_pets(text[]) 칸 1개 — 「이 사람에게 내주지 않을 반려동물(내 기록 속 번호)」(기본 빈 값 = 지금과 같음)
--   ② datasmith_pet._hide_payload(기록, 종류, 아이) · ds_share_pets_set 새로, ds_share_kinds_get 은 hide_pets 도 함께 돌려줌
--   ③ household_partner_states: 가린 아이의 프로필 · 기록 묶음을 빼고 내려 줌(서버가 내주지 않음)
--   ④ pet_activity_notify: 가린 아이의 기록 알림을 그 사람에게 보내지 않음
-- 이미 상대 기기에 받아 둔 기록은 지우지 않음. 되돌리기: 1278-rollback.sql
begin;

alter table public.ds_share_perms add column if not exists hide_pets text[] not null default '{}';

create or replace function datasmith_pet._hide_payload(p jsonb, k text[], hp text[]) returns jsonb language plpgsql immutable set search_path to 'datasmith_pet' as $fn$
declare r jsonb := datasmith_pet._hide_payload(p, k); arr jsonb;
begin
  if r is null or hp is null or cardinality(hp) = 0 then return r; end if;
  if jsonb_typeof(r->'pets') = 'array' then
    select coalesce(jsonb_agg(e.v order by e.n), '[]'::jsonb) into arr from jsonb_array_elements(r->'pets') with ordinality e(v, n) where not (coalesce(e.v->>'id', '') = any(hp));
    r := jsonb_set(r, '{pets}', arr);
  end if;
  if jsonb_typeof(r->'store') = 'object' then r := jsonb_set(r, '{store}', (r->'store') - hp); end if;
  if jsonb_typeof(r->'petOff') = 'object' then r := jsonb_set(r, '{petOff}', (r->'petOff') - hp); end if;
  if (r->>'activePetId') = any(hp) then   -- 지금 보고 있는 아이가 가린 아이면 맨 위에 펼쳐 둔 그 아이의 기록도 함께 뺌
    r := r - array['activePetId','pet','logs','walks','acts','poops','pees','utests','vax','weights','posts','members','checks','care','scans','visits','waters','behaviors','meds','medLogs','grooms','signs','checkups','trains','walkActive','activeSession','actActive','route'];
  end if;
  return r;
end $fn$;
revoke all on function datasmith_pet._hide_payload(jsonb, text[], text[]) from public, anon, authenticated;

create or replace function public.ds_share_kinds_get(p_member uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'datasmith_pet', 'pg_temp' as $fn$
declare _me uuid := auth.uid(); _p boolean;
begin
  if _me is null then raise exception 'not_authenticated'; end if;
  _p := p_member is not null and p_member <> _me and exists (select 1 from datasmith_pet._partners(_me) x where x.uid = p_member);
  return jsonb_build_object('partner', _p, 'hide', coalesce((select to_jsonb(hide_kinds) from public.ds_share_perms where owner_id = _me and member_id = p_member and svc = 'pet'), '[]'::jsonb),
    'hide_pets', coalesce((select to_jsonb(hide_pets) from public.ds_share_perms where owner_id = _me and member_id = p_member and svc = 'pet'), '[]'::jsonb),
    'view', coalesce((select can_view from public.ds_share_perms where owner_id = _me and member_id = p_member and svc = 'pet'), true));
end $fn$;

create or replace function public.ds_share_pets_set(p_member uuid, p_pets text[]) returns jsonb
language plpgsql security definer set search_path to 'public', 'datasmith_pet', 'pg_temp' as $fn$
declare _me uuid := auth.uid(); _k text[];
begin
  if _me is null then raise exception 'not_authenticated'; end if;
  if p_member is null or p_member = _me or not exists (select 1 from datasmith_pet._partners(_me) x where x.uid = p_member) then raise exception 'not_a_partner'; end if;
  select coalesce(array_agg(distinct v order by v), '{}') into _k from (select v from unnest(coalesce(p_pets, '{}')) v where v is not null and length(v) between 1 and 64 limit 30) z;
  insert into public.ds_share_perms (owner_id, member_id, svc, can_view, can_add, can_edit, can_del, hide_pets, updated_at)
  values (_me, p_member, 'pet', true, true, true, true, _k, now())
  on conflict (owner_id, member_id, svc) do update set hide_pets = excluded.hide_pets, updated_at = now();
  return jsonb_build_object('hide_pets', to_jsonb(_k));
end $fn$;
revoke all on function public.ds_share_pets_set(uuid, text[]) from public, anon;
grant execute on function public.ds_share_pets_set(uuid, text[]) to authenticated;

do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('datasmith_pet.household_partner_states(jsonb)'::regprocedure);
  n := replace(d, $a$datasmith_pet._hide_payload(us.payload, pv.hide_kinds)$a$, $b$datasmith_pet._hide_payload(us.payload, pv.hide_kinds, pv.hide_pets)$b$);
  if n = d then raise exception '1278: household_partner_states 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;
  d := pg_get_functiondef('datasmith_pet.pet_activity_notify()'::regprocedure);
  n := replace(d, $a$(g.can_view = false or k = any(g.hide_kinds)));$a$, $b$(g.can_view = false or k = any(g.hide_kinds) or apid = any(g.hide_pets)));$b$);
  if n = d then raise exception '1278: pet_activity_notify 에서 고칠 자리를 찾지 못했습니다'; end if;
  execute n;
end $do$;

commit;
notify pgrst, 'reload schema';
