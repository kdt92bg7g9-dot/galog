-- ============================================================
-- [1181] 계획(PROJECT) 함께 관리하기 (2026-11-16 대표 지시 「계획을 만들 때 함께 관리할 수 있게」, 스테이징 먼저)
--   · 계획을 만든 사람(주인)이 메일 주소로 함께할 사람을 부릅니다. 받은 사람이 「함께하기」를 눌러야 들어옵니다(동의).
--   · 권한: edit = 할 일·예산·메모를 함께 고침 / view = 보기만. 계획 이름·날짜·예산·끝냄·지우기는 주인만.
--   · 부른 메일 주소에 계정이 있는지는 부른 사람에게 알려 주지 않습니다(항상 「보냈습니다」).
--   · 한도: 계획마다 함께하는 사람 10명, 한 사람이 하루에 부르기 30번.
--   · 새 표 1개·함수·정책 교체만 합니다. 이용자 데이터를 바꾸거나 지우지 않습니다. 재실행 안전.
--   · 되돌리기: 1179-project-members-rollback.sql
-- ============================================================
create table if not exists public.ds_proj_members (
  id uuid primary key default gen_random_uuid(),
  proj_id uuid not null references public.ds_proj(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 254),
  role text not null default 'edit' check (role in ('edit', 'view')),
  status text not null default 'pending' check (status in ('pending', 'on')),
  invited_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (proj_id, email)
);
create index if not exists ds_proj_members_user on public.ds_proj_members(user_id, status);
create index if not exists ds_proj_members_email on public.ds_proj_members(lower(email)) where status = 'pending';
alter table public.ds_proj_members enable row level security;
revoke all on public.ds_proj_members from anon, authenticated;

/* 내 권한: owner / edit / view / null (정책 안에서 쓰므로 security definer 로 표를 직접 읽음) */
create or replace function public._ds_proj_role(p_proj uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case when exists (select 1 from public.ds_proj p where p.id = p_proj and p.user_id = auth.uid()) then 'owner'
    else (select m.role from public.ds_proj_members m where m.proj_id = p_proj and m.user_id = auth.uid() and m.status = 'on' limit 1) end
$$;
revoke all on function public._ds_proj_role(uuid) from public, anon;
grant execute on function public._ds_proj_role(uuid) to authenticated;

/* 정책 교체: 계획은 함께하는 사람도 보고, 고치기·지우기는 주인만. 항목은 edit 권한까지 고침 */
drop policy if exists ds_proj_own on public.ds_proj;
drop policy if exists ds_proj_sel on public.ds_proj;
drop policy if exists ds_proj_ins on public.ds_proj;
drop policy if exists ds_proj_upd on public.ds_proj;
drop policy if exists ds_proj_del on public.ds_proj;
create policy ds_proj_sel on public.ds_proj for select to authenticated using (user_id = auth.uid() or public._ds_proj_role(id) is not null);
create policy ds_proj_ins on public.ds_proj for insert to authenticated with check (user_id = auth.uid());
create policy ds_proj_upd on public.ds_proj for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ds_proj_del on public.ds_proj for delete to authenticated using (user_id = auth.uid());

drop policy if exists ds_proj_items_own on public.ds_proj_items;
drop policy if exists ds_proj_items_sel on public.ds_proj_items;
drop policy if exists ds_proj_items_ins on public.ds_proj_items;
drop policy if exists ds_proj_items_upd on public.ds_proj_items;
drop policy if exists ds_proj_items_del on public.ds_proj_items;
create policy ds_proj_items_sel on public.ds_proj_items for select to authenticated using (public._ds_proj_role(proj_id) is not null);
create policy ds_proj_items_ins on public.ds_proj_items for insert to authenticated with check (user_id = auth.uid() and public._ds_proj_role(proj_id) in ('owner', 'edit'));
create policy ds_proj_items_upd on public.ds_proj_items for update to authenticated using (public._ds_proj_role(proj_id) in ('owner', 'edit')) with check (public._ds_proj_role(proj_id) in ('owner', 'edit'));
create policy ds_proj_items_del on public.ds_proj_items for delete to authenticated using (public._ds_proj_role(proj_id) in ('owner', 'edit'));

/* 알림 종류(끌 수 있음) */
insert into public.datasmith_notif_events(service, category, event_key, label) values
  ('os', '함께 쓰기', 'proj.invite', '계획에 함께하자는 요청')
on conflict (service, category, event_key) do update set label = excluded.label;

/* 부르기: 주인만. 결과는 항상 {ok:true} (계정이 있는지 알려 주지 않음) */
create or replace function public.ds_proj_invite(p_proj uuid, p_email text, p_role text default 'edit') returns jsonb
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare me uuid := auth.uid(); em text := lower(trim(coalesce(p_email, ''))); who uuid; ttl text; eid text; my_em text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.ds_proj where id = p_proj and user_id = me) then raise exception 'NOT_OWNER'; end if;
  if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(em) > 254 then raise exception 'INVALID_EMAIL'; end if;
  if coalesce(p_role, 'edit') not in ('edit', 'view') then raise exception 'INVALID_ROLE'; end if;
  select lower(email) into my_em from auth.users where id = me;
  if em = my_em then raise exception 'SELF'; end if;
  if (select count(*) from public.ds_proj_members where proj_id = p_proj) >= 10 then raise exception 'MEMBER_LIMIT'; end if;
  if (select count(*) from public.ds_proj_members where invited_by = me and created_at > now() - interval '1 day') >= 30 then raise exception 'RATE_LIMIT'; end if;
  select id into who from auth.users where lower(email) = em limit 1;
  insert into public.ds_proj_members(proj_id, user_id, email, role, invited_by) values (p_proj, who, em, coalesce(p_role, 'edit'), me)
  on conflict (proj_id, email) do update set role = excluded.role;
  if who is not null and to_regclass('public.datasmith_notifications') is not null
     and public.datasmith_notif_channel_ok(who, 'os', '함께 쓰기', 'proj.invite', 'in_app') then
    select title into ttl from public.ds_proj where id = p_proj;
    eid := 'os:proj.invite:' || p_proj || ':' || who;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (who, 'project', 'event', public._ds_disp(me) || '님이 계획에 함께하자고 합니다',
            '「' || left(ttl, 40) || '」 계획입니다. 「함께하기」를 눌러야 들어갑니다.', '/project/?invite=1', false, '함께 쓰기', eid, eid)
    on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true);
end $$;

/* 나에게 온 요청 */
create or replace function public.ds_proj_invites_mine() returns jsonb
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare me uuid := auth.uid(); my_em text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select lower(email) into my_em from auth.users where id = me;
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'proj_id', m.proj_id, 'title', p.title, 'kind', p.kind, 'due_on', p.due_on, 'role', m.role, 'from', public._ds_disp(m.invited_by), 'at', m.created_at) order by m.created_at desc)
    from public.ds_proj_members m join public.ds_proj p on p.id = m.proj_id
   where m.status = 'pending' and (m.user_id = me or (m.user_id is null and lower(m.email) = my_em))), '[]'::jsonb);
end $$;

/* 요청에 답하기: true = 함께하기, false = 거절(기록에서 지움) */
create or replace function public.ds_proj_invite_answer(p_id uuid, p_accept boolean) returns jsonb
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare me uuid := auth.uid(); my_em text; r record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select lower(email) into my_em from auth.users where id = me;
  select * into r from public.ds_proj_members where id = p_id and status = 'pending' and (user_id = me or (user_id is null and lower(email) = my_em));
  if not found then raise exception 'NOT_FOUND'; end if;
  if coalesce(p_accept, false) then
    update public.ds_proj_members set user_id = me, status = 'on', accepted_at = now() where id = p_id;
  else
    delete from public.ds_proj_members where id = p_id;
  end if;
  return jsonb_build_object('ok', true, 'proj_id', r.proj_id);
end $$;

/* 함께하는 사람 목록(주인·함께하는 사람 모두 볼 수 있음). 메일은 주인에게만 보임 */
create or replace function public.ds_proj_members_list(p_proj uuid) returns jsonb
language plpgsql stable security definer set search_path = public, auth, pg_temp as $$
declare me uuid := auth.uid(); rl text := public._ds_proj_role(p_proj); own uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if rl is null then raise exception 'FORBIDDEN'; end if;
  select user_id into own from public.ds_proj where id = p_proj;
  return jsonb_build_object('me', rl, 'owner', public._ds_disp(own), 'members', coalesce((select jsonb_agg(jsonb_build_object(
      'id', m.id, 'role', m.role, 'status', m.status, 'self', m.user_id = me,
      'name', case when m.user_id is not null and m.status = 'on' then public._ds_disp(m.user_id) when rl = 'owner' then m.email else '초대 중' end,
      'email', case when rl = 'owner' then m.email end) order by m.created_at)
    from public.ds_proj_members m where m.proj_id = p_proj and (rl = 'owner' or m.status = 'on')), '[]'::jsonb));
end $$;

/* 권한 바꾸기·빼기(주인) / 나가기(본인) */
create or replace function public.ds_proj_member_set(p_id uuid, p_role text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); r record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select m.*, p.user_id own into r from public.ds_proj_members m join public.ds_proj p on p.id = m.proj_id where m.id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_role is null then
    if r.own <> me and r.user_id is distinct from me then raise exception 'FORBIDDEN'; end if;
    delete from public.ds_proj_members where id = p_id;
  else
    if r.own <> me then raise exception 'FORBIDDEN'; end if;
    if p_role not in ('edit', 'view') then raise exception 'INVALID_ROLE'; end if;
    update public.ds_proj_members set role = p_role where id = p_id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.ds_proj_invite(uuid, text, text), public.ds_proj_invites_mine(), public.ds_proj_invite_answer(uuid, boolean),
  public.ds_proj_members_list(uuid), public.ds_proj_member_set(uuid, text) from public, anon;
grant execute on function public.ds_proj_invite(uuid, text, text), public.ds_proj_invites_mine(), public.ds_proj_invite_answer(uuid, boolean),
  public.ds_proj_members_list(uuid), public.ds_proj_member_set(uuid, text) to authenticated;

/* 함께 관리하는 계획 id(기록 조합 분석용 — 「함께 관리하는 계획의 할 일」) */
create or replace function public.ds_proj_shared_ids() returns setof uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select distinct m.proj_id from public.ds_proj_members m where m.status = 'on' and public._ds_proj_role(m.proj_id) is not null
$$;
revoke all on function public.ds_proj_shared_ids() from public, anon;
grant execute on function public.ds_proj_shared_ids() to authenticated;
