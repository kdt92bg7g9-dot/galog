-- 1221 되돌리기: 함수 둘을 지우고 biz_family_claim 을 1109 원래 모양으로. declined_at 칸은 기록 보존을 위해 남겨 둠(지우려면 마지막 줄 주석을 푼다)
drop function if exists public.biz_family_invites_mine();
drop function if exists public.biz_family_invite_answer(uuid, boolean);
create or replace function public.biz_family_claim()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); em text; inv record; n int := 0; nm text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select lower(u.email), nullif(left(trim(coalesce(u.raw_user_meta_data->>'display_name', '')), 20), '')
    into em, nm from auth.users u where u.id = me and u.email_confirmed_at is not null;
  if em is null then return jsonb_build_object('joined', 0); end if;
  for inv in select i.* from public.biz_invites i
              where lower(i.email) = em and i.used_at is null and i.expires_at > now()
                and public.biz_owner_of(i.profile_id) is distinct from me
              for update loop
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
revoke all on function public.biz_family_claim() from public, anon;
grant execute on function public.biz_family_claim() to authenticated;
-- alter table public.biz_invites drop column if exists declined_at;
select '1221 rollback ok' as ok;
