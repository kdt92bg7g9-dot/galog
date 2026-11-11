-- 1110 커뮤니티: 글·댓글 작성자 이름에 그 사람의 「나의 색」 보이기
-- · community_profiles 에 name_color 칸 추가(12가지 색 이름 중 하나, 없으면 비움). 기존 글·프로필 내용은 바꾸지 않습니다.
-- · 되돌리기: sql/1110-community-name-color-rollback.sql
alter table public.community_profiles add column if not exists name_color text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'community_profiles_name_color_chk') then
    alter table public.community_profiles add constraint community_profiles_name_color_chk
      check (name_color is null or name_color in ('violet','iron','ivory','silver','gold','copper','rose','coral','jade','lime','sky','cobalt'));
  end if;
end $$;

-- 내 색을 내 커뮤니티 프로필에 맞춰 둡니다(프로필이 없으면 아무 일도 하지 않음).
create or replace function public.community_color_set(p_color text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); c text := nullif(lower(trim(coalesce(p_color, ''))), '');
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if c is not null and c not in ('violet','iron','ivory','silver','gold','copper','rose','coral','jade','lime','sky','cobalt') then raise exception 'INVALID_COLOR'; end if;
  update public.community_profiles set name_color = c where user_id = me and name_color is distinct from c;
end $$;
revoke all on function public.community_color_set(text) from public, anon;
grant execute on function public.community_color_set(text) to authenticated;

create or replace function public.community_hub_thread_json(t community_threads, me uuid)
 returns jsonb language sql stable security definer set search_path to 'public', 'pg_temp'
as $function$
  select jsonb_build_object(
    'id', t.id, 'category_id', t.category_id, 'category_name', c.name, 'body', t.body, 'created_at', t.created_at,
    'edited_at', t.edited_at,
    'author', jsonb_build_object('nickname', coalesce(p.nickname, '(알 수 없음)'), 'avatar_path', p.avatar_path, 'name_color', p.name_color),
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
             'author', jsonb_build_object('nickname', coalesce(p.nickname, '(알 수 없음)'), 'avatar_path', p.avatar_path, 'name_color', p.name_color),
             'mine', m.user_id = me) order by m.created_at, m.id)
    from public.community_comments m left join public.community_profiles p on p.user_id = m.user_id
    where m.thread_id = t.id and m.status = 'ok'), '[]'::jsonb));
end $function$;
select '1110 ok' as ok;
