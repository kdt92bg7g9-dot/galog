-- [1214] 함께 쓰기 권한 — 사람마다 보기 · 등록 · 수정 · 지우기 (2026-11-19 대표 지시, 돌봄부터)
--   · 새 표 public.ds_share_perms: 「내가(owner) 이 사람(member)에게 주는 권한」 한 줄. 줄이 없으면 지금처럼 전부 허용 — 기존 회원의 동작은 바뀌지 않습니다.
--   · ds_share_people(서비스): 나와 함께 쓰는 사람 목록 + 내가 준 권한(grant) + 내가 받은 권한(got).
--   · ds_share_set(서비스, 사람, 보기, 등록, 수정, 지우기): 나와 함께 쓰는 사람에게만 정할 수 있습니다.
--   · datasmith_pet.household_partner_states: ① 상대가 나에게 「보기」를 끄면 그 사람의 기록을 내려 주지 않고 ② 내가 그 사람에게 준 권한(grant)을 함께 돌려줍니다(받는 쪽 화면이 등록 · 수정 · 지우기를 걸러 받음).
--   · 저장된 기록은 바꾸거나 지우지 않습니다. 재실행 안전. 되돌리기: 1214-share-perms-rollback.sql
begin;
create table if not exists public.ds_share_perms (
  owner_id  uuid not null references auth.users(id) on delete cascade,
  member_id uuid not null references auth.users(id) on delete cascade,
  svc       text not null check (svc in ('pet', 'ledger', 'biz')),
  can_view  boolean not null default true,
  can_add   boolean not null default true,
  can_edit  boolean not null default true,
  can_del   boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (owner_id, member_id, svc),
  check (owner_id <> member_id)
);
alter table public.ds_share_perms enable row level security;
drop policy if exists ds_share_perms_owner on public.ds_share_perms;
create policy ds_share_perms_owner on public.ds_share_perms for select to authenticated using (owner_id = auth.uid() or member_id = auth.uid());
revoke all on public.ds_share_perms from public, anon;
grant select on public.ds_share_perms to authenticated;   -- 쓰기는 ds_share_set 으로만

create or replace function public.ds_share_people(p_svc text) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'datasmith_pet', 'pg_temp' as $fn$
declare _me uuid := auth.uid(); _res jsonb := '[]'::jsonb;
begin
  if _me is null then return '[]'::jsonb; end if;
  if p_svc = 'pet' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', x.uid,
             'name', coalesce(pr.display_name, '공동 보호자'),
             'mine', exists (select 1 from datasmith_pet.pets p join datasmith_pet.pet_members m on m.pet_id = p.id where p.owner_id = _me and m.user_id = x.uid),      -- 내 아이를 함께 돌보는 사람(내가 보호자)
             'theirs', exists (select 1 from datasmith_pet.pets p join datasmith_pet.pet_members m on m.pet_id = p.id where p.owner_id = x.uid and m.user_id = _me),   -- 내가 그 사람의 아이를 함께 돌봄(내가 공동 보호자)
             'grant', jsonb_build_object('view', coalesce(g.can_view, true), 'add', coalesce(g.can_add, true), 'edit', coalesce(g.can_edit, true), 'del', coalesce(g.can_del, true)),
             'got', jsonb_build_object('view', coalesce(t.can_view, true), 'add', coalesce(t.can_add, true), 'edit', coalesce(t.can_edit, true), 'del', coalesce(t.can_del, true))
           ) order by coalesce(pr.display_name, '')), '[]'::jsonb)
      into _res
      from datasmith_pet._partners(_me) x
      left join datasmith_pet.profiles pr on pr.id = x.uid
      left join public.ds_share_perms g on g.owner_id = _me and g.member_id = x.uid and g.svc = 'pet'
      left join public.ds_share_perms t on t.owner_id = x.uid and t.member_id = _me and t.svc = 'pet';
  end if;
  return _res;
end $fn$;
revoke all on function public.ds_share_people(text) from public, anon;
grant execute on function public.ds_share_people(text) to authenticated;

create or replace function public.ds_share_set(p_svc text, p_member uuid, p_view boolean, p_add boolean, p_edit boolean, p_del boolean) returns jsonb
language plpgsql security definer set search_path to 'public', 'datasmith_pet', 'pg_temp' as $fn$
declare _me uuid := auth.uid(); _v boolean := coalesce(p_view, true);
begin
  if _me is null then raise exception 'not_authenticated'; end if;
  if p_svc <> 'pet' then raise exception 'unsupported_service'; end if;
  if p_member is null or p_member = _me or not exists (select 1 from datasmith_pet._partners(_me) x where x.uid = p_member) then raise exception 'not_a_partner'; end if;
  -- 보기를 끄면 나머지도 함께 끕니다(보지 못하는 기록을 고칠 수는 없음)
  insert into public.ds_share_perms (owner_id, member_id, svc, can_view, can_add, can_edit, can_del, updated_at)
  values (_me, p_member, p_svc, _v, _v and coalesce(p_add, true), _v and coalesce(p_edit, true), _v and coalesce(p_del, true), now())
  on conflict (owner_id, member_id, svc) do update
     set can_view = excluded.can_view, can_add = excluded.can_add, can_edit = excluded.can_edit, can_del = excluded.can_del, updated_at = now();
  return (select jsonb_build_object('view', can_view, 'add', can_add, 'edit', can_edit, 'del', can_del) from public.ds_share_perms where owner_id = _me and member_id = p_member and svc = p_svc);
end $fn$;
revoke all on function public.ds_share_set(text, uuid, boolean, boolean, boolean, boolean) from public, anon;
grant execute on function public.ds_share_set(text, uuid, boolean, boolean, boolean, boolean) to authenticated;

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
commit;
notify pgrst, 'reload schema';
select '1214 ok' as ok;
