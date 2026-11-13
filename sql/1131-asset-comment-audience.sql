-- 1131 — Asset 줄별 코멘트: 「지정한 사람만」 보기 (2026-11-13 대표 지시)
--  · 필수(「지정한 사람만」 단추를 쓰려면). 그 전에도 「함께 보는 모두」 코멘트는 그대로 됩니다.
--  · 이용자 데이터는 바꾸거나 지우지 않습니다. 칸 1개(audience)를 더하고 함수 3개를 새로 씁니다. 예전 코멘트는 모두에게 그대로 보입니다(audience 비어 있음).
--  · audience 가 있으면: 쓴 사람과 그 안의 사람만 목록에서 보이고, 알림도 그 사람에게만 갑니다.
--  · 되돌리기: sql/1131-asset-comment-audience-rollback.sql
alter table datasmith_asset.asset_comments add column if not exists audience uuid[];

drop function if exists datasmith_asset.comments_add_field(text, text, text, uuid[]);
create or replace function datasmith_asset.comments_add_field(p_record_id text, p_field text, p_body text, p_mentions uuid[], p_only boolean default false)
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
  select coalesce(array_agg(distinct m), '{}') into ok
    from unnest(coalesce(p_mentions, '{}'::uuid[])) m
   where m <> who and (m = own or exists (select 1 from datasmith_asset.shared_items s
          where s.owner_id = own and s.record_id = rid and s.member_id = m and (s.share_asset or s.share_fixed_cost)));
  if coalesce(p_only, false) and coalesce(cardinality(ok), 0) = 0 then raise exception 'comment audience required'; end if;
  insert into datasmith_asset.asset_comments (owner_id, record_id, body, author_id, field_key, mentions, audience)
    values (own, rid, txt, who, fld, ok, case when coalesce(p_only, false) then ok else null end) returning id into new_id;
  return jsonb_build_object('id', new_id, 'mentioned', coalesce(cardinality(ok), 0), 'only', coalesce(p_only, false));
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
      'pinned', c.pinned, 'field_key', c.field_key, 'mentions', to_jsonb(c.mentions), 'audience', to_jsonb(c.audience),
      'created_at', c.created_at, 'updated_at', c.updated_at) order by c.pinned desc, c.created_at desc)
    from datasmith_asset.asset_comments c left join auth.users u on u.id = c.author_id
    where c.owner_id = own and c.record_id = btrim(p_record_id)
      and (c.audience is null or c.author_id = who or who = any(c.audience))   -- 지정한 사람만 보는 코멘트
  ), '[]'::jsonb);
end $fn$;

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
    and (NEW.audience is null or p.uid = any(NEW.audience))
  on conflict (recipient_id, comment_id) do nothing;

  if has_m then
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

revoke all on function datasmith_asset.comments_add_field(text, text, text, uuid[], boolean) from public, anon;
grant execute on function datasmith_asset.comments_add_field(text, text, text, uuid[], boolean) to authenticated;
notify pgrst, 'reload schema';
select '1131 ok' as ok;
