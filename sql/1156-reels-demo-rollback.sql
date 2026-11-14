-- [1156] 되돌리기 — 데모 표시·데모 함수를 지우고 둘러보기·랭킹을 1152·1155 모양으로 돌립니다.
--   데모 계정에 채운 공방·아이템·기록 진척은 그대로 남습니다(지우려면 대표 확인 후 계정을 탈퇴 처리).
--   먼저 이 파일을 실행한 뒤 sql/1155-workshop-ranking.sql 을 다시 실행하고, 둘러보기는 아래가 돌려놓습니다.
drop function if exists public.ds_demo_reset();
drop function if exists public.ds_demo_me();
drop function if exists public._ds_demo_seed(uuid[]);
drop function if exists public._ds_demo_layout(text);
create or replace function public.ds_ws_explore(p_limit integer default 24, p_sort text default 'new') returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x.j order by x.k1 desc, x.k2 desc), '[]'::jsonb) from (
    select jsonb_build_object('pub', t.pub_id, 'name', t.name, 'theme', t.theme, 'owner', public._ds_ws_who(t.user_id), 'layout', t.layout, 'avatar', t.avatar, 'at', t.updated_at, 'status', t.status, 'hearts', t.h, 'visits', t.visits) j,
           case when p_sort = 'hot' then t.h else 0 end k1, extract(epoch from t.updated_at) k2
      from (select w.*, (select count(*) from public.ds_ws_hearts h where h.owner_id = w.user_id) h from public.ds_ws_profile w
             where w.is_public and w.layout is not null and w.mode = 'ws' and auth.uid() is not null) t
     order by case when p_sort = 'hot' then t.h else 0 end desc, t.updated_at desc
     limit greatest(1, least(coalesce(p_limit, 24), 48))) x
$$;
create or replace function public.ds_ws_rank(p_kind text, p_limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); cat jsonb := public._ds_ws_cat(); tcat jsonb := public._ds_title_cat(); fr int; lim int := least(greatest(coalesce(p_limit, 50), 1), 100);
  top jsonb; mine jsonb; mp public.ds_ws_profile%rowtype; mv int; mr int; tot int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_kind not in ('title_score','titles','dex','hearts','visits','followers','attend') then return jsonb_build_object('ok', false, 'why', 'kind'); end if;
  select count(*) into fr from jsonb_each(cat) e where (e.value->>1)::int <> 1 and (e.value->>0)::int = 0;
  with b as (
    select p.user_id, p.pub_id, p.name, p.title, p.avatar, p.theme, p.created_at, public._ds_ws_rank_v(p.user_id, p_kind, cat, tcat, fr) v
      from public.ds_ws_profile p where p.is_public and p.layout is not null
  ), r as (select b.*, rank() over (order by v desc) rk, count(*) over () n from b where v > 0)
  select coalesce(jsonb_agg(jsonb_build_object('rank', rk, 'pub', pub_id, 'name', name, 'owner', public._ds_ws_who(user_id),
           'title', title, 'avatar', avatar, 'theme', theme, 'v', v, 'me', user_id = me) order by rk, created_at), '[]'::jsonb), max(n)
    into top, tot from (select * from r order by rk, created_at limit lim) r;
  select * into mp from public.ds_ws_profile where user_id = me;
  if mp.user_id is null or mp.layout is null then mine := jsonb_build_object('state', 'none');
  elsif not mp.is_public then mine := jsonb_build_object('state', 'private', 'v', public._ds_ws_rank_v(me, p_kind, cat, tcat, fr));
  else
    mv := public._ds_ws_rank_v(me, p_kind, cat, tcat, fr);
    if mv > 0 then
      select 1 + count(*) into mr from public.ds_ws_profile p where p.is_public and p.layout is not null and p.user_id <> me and public._ds_ws_rank_v(p.user_id, p_kind, cat, tcat, fr) > mv;
    end if;
    mine := jsonb_build_object('state', 'public', 'v', mv, 'rank', mr, 'pub', mp.pub_id, 'name', mp.name, 'owner', public._ds_ws_who(me), 'title', mp.title, 'avatar', mp.avatar);
  end if;
  return jsonb_build_object('ok', true, 'kind', p_kind, 'top', top, 'total', coalesce(tot, 0), 'mine', mine);
end $$;
drop function if exists public._ds_ws_demo(uuid);
drop table if exists public.ds_ws_demo;
alter table public.ds_ws_profile drop column if exists demo;
notify pgrst, 'reload schema';
select '1156 rollback ok' as ok;
