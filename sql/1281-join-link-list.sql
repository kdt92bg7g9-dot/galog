-- 1281 보낸 초대 링크 보기 · 하나씩 끊기 (2026-11-29 대표 「내가 보낸 초대 링크 내역은 어디서」 · 「ㄱㄱㄱ」)
-- · 새 표 없음. biz_join_links(sql/1268 · 1272)를 만든 사람(가계부 주인)이 읽고, 링크 하나를 끊는 함수 둘만 더합니다.
-- · 링크 주소는 서버에 암호처럼 바꿔(해시) 두므로 다시 보여 줄 수 없습니다 — 만든 날 · 끝나는 날 · 쓴 횟수 · 권한만 보여 줍니다.
-- · 이용자 기록을 바꾸지 않습니다(끊기는 revoked_at 만 적음 — 이미 참여한 구성원은 그대로).
-- 되돌리기: sql/1281-join-link-list-rollback.sql

create or replace function public.biz_join_links_mine(p_profile uuid) returns jsonb
language plpgsql stable security definer set search_path to 'public' as $f$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'at', l.created_at, 'until', l.expires_at, 'uses', coalesce(l.uses, 0),
                           'perms', l.perms, 'also', l.also, 'live', (l.revoked_at is null and l.expires_at > now()), 'revoked', l.revoked_at is not null)
                         order by l.created_at desc)
                    from (select * from public.biz_join_links where profile_id = p_profile order by created_at desc limit 30) l), '[]'::jsonb);
end $f$;

create or replace function public.biz_join_link_revoke_one(p_id uuid) returns boolean
language plpgsql security definer set search_path to 'public' as $f$
declare me uuid := auth.uid(); pid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select profile_id into pid from public.biz_join_links where id = p_id;
  if pid is null then return false; end if;
  if public.biz_owner_of(pid) is distinct from me then raise exception 'NOT_MASTER'; end if;
  update public.biz_join_links set revoked_at = now() where id = p_id and revoked_at is null;
  return found;
end $f$;

revoke all on function public.biz_join_links_mine(uuid), public.biz_join_link_revoke_one(uuid) from public, anon;
grant execute on function public.biz_join_links_mine(uuid), public.biz_join_link_revoke_one(uuid) to authenticated;
