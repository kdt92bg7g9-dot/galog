-- 1274 · 반려동물 기록을 종류마다 가리기 (2026-11-29 대표 「진짜 하나하나 다 · 산책 기록 같은 것도 못 보게 · 세분화한 권한설정」)
-- 바뀌는 것(이용자 기록은 바꾸지 않음):
--   ① ds_share_perms 에 hide_kinds(text[]) 칸 1개 — 「이 사람에게 내주지 않을 기록 종류」(기본 빈 값 = 지금과 같음)
--   ② 새 함수 3개: datasmith_pet._hide_payload(걸러 내기) · ds_share_kinds_get · ds_share_kinds_set
--   ③ household_partner_states: 상대가 나에게 가린 종류를 빼고 내려 줌(서버가 내주지 않음 — 화면에서만 숨기지 않음)
-- 이미 상대 기기에 받아 둔 기록은 지우지 않음(1214 와 같은 원칙). 되돌리기: 1274-rollback.sql
begin;

alter table public.ds_share_perms add column if not exists hide_kinds text[] not null default '{}';

create or replace function datasmith_pet._hide_payload(p jsonb, k text[]) returns jsonb language plpgsql immutable set search_path to 'datasmith_pet' as $fn$
declare r jsonb := p; s jsonb; pid text; x text[] := k;
begin
  if p is null or k is null or cardinality(k) = 0 then return p; end if;
  if 'walks' = any(k) then x := x || array['walkActive', 'activeSession']; end if;   -- 지금 하는 산책도 함께 가림
  if 'acts' = any(k) then x := x || array['actActive']; end if;
  r := r - x;
  if jsonb_typeof(r->'store') = 'object' then
    s := r->'store';
    for pid in select jsonb_object_keys(r->'store') loop
      if jsonb_typeof(s->pid) = 'object' then s := jsonb_set(s, array[pid], (s->pid) - k); end if;
    end loop;
    r := jsonb_set(r, '{store}', s);
  end if;
  return r;
end $fn$;
revoke all on function datasmith_pet._hide_payload(jsonb, text[]) from public, anon, authenticated;

-- 가릴 수 있는 종류(화면 pet/js/app.js HH_LISTS 와 같은 이름)
create or replace function public._ds_share_kinds_ok(k text[]) returns text[] language sql immutable set search_path to 'public' as $fn$
  select coalesce(array_agg(distinct v order by v), '{}') from unnest(coalesce(k, '{}')) v
   where v in ('logs','walks','acts','poops','pees','utests','vax','weights','scans','visits','waters','behaviors','meds','medLogs','grooms','signs','checkups','trains');
$fn$;
revoke all on function public._ds_share_kinds_ok(text[]) from public, anon, authenticated;

create or replace function public.ds_share_kinds_get(p_member uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'datasmith_pet', 'pg_temp' as $fn$
declare _me uuid := auth.uid(); _p boolean;
begin
  if _me is null then raise exception 'not_authenticated'; end if;
  _p := p_member is not null and p_member <> _me and exists (select 1 from datasmith_pet._partners(_me) x where x.uid = p_member);
  return jsonb_build_object('partner', _p, 'hide', coalesce((select to_jsonb(hide_kinds) from public.ds_share_perms where owner_id = _me and member_id = p_member and svc = 'pet'), '[]'::jsonb),
    'view', coalesce((select can_view from public.ds_share_perms where owner_id = _me and member_id = p_member and svc = 'pet'), true));
end $fn$;
revoke all on function public.ds_share_kinds_get(uuid) from public, anon;
grant execute on function public.ds_share_kinds_get(uuid) to authenticated;

create or replace function public.ds_share_kinds_set(p_member uuid, p_hide text[]) returns jsonb
language plpgsql security definer set search_path to 'public', 'datasmith_pet', 'pg_temp' as $fn$
declare _me uuid := auth.uid(); _k text[] := public._ds_share_kinds_ok(p_hide);
begin
  if _me is null then raise exception 'not_authenticated'; end if;
  if p_member is null or p_member = _me or not exists (select 1 from datasmith_pet._partners(_me) x where x.uid = p_member) then raise exception 'not_a_partner'; end if;
  insert into public.ds_share_perms (owner_id, member_id, svc, can_view, can_add, can_edit, can_del, hide_kinds, updated_at)
  values (_me, p_member, 'pet', true, true, true, true, _k, now())
  on conflict (owner_id, member_id, svc) do update set hide_kinds = excluded.hide_kinds, updated_at = now();
  return jsonb_build_object('hide', to_jsonb(_k));
end $fn$;
revoke all on function public.ds_share_kinds_set(uuid, text[]) from public, anon;
grant execute on function public.ds_share_kinds_set(uuid, text[]) to authenticated;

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
                           then null else datasmith_pet._hide_payload(us.payload, pv.hide_kinds) end)), '[]'::jsonb)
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

commit;
notify pgrst, 'reload schema';
