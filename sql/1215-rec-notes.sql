-- [1215] 장부 기록 말풍선(@부르기 · 답글 · 해결) — 가족 · 사업 공간 (2026-11-19 대표 지시)
--   · 가족 공간: 장부 기록(book) 한 줄에 그 장부를 볼 수 있는 사람(기록 주인 + 주인이 「내 장부 보여 주기」를 켠 사람)만 글을 남기고 볼 수 있습니다.
--   · 사업 공간: 매출 · 비용 한 줄(biz)에 그 사업장 주인 + 사업 구성원만.
--   · 첫 글이 「건」이 되고 답글이 이어집니다. 건마다 「해결」을 누를 수 있고(다시 열기 가능), 해결 여부 · 누가 · 언제를 남깁니다.
--   · @부른 사람 · 건을 연 사람에게 알림 센터(public.datasmith_notifications)로 알립니다. 부를 수 있는 사람은 그 기록을 볼 수 있는 사람만.
--   · 표는 새로 만들고, 기존 기록은 바꾸거나 지우지 않습니다. 재실행 안전. 되돌리기: 1215-rec-notes-rollback.sql
begin;
create table if not exists public.ds_rec_notes (
  id          uuid primary key default gen_random_uuid(),
  scope       text not null check (scope in ('book', 'biz')),
  owner_id    uuid references auth.users(id) on delete cascade,          -- book: 기록 주인
  profile_id  uuid references public.biz_profiles(id) on delete cascade, -- biz: 사업장
  record_id   text not null check (length(record_id) between 1 and 180),
  parent_id   uuid references public.ds_rec_notes(id) on delete cascade, -- 답글이면 첫 글
  author_id   uuid not null references auth.users(id) on delete cascade,
  body        text not null check (length(btrim(body)) between 1 and 500),
  mentions    uuid[] not null default '{}',
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  check ((scope = 'book' and owner_id is not null and profile_id is null) or (scope = 'biz' and profile_id is not null and owner_id is null))
);
create index if not exists ds_rec_notes_rec on public.ds_rec_notes (scope, owner_id, profile_id, record_id);
create index if not exists ds_rec_notes_parent on public.ds_rec_notes (parent_id);
alter table public.ds_rec_notes enable row level security;
revoke all on public.ds_rec_notes from public, anon, authenticated;   -- 읽고 쓰는 것은 아래 함수로만

-- 이 기록을 볼 수 있는 사람(주인 포함)
create or replace function public._rn_people(p_scope text, p_owner uuid, p_profile uuid) returns table(uid uuid)
language sql stable security definer set search_path to 'public', 'datasmith_asset', 'pg_temp' as $fn$
  select p_owner where p_scope = 'book' and p_owner is not null
  union select s.member_id from datasmith_asset.book_shares s where p_scope = 'book' and s.owner_id = p_owner
  union select b.user_id from public.biz_profiles b where p_scope = 'biz' and b.id = p_profile
  union select m.user_id from public.biz_members m where p_scope = 'biz' and m.profile_id = p_profile and m.user_id is not null
$fn$;
revoke all on function public._rn_people(text, uuid, uuid) from public, anon, authenticated;

create or replace function public._rn_can(p_scope text, p_owner uuid, p_profile uuid) returns boolean
language sql stable security definer set search_path to 'public', 'pg_temp' as $fn$
  select auth.uid() is not null and exists (select 1 from public._rn_people(p_scope, p_owner, p_profile) x where x.uid = auth.uid())
$fn$;
revoke all on function public._rn_can(text, uuid, uuid) from public, anon, authenticated;

-- 부를 수 있는 사람
create or replace function public.ds_note_people(p_scope text, p_owner uuid, p_profile uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $fn$
begin
  if not public._rn_can(p_scope, p_owner, p_profile) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.uid, 'me', x.uid = auth.uid(), 'label', public._ds_disp(x.uid)) order by (x.uid = auth.uid()) desc)
                     from public._rn_people(p_scope, p_owner, p_profile) x where x.uid is not null), '[]'::jsonb);
end $fn$;

-- 기록 하나의 건과 답글
create or replace function public.ds_note_list(p_scope text, p_owner uuid, p_profile uuid, p_record text) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $fn$
begin
  if not public._rn_can(p_scope, p_owner, p_profile) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'parent', n.parent_id, 'body', n.body, 'author', n.author_id, 'author_label', public._ds_disp(n.author_id),
           'mine', n.author_id = auth.uid(), 'mentions', to_jsonb(n.mentions), 'resolved_at', n.resolved_at, 'resolved_by', public._ds_disp(n.resolved_by), 'created_at', n.created_at) order by n.created_at)
    from public.ds_rec_notes n
   where n.scope = p_scope and n.record_id = p_record
     and n.owner_id is not distinct from p_owner and n.profile_id is not distinct from p_profile), '[]'::jsonb);
end $fn$;

-- 여러 줄의 말풍선 개수(목록에 표시): {record_id: {open, all}}
create or replace function public.ds_note_counts(p_scope text, p_owner uuid, p_profile uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public', 'pg_temp' as $fn$
begin
  if not public._rn_can(p_scope, p_owner, p_profile) then return '{}'::jsonb; end if;
  return coalesce((select jsonb_object_agg(record_id, jsonb_build_object('open', o, 'all', a)) from (
      select n.record_id, count(*) filter (where n.parent_id is null and n.resolved_at is null) o, count(*) a
        from public.ds_rec_notes n
       where n.scope = p_scope and n.owner_id is not distinct from p_owner and n.profile_id is not distinct from p_profile
       group by n.record_id) q), '{}'::jsonb);
end $fn$;

-- 글 남기기(첫 글이면 새 건, p_parent 가 있으면 답글)
create or replace function public.ds_note_add(p_scope text, p_owner uuid, p_profile uuid, p_record text, p_parent uuid, p_body text, p_mentions uuid[], p_href text default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
declare me uuid := auth.uid(); txt text := btrim(coalesce(p_body, '')); ok uuid[]; nid uuid; root public.ds_rec_notes; n int; r record; eid text; hr text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public._rn_can(p_scope, p_owner, p_profile) then raise exception 'not_allowed'; end if;
  if txt = '' or length(txt) > 500 then raise exception 'bad_body'; end if;
  if p_record is null or length(p_record) not between 1 and 180 then raise exception 'bad_record'; end if;
  select count(*) into n from public.ds_rec_notes where scope = p_scope and record_id = p_record and owner_id is not distinct from p_owner and profile_id is not distinct from p_profile;
  if n >= 200 then raise exception 'too_many'; end if;
  if p_parent is not null then
    select * into root from public.ds_rec_notes where id = p_parent and parent_id is null and scope = p_scope and record_id = p_record and owner_id is not distinct from p_owner and profile_id is not distinct from p_profile;
    if root.id is null then raise exception 'bad_parent'; end if;
  end if;
  select coalesce(array_agg(distinct m), '{}') into ok from unnest(coalesce(p_mentions, '{}'::uuid[])) m
   where m <> me and exists (select 1 from public._rn_people(p_scope, p_owner, p_profile) x where x.uid = m);
  insert into public.ds_rec_notes (scope, owner_id, profile_id, record_id, parent_id, author_id, body, mentions)
  values (p_scope, p_owner, p_profile, p_record, p_parent, me, txt, ok) returning id into nid;
  hr := case when p_href ~ '^/(semteo|ledger)/[A-Za-z0-9_?=&#:.%-]{0,200}$' then p_href else '/semteo/' end;
  -- 알림: 부른 사람 + (답글이면) 건을 연 사람 — 나 자신은 빼고
  for r in select distinct u from (select unnest(ok) u union select root.author_id where root.id is not null) z where u is not null and u <> me loop
    eid := 'recnote:' || nid || ':' || r.u;
    begin
      insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
      values (r.u, 'asset', 'event', left(public._ds_disp(me), 30) || case when r.u = any(ok) then ' 님이 회원님을 불렀습니다' else ' 님이 답글을 남겼습니다' end,
              left(txt, 80), hr, false, '공유 및 협업', eid, eid, me)
      on conflict do nothing;
    exception when others then null;
    end;
  end loop;
  return jsonb_build_object('id', nid, 'mentioned', coalesce(cardinality(ok), 0));
end $fn$;

-- 해결 · 다시 열기(첫 글만, 그 기록을 볼 수 있는 사람 누구나)
create or replace function public.ds_note_resolve(p_id uuid, p_done boolean, p_href text default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
declare me uuid := auth.uid(); t public.ds_rec_notes; eid text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into t from public.ds_rec_notes where id = p_id and parent_id is null;
  if t.id is null or not public._rn_can(t.scope, t.owner_id, t.profile_id) then raise exception 'not_allowed'; end if;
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

-- 내가 쓴 글 지우기(첫 글이면 답글도 함께)
create or replace function public.ds_note_delete(p_id uuid) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
declare me uuid := auth.uid(); n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  delete from public.ds_rec_notes where id = p_id and author_id = me;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n > 0);
end $fn$;

revoke all on function public.ds_note_people(text, uuid, uuid) from public, anon;
revoke all on function public.ds_note_list(text, uuid, uuid, text) from public, anon;
revoke all on function public.ds_note_counts(text, uuid, uuid) from public, anon;
revoke all on function public.ds_note_add(text, uuid, uuid, text, uuid, text, uuid[], text) from public, anon;
revoke all on function public.ds_note_resolve(uuid, boolean, text) from public, anon;
revoke all on function public.ds_note_delete(uuid) from public, anon;
grant execute on function public.ds_note_people(text, uuid, uuid) to authenticated;
grant execute on function public.ds_note_list(text, uuid, uuid, text) to authenticated;
grant execute on function public.ds_note_counts(text, uuid, uuid) to authenticated;
grant execute on function public.ds_note_add(text, uuid, uuid, text, uuid, text, uuid[], text) to authenticated;
grant execute on function public.ds_note_resolve(uuid, boolean, text) to authenticated;
grant execute on function public.ds_note_delete(uuid) to authenticated;
commit;
notify pgrst, 'reload schema';
select '1215 ok' as ok;
