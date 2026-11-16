-- ============================================================
-- [1183] 계획서 「함께 계획하기」를 통합 연동(연결된 계정)으로 (2026-11-16 대표 지시 「어차피 우리 통합 연동으로 풀면 되잖아」)
--   · 메일 주소를 적는 대신, 내 계정 > 연동에서 서로 연결을 수락한 계정(ds_links status = accepted) 중에서 고릅니다.
--   · 이미 서로 연결을 수락한 사이이므로 고르면 바로 함께합니다(status = on). 함께하는 사람은 언제든 나올 수 있고, 만든 사람은 언제든 뺄 수 있습니다.
--   · 상대에게 앱 안 알림 1회(알림 설정에서 끈 경우 보내지 않음). 메일 주소는 새로 받지 않습니다(계정의 메일을 목록 표시용으로만 저장 — 기존 칸 형식 유지).
--   · 이용자 데이터를 바꾸거나 지우지 않습니다. 함수 하나 추가. 재실행 안전.
--   · ds_proj_members_list 가 만든 사람에게만 함께하는 사람의 계정 번호(uid)도 돌려줍니다(이미 함께하는 사람을 고르기 목록에서 빼려고).
--   · 되돌리기: drop function if exists public.ds_proj_add_linked(uuid, uuid, text); 그리고 1181 의 ds_proj_members_list 를 다시 실행
-- ============================================================
create or replace function public.ds_proj_add_linked(p_proj uuid, p_user uuid, p_role text default 'edit') returns jsonb
language plpgsql security definer set search_path = public, auth, pg_temp as $$
declare me uuid := auth.uid(); em text; ttl text; eid text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.ds_proj where id = p_proj and user_id = me) then raise exception 'NOT_OWNER'; end if;
  if p_user is null or p_user = me then raise exception 'SELF'; end if;
  if coalesce(p_role, 'edit') not in ('edit', 'view') then raise exception 'INVALID_ROLE'; end if;
  if not exists (select 1 from public.ds_links l where l.status = 'accepted' and ((l.user_a = me and l.user_b = p_user) or (l.user_b = me and l.user_a = p_user))) then raise exception 'NOT_LINKED'; end if;
  if (select count(*) from public.ds_proj_members where proj_id = p_proj) >= 10 then raise exception 'MEMBER_LIMIT'; end if;
  select lower(email) into em from auth.users where id = p_user;
  if em is null then raise exception 'NOT_FOUND'; end if;
  insert into public.ds_proj_members(proj_id, user_id, email, role, invited_by, status, accepted_at)
  values (p_proj, p_user, em, coalesce(p_role, 'edit'), me, 'on', now())
  on conflict (proj_id, email) do update set user_id = excluded.user_id, role = excluded.role, status = 'on', accepted_at = coalesce(public.ds_proj_members.accepted_at, now());
  if to_regclass('public.datasmith_notifications') is not null and public.datasmith_notif_channel_ok(p_user, 'os', '함께 쓰기', 'proj.invite', 'in_app') then
    select title into ttl from public.ds_proj where id = p_proj;
    eid := 'os:proj.linked:' || p_proj || ':' || p_user;
    insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
    values (p_user, 'project', 'event', public._ds_disp(me) || '님이 계획을 함께 쓰기 시작했습니다',
            '「' || left(ttl, 40) || '」 계획을 계획서에서 함께 볼 수 있습니다. 원하지 않으면 그 계획에서 나올 수 있습니다.', '/project/', false, '함께 쓰기', eid, eid)
    on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ds_proj_add_linked(uuid, uuid, text) from public, anon;
grant execute on function public.ds_proj_add_linked(uuid, uuid, text) to authenticated;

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
      'email', case when rl = 'owner' then m.email end, 'uid', case when rl = 'owner' then m.user_id end) order by m.created_at)
    from public.ds_proj_members m where m.proj_id = p_proj and (rl = 'owner' or m.status = 'on')), '[]'::jsonb));
end $$;
