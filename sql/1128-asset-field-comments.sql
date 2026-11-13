-- 1128 — Asset: 항목 줄(예: 「매달 이자」)마다 코멘트 + @부르기 (2026-11-13 대표 지시)
--  · 필수. 화면(v3.15.7)은 이 파일이 적용되기 전에는 예전 코멘트 화면을 그대로 보여 줍니다.
--  · 이용자 데이터는 바꾸거나 지우지 않습니다. 칸 2개(field_key, mentions)를 더하고 함수만 새로 씁니다. 예전 코멘트는 그대로 남습니다.
--  · 부를 수 있는 사람: 그 항목의 주인 + 그 항목을 함께 보기로 한 사람만(서버에서 다시 검사).
--  · 되돌리기: sql/1128-asset-field-comments-rollback.sql
alter table datasmith_asset.asset_comments add column if not exists field_key text;
alter table datasmith_asset.asset_comments add column if not exists mentions uuid[] not null default '{}';
alter table datasmith_asset.comment_notifications add column if not exists field_key text;
alter table datasmith_asset.comment_notifications add column if not exists mentioned boolean not null default false;

insert into public.datasmith_notif_events (service, category, event_key, label)
select v.* from (values ('asset', '공유 및 협업', 'comment.mention', '항목 코멘트에서 나를 부름(@이름)')) v(service, category, event_key, label)
where not exists (select 1 from public.datasmith_notif_events e where e.service = v.service and e.event_key = v.event_key);

-- 이 항목에서 부를 수 있는 사람(주인 + 함께 보는 사람)
create or replace function datasmith_asset.comments_people(p_record_id text)
returns jsonb language plpgsql stable security definer set search_path to 'datasmith_asset', 'public', 'auth' as $fn$
declare who uuid := auth.uid(); own uuid;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  own := datasmith_asset.comments_owner_of(p_record_id);
  if own is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.uid, 'me', r.uid = who, 'label',
        coalesce(nullif(btrim(coalesce(u.raw_user_meta_data->>'display_name', u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name', '')), ''),
                 nullif(split_part(coalesce(u.email, ''), '@', 1), ''), '회원')) order by (r.uid = who) desc)
    from (
      select own as uid
      union
      select s.member_id from datasmith_asset.shared_items s
       where s.owner_id = own and s.record_id = btrim(p_record_id) and (s.share_asset or s.share_fixed_cost)
    ) r left join auth.users u on u.id = r.uid where r.uid is not null
  ), '[]'::jsonb);
end $fn$;

create or replace function datasmith_asset.comments_add_field(p_record_id text, p_field text, p_body text, p_mentions uuid[])
returns jsonb language plpgsql security definer set search_path to 'datasmith_asset', 'public', 'auth' as $fn$
declare who uuid := auth.uid(); own uuid; txt text := btrim(coalesce(p_body, '')); fld text := nullif(left(btrim(coalesce(p_field, '')), 60), '');
  rid text := btrim(coalesce(p_record_id, '')); new_id uuid; n int; ok uuid[];
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  own := datasmith_asset.comments_owner_of(rid);
  if own is null then raise exception 'this item is not shared with you' using errcode = '42501'; end if;
  if txt = '' then raise exception 'comment body required'; end if;
  if length(txt) > 500 then raise exception 'comment too long'; end if;
  select count(*) into n from datasmith_asset.asset_comments where owner_id = own and record_id = rid;
  if n >= 200 then raise exception 'too many comments'; end if;
  -- 부른 사람은 「이 항목을 함께 보는 사람」 안에서만 남깁니다(나 자신은 뺌)
  select coalesce(array_agg(distinct m), '{}') into ok
    from unnest(coalesce(p_mentions, '{}'::uuid[])) m
   where m <> who and (m = own or exists (select 1 from datasmith_asset.shared_items s
          where s.owner_id = own and s.record_id = rid and s.member_id = m and (s.share_asset or s.share_fixed_cost)));
  insert into datasmith_asset.asset_comments (owner_id, record_id, body, author_id, field_key, mentions)
    values (own, rid, txt, who, fld, ok) returning id into new_id;
  return jsonb_build_object('id', new_id, 'mentioned', coalesce(cardinality(ok), 0));
end $fn$;

create or replace function datasmith_asset.comments_list(p_record_id text)
returns jsonb language plpgsql security definer set search_path to 'datasmith_asset', 'public', 'auth' as $fn$
declare who uuid := auth.uid(); own uuid;
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  own := datasmith_asset.comments_owner_of(p_record_id);
  if own is null then return '[]'::jsonb; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'record_id', c.record_id, 'body', c.body, 'author_id', c.author_id,
      'author_email', lower(coalesce(u.email, '')), 'author_label', public._ds_disp(c.author_id),
      'pinned', c.pinned, 'field_key', c.field_key, 'mentions', to_jsonb(c.mentions),
      'created_at', c.created_at, 'updated_at', c.updated_at) order by c.pinned desc, c.created_at desc)
    from datasmith_asset.asset_comments c left join auth.users u on u.id = c.author_id
    where c.owner_id = own and c.record_id = btrim(p_record_id)
  ), '[]'::jsonb);
end $fn$;

-- 코멘트가 달리면: 부른 사람이 있으면 그 사람에게만, 없으면 예전처럼 함께 보는 모두에게(쓴 사람 제외)
create or replace function datasmith_asset.comment_fanout() returns trigger
language plpgsql security definer set search_path to 'datasmith_asset', 'public', 'auth' as $fn$
declare mail text; has_m boolean := coalesce(cardinality(NEW.mentions), 0) > 0; r record; fenc text; href text; eid text;
begin
  select lower(coalesce(email, '')) into mail from auth.users where id = NEW.author_id;
  insert into datasmith_asset.comment_notifications
    (recipient_id, comment_id, owner_id, record_id, author_id, author_email, body_preview, field_key, mentioned)
  select p.uid, NEW.id, NEW.owner_id, NEW.record_id, NEW.author_id, mail, left(NEW.body, 120), NEW.field_key, has_m
  from (
    select NEW.owner_id as uid
    union
    select s.member_id from datasmith_asset.shared_items s
     where s.owner_id = NEW.owner_id and s.record_id = NEW.record_id and (s.share_asset or s.share_fixed_cost)
  ) p
  where p.uid is not null and p.uid <> NEW.author_id and (not has_m or p.uid = any(NEW.mentions))
  on conflict (recipient_id, comment_id) do nothing;

  if has_m then   -- 부른 사람에게는 DATASMITH 알림 센터(와 켜 둔 브라우저 알림)에도 알립니다. 실패해도 코멘트 저장은 막지 않습니다.
    begin
      fenc := replace(replace(replace(replace(coalesce(NEW.field_key, ''), '%', '%25'), '&', '%26'), '#', '%23'), ' ', '%20');
      for r in select distinct m as uid from unnest(NEW.mentions) m where m <> NEW.author_id loop
        href := case when r.uid = NEW.owner_id then '/asset/assets/view/?id=' || NEW.record_id || '#fc=' || fenc
                     else '/asset/shared/#rec=' || NEW.record_id || '&fc=' || fenc end;
        eid := 'comment.mention:' || NEW.id || ':' || r.uid;
        insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
        values (r.uid, 'asset', 'event', left(public._ds_disp(NEW.author_id), 30) || ' 님이 코멘트에서 회원님을 불렀습니다',
                coalesce('「' || NEW.field_key || '」 ', '') || left(NEW.body, 80), href, false, '공유 및 협업', eid, eid)
        on conflict do nothing;
      end loop;
    exception when others then null;
    end;
  end if;
  return NEW;
end $fn$;

create or replace function datasmith_asset.comments_unread()
returns jsonb language plpgsql security definer set search_path to 'datasmith_asset', 'public', 'auth' as $fn$
declare who uuid := auth.uid();
begin
  if who is null then raise exception 'authentication required' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', n.id, 'comment_id', n.comment_id, 'record_id', n.record_id, 'author_id', n.author_id,
      'author_email', n.author_email, 'body_preview', n.body_preview, 'field_key', n.field_key,
      'mentioned', n.mentioned, 'owner_id', n.owner_id, 'created_at', n.created_at) order by n.created_at desc)
    from datasmith_asset.comment_notifications n
    where n.recipient_id = who and n.read_at is null
  ), '[]'::jsonb);
end $fn$;

revoke all on function datasmith_asset.comments_people(text) from public, anon;
revoke all on function datasmith_asset.comments_add_field(text, text, text, uuid[]) from public, anon;
grant execute on function datasmith_asset.comments_people(text) to authenticated;
grant execute on function datasmith_asset.comments_add_field(text, text, text, uuid[]) to authenticated;
notify pgrst, 'reload schema';
select '1128 ok' as ok;
