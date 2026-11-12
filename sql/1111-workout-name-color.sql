-- 1111 Workout 커뮤니티: 닉네임에 그 사람의 「나의 색」 보이기
-- · wk_community 에 name_color 칸(12가지 색 이름 중 하나) 추가. 기존 기록·닉네임은 바꾸지 않습니다.
-- · 되돌리기: sql/1111-workout-name-color-rollback.sql
alter table public.wk_community add column if not exists name_color text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'wk_community_name_color_chk') then
    alter table public.wk_community add constraint wk_community_name_color_chk
      check (name_color is null or name_color in ('violet','iron','ivory','silver','gold','copper','rose','coral','jade','lime','sky','cobalt'));
  end if;
end $$;

create or replace function public.wk_color_set(p_color text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); c text := nullif(lower(trim(coalesce(p_color, ''))), '');
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if c is not null and c not in ('violet','iron','ivory','silver','gold','copper','rose','coral','jade','lime','sky','cobalt') then raise exception 'INVALID_COLOR'; end if;
  update public.wk_community set name_color = c where user_id = me and name_color is distinct from c;
end $$;

-- 화면에 보이는 닉네임들의 색을 한 번에 돌려줍니다(커뮤니티를 켠 사람의 닉네임 → 색 이름). 닉네임과 색 말고는 아무것도 돌려주지 않습니다.
create or replace function public.wk_colors(p_nicks text[])
returns jsonb language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_object_agg(c.nickname, c.name_color), '{}'::jsonb)
  from public.wk_community c
  where auth.uid() is not null and c.enabled and c.name_color is not null
    and lower(c.nickname) in (select lower(x) from unnest((coalesce(p_nicks, '{}'::text[]))[1:200]) x)
$$;
revoke all on function public.wk_color_set(text), public.wk_colors(text[]) from public, anon;
grant execute on function public.wk_color_set(text), public.wk_colors(text[]) to authenticated;
select '1111 ok' as ok;
