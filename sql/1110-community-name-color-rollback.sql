-- 1110 되돌리기: 작성자 색을 빼고 예전 모양으로. (name_color 칸은 색 이름뿐이라 지워도 글·프로필 내용은 그대로입니다)
create or replace function public.community_hub_thread_json(t community_threads, me uuid)
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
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
$function$;
create or replace function public.community_thread(p_id uuid)
 returns jsonb language plpgsql stable security definer set search_path to 'public', 'pg_temp'
as $function$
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
end $function$;
drop function if exists public.community_color_set(text);
alter table public.community_profiles drop constraint if exists community_profiles_name_color_chk;
alter table public.community_profiles drop column if exists name_color;
select '1110 rollback ok' as ok;
