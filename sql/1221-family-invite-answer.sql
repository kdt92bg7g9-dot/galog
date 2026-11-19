-- 1221 가족 공간 초대 「수락 · 거절」(2026-11-20 대표 「ㅇㅇ」)
-- 지금: 초대받은 이메일로 로그인하면 biz_family_claim 이 저절로 참여시킴.
-- 바꿈: 가족 공간(biz_profiles.template_key = 'family') 초대는 저절로 참여하지 않고, 장부 화면에서 이용자가 「수락」 또는 「거절」을 눌렀을 때만 처리.
--       사업 공간 초대는 지금처럼 저절로 참여(사업 화면 흐름 그대로).
-- 표 변화: biz_invites 에 declined_at 칸 하나 추가(비어 있으면 아직 답하지 않음). 기존 기록은 바꾸지 않음.
-- 되돌리기: 1221-family-invite-answer-rollback.sql

alter table public.biz_invites add column if not exists declined_at timestamptz;

-- 1) 저절로 참여: 가족 공간 초대 · 거절한 초대는 건너뜀
create or replace function public.biz_family_claim()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); em text; inv record; n int := 0; nm text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select lower(u.email), nullif(left(trim(coalesce(u.raw_user_meta_data->>'display_name', '')), 20), '')
    into em, nm from auth.users u where u.id = me and u.email_confirmed_at is not null;
  if em is null then return jsonb_build_object('joined', 0); end if;
  for inv in select i.* from public.biz_invites i
              join public.biz_profiles p on p.id = i.profile_id
              where lower(i.email) = em and i.used_at is null and i.declined_at is null and i.expires_at > now()
                and coalesce(p.template_key, '') <> 'family'
                and public.biz_owner_of(i.profile_id) is distinct from me
              for update of i loop
    insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
    values (inv.profile_id, me, coalesce(inv.label, nm, '멤버'), inv.perms, inv.created_by)
    on conflict (profile_id, user_id) do update set perms = excluded.perms;
    update public.biz_invites set used_at = now(), used_by = me where id = inv.id;
    n := n + 1;
  end loop;
  if n > 0 and not exists (select 1 from public.datasmith_memberships m where m.user_id = me) then
    insert into public.biz_family(user_id) values (me) on conflict do nothing;
  end if;
  return jsonb_build_object('joined', n);
end $$;

-- 2) 나에게 온 가족 공간 초대(답하지 않은 것만): 공간 이름 · 보낸 사람 이름(이메일 앞부분) · 보낸 날
create or replace function public.biz_family_invites_mine()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); em text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select lower(u.email) into em from auth.users u where u.id = me and u.email_confirmed_at is not null;
  if em is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'name', p.name, 'from', split_part(coalesce(o.email, ''), '@', 1), 'at', i.created_at) order by i.created_at desc)
    from public.biz_invites i
    join public.biz_profiles p on p.id = i.profile_id
    left join auth.users o on o.id = i.created_by
    where lower(i.email) = em and i.used_at is null and i.declined_at is null and i.expires_at > now()
      and p.template_key = 'family'
      and public.biz_owner_of(i.profile_id) is distinct from me
      and not exists (select 1 from public.biz_members m where m.profile_id = i.profile_id and m.user_id = me)
  ), '[]'::jsonb);
end $$;

-- 3) 답하기: p_yes = true 수락(참여) · false 거절(declined_at 기록, 참여하지 않음). 내 이메일로 온 초대만
create or replace function public.biz_family_invite_answer(p_id uuid, p_yes boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); em text; nm text; inv record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select lower(u.email), nullif(left(trim(coalesce(u.raw_user_meta_data->>'display_name', '')), 20), '')
    into em, nm from auth.users u where u.id = me and u.email_confirmed_at is not null;
  if em is null then raise exception 'NO_EMAIL'; end if;
  select i.* into inv from public.biz_invites i
   where i.id = p_id and lower(i.email) = em and i.used_at is null and i.declined_at is null and i.expires_at > now()
   for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not p_yes then
    update public.biz_invites set declined_at = now() where id = inv.id;
    return jsonb_build_object('ok', true, 'joined', false);
  end if;
  insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
  values (inv.profile_id, me, coalesce(inv.label, nm, '멤버'), inv.perms, inv.created_by)
  on conflict (profile_id, user_id) do update set perms = excluded.perms;
  update public.biz_invites set used_at = now(), used_by = me where id = inv.id;
  return jsonb_build_object('ok', true, 'joined', true, 'profile', inv.profile_id);
end $$;

revoke all on function public.biz_family_claim(), public.biz_family_invites_mine(), public.biz_family_invite_answer(uuid, boolean) from public, anon;
grant execute on function public.biz_family_claim(), public.biz_family_invites_mine(), public.biz_family_invite_answer(uuid, boolean) to authenticated;

select '1221 family invite answer ok' as ok;
