-- 1057 커뮤니티 글·댓글 수정 (본인 글만). 다시 실행해도 안전해요.
-- 되돌리기: sql/1057-community-edit-rollback.sql
begin;

alter table public.community_threads  add column if not exists edited_at timestamptz;
alter table public.community_comments add column if not exists edited_at timestamptz;

-- 글 모양에 '수정됨' 시각을 더해요 (1054의 함수에 edited_at 한 줄만 추가)
create or replace function public.community_hub_thread_json(t public.community_threads, me uuid)
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'id', t.id, 'category_id', t.category_id, 'category_name', c.name, 'body', t.body, 'created_at', t.created_at,
    'edited_at', t.edited_at,
    'author', jsonb_build_object('nickname', coalesce(p.nickname, '(알 수 없음)'), 'avatar_path', p.avatar_path),
    'comments', (select count(*) from public.community_comments m where m.thread_id = t.id and m.status = 'ok'),
    'likes', (select count(*) from public.community_likes l where l.thread_id = t.id),
    'liked', exists (select 1 from public.community_likes l where l.thread_id = t.id and l.user_id = me),
    'mine', t.user_id = me)
  from (select 1) x
  left join public.community_categories c on c.id = t.category_id
  left join public.community_profiles p on p.user_id = t.user_id
$$;
revoke all on function public.community_hub_thread_json(public.community_threads, uuid) from public, anon, authenticated;

create or replace function public.community_thread(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(true); t public.community_threads;
begin
  select * into t from public.community_threads where id = p_id and status = 'ok';
  if not found then raise exception 'NOT_FOUND'; end if;
  return public.community_hub_thread_json(t, me) || jsonb_build_object('comments', coalesce((
    select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'created_at', m.created_at, 'edited_at', m.edited_at,
             'author', jsonb_build_object('nickname', coalesce(p.nickname, '(알 수 없음)'), 'avatar_path', p.avatar_path),
             'mine', m.user_id = me) order by m.created_at, m.id)
    from public.community_comments m left join public.community_profiles p on p.user_id = m.user_id
    where m.thread_id = t.id and m.status = 'ok'), '[]'::jsonb));
end $$;

-- 내 글 수정 (분류는 그대로, 내용만)
create or replace function public.community_thread_edit(p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(true); b text := btrim(coalesce(p_body, '')); n int;
begin
  if public.cm_restricted(me) then raise exception 'RESTRICTED'; end if;
  if char_length(b) < 1 or char_length(b) > 1000 then raise exception 'BAD_BODY'; end if;
  b := public.community_hub_clean(b, 1000);
  update public.community_threads set body = b, edited_at = now() where id = p_id and user_id = me and status = 'ok';
  get diagnostics n = row_count;
  if n = 0 then raise exception 'NOT_FOUND'; end if;
end $$;

-- 내 댓글 수정
create or replace function public.community_comment_edit(p_id uuid, p_body text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := public.community_hub_uid(true); b text := btrim(coalesce(p_body, '')); n int;
begin
  if public.cm_restricted(me) then raise exception 'RESTRICTED'; end if;
  if char_length(b) < 1 or char_length(b) > 300 then raise exception 'BAD_BODY'; end if;
  b := public.community_hub_clean(b, 300);
  update public.community_comments set body = b, edited_at = now() where id = p_id and user_id = me and status = 'ok';
  get diagnostics n = row_count;
  if n = 0 then raise exception 'NOT_FOUND'; end if;
end $$;

revoke all on function public.community_thread_edit(uuid, text), public.community_comment_edit(uuid, text) from public, anon;
grant execute on function public.community_thread_edit(uuid, text), public.community_comment_edit(uuid, text) to authenticated;
commit;
