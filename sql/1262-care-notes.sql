-- [1262] 돌봄 기록 말풍선(메신저) — 반려동물 · 육아 · 부모님 (2026-11-28 대표 「말풍선 기능 반려동물 육아 부모님으로 확대 · 메신저처럼」)
--   · 지금 살림(book · biz · proj)에만 있던 기록 말풍선(public.ds_rec_notes)을 돌봄 기록에도 씁니다. 새 표는 만들지 않습니다.
--   · 범위(scope): 'pet' · 'baby' · 'parent'. owner_id = 그 기록의 주인(돌봄 기록을 만든 계정), record_id = 기록 번호.
--   · 볼 수 있는 사람: 주인 + 주인과 연결(ds_links 수락)되어 있고 주인이 그 서비스 함께 쓰기를 켠(ds_link_shares enabled) 사람.
--   · 육아 · 부모님은 건강에 관한 기록이라 함께 쓰기 시행일(육아 2026-12-20, 부모님 2026-12-28 — 한국 시간) 전에는 아무도 쓰지 못하게 서버에서 막습니다
--     (처리방침 12월 16일판 3-2 · 동의 3개 뒤에만 함께 쓰기와 같은 날).
--   · 알림 주소는 그 서비스 화면(/pet/ · /baby/ · /senior/ ?note=)만 허용합니다.
--   · 기존 기록 · 말풍선은 바꾸거나 지우지 않습니다. 재실행 안전. 되돌리기: 1262-care-notes-rollback.sql
begin;

alter table public.ds_rec_notes drop constraint if exists ds_rec_notes_scope_check;
alter table public.ds_rec_notes add constraint ds_rec_notes_scope_check check (scope in ('book', 'biz', 'proj', 'pet', 'baby', 'parent'));
alter table public.ds_rec_notes drop constraint if exists ds_rec_notes_check;
alter table public.ds_rec_notes add constraint ds_rec_notes_check check (
     (scope = 'book' and owner_id is not null and profile_id is null and proj_id is null)
  or (scope = 'biz' and profile_id is not null and owner_id is null and proj_id is null)
  or (scope = 'proj' and proj_id is not null and owner_id is null and profile_id is null)
  or (scope in ('pet', 'baby', 'parent') and owner_id is not null and profile_id is null and proj_id is null));

-- 돌봄 범위를 쓸 수 있는 날인지(육아 · 부모님은 시행일부터)
create or replace function public._rn_care_open(p_scope text) returns boolean
language sql stable as $fn$
  select case p_scope when 'pet' then true
                      when 'baby' then now() >= timestamptz '2026-12-20 00:00:00+09'
                      when 'parent' then now() >= timestamptz '2026-12-28 00:00:00+09'
                      else false end
$fn$;
revoke all on function public._rn_care_open(text) from public, anon, authenticated;

create or replace function public._rn_people(p_scope text, p_owner uuid, p_profile uuid) returns table(uid uuid)
language sql stable security definer set search_path to 'public', 'datasmith_asset', 'pg_temp' as $fn$
  select p_owner where p_scope = 'book' and p_owner is not null
  union select s.member_id from datasmith_asset.book_shares s where p_scope = 'book' and s.owner_id = p_owner
  union select b.user_id from public.biz_profiles b where p_scope = 'biz' and b.id = p_profile
  union select m.user_id from public.biz_members m where p_scope = 'biz' and m.profile_id = p_profile and m.user_id is not null
  union select p.user_id from public.ds_proj p where p_scope = 'proj' and p.id = p_profile
  union select m.user_id from public.ds_proj_members m where p_scope = 'proj' and m.proj_id = p_profile and m.status = 'on' and m.user_id is not null
  union select p_owner where p_scope in ('pet', 'baby', 'parent') and p_owner is not null and public._rn_care_open(p_scope)
  union select case when l.user_a = p_owner then l.user_b else l.user_a end
          from public.ds_links l join public.ds_link_shares s on s.link_id = l.id and s.owner_id = p_owner and s.service_key = p_scope and s.enabled
         where p_scope in ('pet', 'baby', 'parent') and p_owner is not null and public._rn_care_open(p_scope)
           and l.status = 'accepted' and (l.user_a = p_owner or l.user_b = p_owner)
$fn$;
revoke all on function public._rn_people(text, uuid, uuid) from public, anon, authenticated;

-- 글 남기기: 알림 주소 · 알림 묶음을 서비스에 맞춤(살림은 예전 그대로)
create or replace function public.ds_note_add(p_scope text, p_owner uuid, p_profile uuid, p_record text, p_parent uuid, p_body text, p_mentions uuid[], p_href text default null) returns jsonb
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
declare me uuid := auth.uid(); txt text := btrim(coalesce(p_body, '')); ok uuid[]; nid uuid; root public.ds_rec_notes; n int; r record; eid text; hr text; sv text;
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
  if p_scope in ('pet', 'baby', 'parent') then
    sv := 'pet';
    hr := case when p_href ~ ('^/' || case p_scope when 'pet' then 'pet' when 'baby' then 'baby' else 'senior' end || '/[A-Za-z0-9_?=&#:.%|-]{0,200}$') then p_href
               else '/' || case p_scope when 'pet' then 'pet' when 'baby' then 'baby' else 'senior' end || '/' end;
  else
    sv := 'asset';
    hr := case when p_href ~ '^/(semteo|ledger)/[A-Za-z0-9_?=&#:.%-]{0,200}$' then p_href else '/semteo/' end;
  end if;
  for r in select distinct u from (
      select unnest(ok) u
      union select root.author_id where root.id is not null
      union select p_owner where p_owner is not null and exists (select 1 from public._rn_people(p_scope, p_owner, p_profile) x where x.uid = p_owner)
    ) z where u is not null and u <> me loop
    eid := 'recnote:' || nid || ':' || r.u;
    begin
      insert into public.datasmith_notifications (user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key, actor_id)
      values (r.u, sv, 'event', left(public._ds_disp(me), 30) || case when r.u = any(ok) then ' 님이 회원님을 불렀습니다'
                                                                    when root.id is not null and r.u = root.author_id then ' 님이 답글을 남겼습니다'
                                                                    else ' 님이 회원님의 기록에 말풍선을 남겼습니다' end,
              left(txt, 80), hr, false, '공유 및 협업', eid, eid, me)
      on conflict do nothing;
    exception when others then null;
    end;
  end loop;
  return jsonb_build_object('id', nid, 'mentioned', coalesce(cardinality(ok), 0));
end $fn$;
revoke all on function public.ds_note_add(text, uuid, uuid, text, uuid, text, uuid[], text) from public, anon;
grant execute on function public.ds_note_add(text, uuid, uuid, text, uuid, text, uuid[], text) to authenticated;

commit;
