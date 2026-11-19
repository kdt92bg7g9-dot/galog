-- ============================================================
-- [1220] 장부 계획: 함께하는 사람 · 할 일 · 지출 말풍선 (2026-11-20 대표 지시 「계획 함께 관리 · 계획 말풍선 둘 다 구현」)
--   · 말풍선 표(ds_rec_notes, sql/1215)에 계획 칸(proj_id)을 더하고 scope 'proj' 를 허용합니다.
--     계획 말풍선은 그 계획을 만든 사람 + 「함께하기」로 들어온 사람(ds_proj_members status 'on')만 보고 씁니다.
--     함수 이름 · 인자는 그대로이고, scope 가 'proj' 일 때만 세 번째 인자(p_profile)를 계획 번호로 읽습니다.
--   · 계획 함께하기 알림(sql/1181 · 1183)의 이동 주소를 옛 계획서(/project/)에서 장부(/semteo/)로 바꿉니다. 글도 「장부의 계획」으로.
--   · 표에 칸 하나 · 규칙 교체 · 함수 교체만 합니다. 이용자 기록을 바꾸거나 지우지 않습니다(실행 전 말풍선 0건). 재실행 안전.
--   · 되돌리기: 1220-plan-together-notes-rollback.sql
--   · 적용: 운영 2026-11-20(대표 「실행해」) — 실행 전 말풍선 0건 · 계획 2개 · 함께하는 사람 1명 그대로
-- ============================================================
begin;

alter table public.ds_rec_notes add column if not exists proj_id uuid references public.ds_proj(id) on delete cascade;
alter table public.ds_rec_notes drop constraint if exists ds_rec_notes_scope_check;
alter table public.ds_rec_notes add constraint ds_rec_notes_scope_check check (scope in ('book', 'biz', 'proj'));
alter table public.ds_rec_notes drop constraint if exists ds_rec_notes_check;
alter table public.ds_rec_notes add constraint ds_rec_notes_check check (
     (scope = 'book' and owner_id is not null and profile_id is null and proj_id is null)
  or (scope = 'biz'  and profile_id is not null and owner_id is null and proj_id is null)
  or (scope = 'proj' and proj_id is not null and owner_id is null and profile_id is null));
create index if not exists ds_rec_notes_proj on public.ds_rec_notes (scope, proj_id, record_id) where proj_id is not null;

-- 이 기록을 볼 수 있는 사람(주인 포함). proj: p_profile = 계획 번호
create or replace function public._rn_people(p_scope text, p_owner uuid, p_profile uuid) returns table(uid uuid)
language sql stable security definer set search_path to 'public', 'datasmith_asset', 'pg_temp' as $fn$
  select p_owner where p_scope = 'book' and p_owner is not null
  union select s.member_id from datasmith_asset.book_shares s where p_scope = 'book' and s.owner_id = p_owner
  union select b.user_id from public.biz_profiles b where p_scope = 'biz' and b.id = p_profile
  union select m.user_id from public.biz_members m where p_scope = 'biz' and m.profile_id = p_profile and m.user_id is not null
  union select p.user_id from public.ds_proj p where p_scope = 'proj' and p.id = p_profile
  union select m.user_id from public.ds_proj_members m where p_scope = 'proj' and m.proj_id = p_profile and m.status = 'on' and m.user_id is not null
$fn$;

create or replace function public.ds_note_counts(p_scope text, p_owner uuid, p_profile uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $fn$
declare vprof uuid := case when p_scope = 'proj' then null else p_profile end; vproj uuid := case when p_scope = 'proj' then p_profile end;
begin
  if not public._rn_can(p_scope, p_owner, p_profile) then return '{}'::jsonb; end if;
  return coalesce((select jsonb_object_agg(record_id, jsonb_build_object('open', o, 'all', a)) from (
      select n.record_id, count(*) filter (where n.parent_id is null and n.resolved_at is null) o, count(*) a
        from public.ds_rec_notes n
       where n.scope = p_scope and n.owner_id is not distinct from p_owner and n.profile_id is not distinct from vprof and n.proj_id is not distinct from vproj
       group by n.record_id) q), '{}'::jsonb);
end $fn$;

create or replace function public.ds_note_list(p_scope text, p_owner uuid, p_profile uuid, p_record text) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $fn$
declare vprof uuid := case when p_scope = 'proj' then null else p_profile end; vproj uuid := case when p_scope = 'proj' then p_profile end;
begin
  if not public._rn_can(p_scope, p_owner, p_profile) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'parent', n.parent_id, 'body', n.body, 'author', n.author_id, 'author_label', public._ds_disp(n.author_id),
           'mine', n.author_id = auth.uid(), 'mentions', to_jsonb(n.mentions), 'resolved_at', n.resolved_at, 'resolved_by', public._ds_disp(n.resolved_by), 'created_at', n.created_at) order by n.created_at)
    from public.ds_rec_notes n
   where n.scope = p_scope and n.record_id = p_record
     and n.owner_id is not distinct from p_owner and n.profile_id is not distinct from vprof and n.proj_id is not distinct from vproj), '[]'::jsonb);
end $fn$;

create or replace function public.ds_note_add(p_scope text, p_owner uuid, p_profile uuid, p_record text, p_parent uuid, p_body text, p_mentions uuid[], p_href text default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
declare me uuid := auth.uid(); txt text := btrim(coalesce(p_body, '')); ok uuid[]; nid uuid; root public.ds_rec_notes; n int; r record; eid text; hr text;
        vprof uuid := case when p_scope = 'proj' then null else p_profile end; vproj uuid := case when p_scope = 'proj' then p_profile end;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public._rn_can(p_scope, p_owner, p_profile) then raise exception 'not_allowed'; end if;
  if txt = '' or length(txt) > 500 then raise exception 'bad_body'; end if;
  if p_record is null or length(p_record) not between 1 and 180 then raise exception 'bad_record'; end if;
  select count(*) into n from public.ds_rec_notes where scope = p_scope and record_id = p_record and owner_id is not distinct from p_owner and profile_id is not distinct from vprof and proj_id is not distinct from vproj;
  if n >= 200 then raise exception 'too_many'; end if;
  if p_parent is not null then
    select * into root from public.ds_rec_notes where id = p_parent and parent_id is null and scope = p_scope and record_id = p_record and owner_id is not distinct from p_owner and profile_id is not distinct from vprof and proj_id is not distinct from vproj;
    if root.id is null then raise exception 'bad_parent'; end if;
  end if;
  select coalesce(array_agg(distinct m), '{}') into ok from unnest(coalesce(p_mentions, '{}'::uuid[])) m
   where m <> me and exists (select 1 from public._rn_people(p_scope, p_owner, p_profile) x where x.uid = m);
  insert into public.ds_rec_notes (scope, owner_id, profile_id, proj_id, record_id, parent_id, author_id, body, mentions)
  values (p_scope, p_owner, vprof, vproj, p_record, p_parent, me, txt, ok) returning id into nid;
  hr := case when p_href ~ '^/(semteo|ledger)/[A-Za-z0-9_?=&#:.%-]{0,200}$' then p_href else '/semteo/' end;
  for r in select distinct u from (
      select unnest(ok) u
      union select root.author_id where root.id is not null
      union select p_owner where p_owner is not null and exists (select 1 from public._rn_people(p_scope, p_owner, p_profile) x where x.uid = p_owner)
    ) z where u is not null and u <> me loop
    eid := 'recnote:' || nid || ':' || r.u;
    begin
      insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
      values (r.u, 'asset', 'event', left(public._ds_disp(me), 30) || case when r.u = any(ok) then ' 님이 회원님을 불렀습니다'
                                                                          when root.id is not null and r.u = root.author_id then ' 님이 답글을 남겼습니다'
                                                                          else ' 님이 회원님의 기록에 말풍선을 남겼습니다' end,
              left(txt, 80), hr, false, '공유 및 협업', eid, eid, me)
      on conflict do nothing;
    exception when others then null;
    end;
  end loop;
  return jsonb_build_object('id', nid, 'mentioned', coalesce(cardinality(ok), 0));
end $fn$;

create or replace function public.ds_note_resolve(p_id uuid, p_done boolean, p_href text default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
declare me uuid := auth.uid(); t public.ds_rec_notes; eid text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into t from public.ds_rec_notes where id = p_id and parent_id is null;
  if t.id is null or not public._rn_can(t.scope, t.owner_id, coalesce(t.profile_id, t.proj_id)) then raise exception 'not_allowed'; end if;
  update public.ds_rec_notes set resolved_at = case when p_done then now() else null end, resolved_by = case when p_done then me else null end where id = p_id;
  if p_done and t.author_id <> me then
    eid := 'recnote-done:' || p_id || ':' || extract(epoch from now())::bigint;
    begin
      insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
      values (t.author_id, 'asset', 'event', left(public._ds_disp(me), 30) || ' 님이 건을 해결로 표시했습니다', left(t.body, 80),
              case when p_href ~ '^/(semteo|ledger)/[A-Za-z0-9_?=&#:.%-]{0,200}$' then p_href else '/semteo/' end, false, '공유 및 협업', eid, eid, me)
      on conflict do nothing;
    exception when others then null;
    end;
  end if;
  return jsonb_build_object('ok', true, 'done', p_done);
end $fn$;

-- 계획 함께하기 알림: 장부의 계획으로 이동(옛 계획서 화면은 메뉴에서 닫음)
create or replace function public.ds_proj_invite(p_proj uuid, p_email text, p_role text default 'edit') returns jsonb
language plpgsql security definer set search_path to 'public', 'auth', 'pg_temp' as $fn$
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
            '「' || left(ttl, 40) || '」 계획입니다. 장부에서 「함께하기」를 눌러야 들어갑니다.', '/semteo/?pinvite=1', false, '함께 쓰기', eid, eid)
    on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true);
end $fn$;

create or replace function public.ds_proj_add_linked(p_proj uuid, p_user uuid, p_role text default 'edit') returns jsonb
language plpgsql security definer set search_path to 'public', 'auth', 'pg_temp' as $fn$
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
            '「' || left(ttl, 40) || '」 계획을 장부에서 함께 볼 수 있습니다. 원하지 않으면 그 계획에서 나올 수 있습니다.', '/semteo/?plan=' || p_proj, false, '함께 쓰기', eid, eid)
    on conflict do nothing;
  end if;
  return jsonb_build_object('ok', true);
end $fn$;

commit;
notify pgrst, 'reload schema';
select '1220 ok' as ok;
