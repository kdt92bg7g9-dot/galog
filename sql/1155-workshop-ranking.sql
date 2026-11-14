-- ============================================================
-- [1155] 공방 랭킹 — 아바타(공방) 기준 순위  (v3.25.0, 2026-11-14 대표 지시, 재실행 안전)
--   · 순위는 「공개한 공방」만 셉니다(공방을 열었고 이웃에게 공개한 분). 크레딧은 순위에 쓰지 않습니다.
--   · 종류: title_score(칭호 별 합계) · titles(칭호 수) · dex(도감 — 모은 꾸밈 수, 슈퍼어드민 전용 제외)
--           hearts(받은 하트) · visits(받은 방문) · followers(이웃) · attend(출석한 날)
--   · 보이는 것: 순위, 공방 이름, 별명, 대표 칭호, 아바타 모습, 그 숫자. 기록 수 자체는 보여 주지 않습니다.
--   · 표를 새로 만들지 않고, 이용자 데이터를 바꾸거나 지우지 않습니다(읽기 전용 함수 하나).
--   · 되돌리기: sql/1155-workshop-ranking-rollback.sql
-- ============================================================
create or replace function public._ds_ws_rank_v(p_uid uuid, p_kind text, p_cat jsonb, p_tcat jsonb, p_free int) returns int
language sql stable security definer set search_path = public, pg_temp as $$
  select case p_kind
    when 'title_score' then (select coalesce(sum((p_tcat -> o.k ->> 3)::int), 0) from public.ds_titles_owned o where o.user_id = p_uid and p_tcat ? o.k)::int
    when 'titles' then (select count(*) from public.ds_titles_owned o where o.user_id = p_uid and p_tcat ? o.k)::int
    when 'dex' then p_free + (select count(*) from public.ds_ws_owned w where w.user_id = p_uid and w.qty > 0
                              and coalesce((p_cat -> w.item ->> 1)::int, 1) <> 1 and coalesce((p_cat -> w.item ->> 0)::int, 0) > 0)::int
    when 'hearts' then (select count(*) from public.ds_ws_hearts h where h.owner_id = p_uid)::int
    when 'visits' then coalesce((select visits from public.ds_ws_profile x where x.user_id = p_uid), 0)
    when 'followers' then (select count(*) from public.ds_ws_neighbors n where n.target_user = p_uid)::int
    when 'attend' then (select count(*) from public.ds_ws_attend a where a.user_id = p_uid)::int
    else 0 end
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

revoke all on function public._ds_ws_rank_v(uuid, text, jsonb, jsonb, int) from public, anon, authenticated;
revoke all on function public.ds_ws_rank(text, int) from public, anon;
grant execute on function public.ds_ws_rank(text, int) to authenticated;
notify pgrst, 'reload schema';
select '1155 ok' as ok;
