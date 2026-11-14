-- [1150] 되돌리기 — 함수를 1148 판으로 되돌립니다. 받은 기본 세트 아이템과 starter 칸은 이용자 기록이라 지우지 않습니다.
--   (ds_ws_owned.src='starter' 줄이 남아 있으므로 src 검사 조건도 그대로 둡니다)
create or replace function public._ds_ws_cap(p_uid uuid, p_key text, p_admin boolean) returns integer
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare it jsonb := public._ds_ws_it(p_key); q int;
begin
  if it is null then return 0; end if;
  if (it->>1)::int = 1 then return case when p_admin then 4 else 0 end; end if;
  if (it->>0)::int = 0 then return 4; end if;
  select qty into q from public.ds_ws_owned where user_id = p_uid and item = p_key;
  return coalesce(q, 0);
end $$;

create or replace function public.ds_ws_me() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); adm boolean; p public.ds_ws_profile%rowtype; owned jsonb; gifts jsonb; gb int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  adm := coalesce(public.datasmith_is_super_admin(), false);
  select * into p from public.ds_ws_profile where user_id = me;
  select coalesce(jsonb_object_agg(item, qty), '{}'::jsonb) into owned from public.ds_ws_owned where user_id = me and qty > 0;
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'item', g.item, 'msg', g.msg, 'from', public._ds_ws_who(g.from_user), 'at', g.created_at) order by g.id), '[]'::jsonb)
    into gifts from (select * from public.ds_ws_gifts where to_user = me and seen_at is null order by id limit 20) g;
  select count(*) into gb from public.ds_ws_guestbook where user_id = me and not deleted;
  return jsonb_build_object('exists', p.user_id is not null, 'admin', adm, 'credits', public.ds_credit_bal(me), 'owned', owned, 'gifts', gifts, 'guest_n', gb,
    'nick', (select nickname from public.community_profiles where user_id = me),
    'profile', case when p.user_id is null then null else jsonb_build_object('pub', p.pub_id, 'name', p.name, 'theme', p.theme, 'mode', p.mode, 'is_public', p.is_public,
      'guest_on', p.guest_on, 'layout', p.layout, 'avatar', p.avatar, 'consent_ver', p.consent_ver) end);
end $$;

create or replace function public.ds_ws_save(p_layout jsonb, p_avatar jsonb, p_set jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); adm boolean; e jsonb; it jsonb; k text; x int; y int; r int; cnt jsonb := '{}'::jsonb; n int; pets int := 0; svc jsonb := '{}'::jsonb;
  ex boolean; nm text; th text; kk text; vv text; i int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  adm := coalesce(public.datasmith_is_super_admin(), false);
  select true into ex from public.ds_ws_profile where user_id = me and layout is not null;
  if not coalesce(ex, false) and coalesce(p_set->>'consent', '') = '' then return jsonb_build_object('ok', false, 'why', 'consent'); end if;
  if p_layout is null or octet_length(p_layout::text) > 16000 then return jsonb_build_object('ok', false, 'why', 'size'); end if;
  /* 바닥 49칸 */
  if jsonb_typeof(p_layout->'fl') <> 'array' or jsonb_array_length(p_layout->'fl') <> 49 then return jsonb_build_object('ok', false, 'why', 'floor'); end if;
  for e in select value from jsonb_array_elements(p_layout->'fl') loop
    k := e #>> '{}'; it := public._ds_ws_it(k);
    if it is null or it->>2 <> 'floor' or public._ds_ws_cap(me, k, adm) < 1 then return jsonb_build_object('ok', false, 'why', 'floor', 'item', k); end if;
  end loop;
  /* 놓은 물건 */
  if jsonb_typeof(p_layout->'it') <> 'array' or jsonb_array_length(p_layout->'it') > 60 then return jsonb_build_object('ok', false, 'why', 'items'); end if;
  for e in select value from jsonb_array_elements(p_layout->'it') loop
    if jsonb_typeof(e) <> 'array' or jsonb_array_length(e) <> 4 then return jsonb_build_object('ok', false, 'why', 'items'); end if;
    k := e->>0; x := (e->>1)::int; y := (e->>2)::int; r := (e->>3)::int; it := public._ds_ws_it(k);
    if it is null or it->>2 in ('floor','av') or x not between 0 and 6 or y not between 0 and 6 or r not between 0 and 3 then return jsonb_build_object('ok', false, 'why', 'items', 'item', k); end if;
    n := coalesce((cnt->>k)::int, 0) + 1; cnt := jsonb_set(cnt, array[k], to_jsonb(n));
    if n > public._ds_ws_cap(me, k, adm) then return jsonb_build_object('ok', false, 'why', 'not_owned', 'item', k); end if;
    if (it->>4)::int = 1 then pets := pets + 1; end if;
    if coalesce(it->>3, '0') <> '0' then svc := jsonb_set(svc, array[it->>3], to_jsonb(coalesce((svc->>(it->>3))::int, 0) + 1)); end if;
  end loop;
  if pets > 6 then return jsonb_build_object('ok', false, 'why', 'pets'); end if;
  foreach kk in array array['asset','pet','cv','workout','envelope','business'] loop
    if coalesce((svc->>kk)::int, 0) <> 1 then return jsonb_build_object('ok', false, 'why', 'svc', 'svc', kk); end if;
  end loop;
  /* 아바타 */
  if p_avatar is null or jsonb_typeof(p_avatar) <> 'object' then return jsonb_build_object('ok', false, 'why', 'avatar'); end if;
  for kk, vv in select key, value #>> '{}' from jsonb_each(p_avatar) loop
    if kk not in ('skin','hair','hairc','top','bot','shoe','apron','hat','acc') or vv !~ '^[a-z0-9_]{1,20}$' then return jsonb_build_object('ok', false, 'why', 'avatar'); end if;
    k := public._ds_ws_avkey(kk, vv); it := public._ds_ws_it(k);
    if it is null or public._ds_ws_cap(me, k, adm) < 1 then return jsonb_build_object('ok', false, 'why', 'not_owned', 'item', k); end if;
  end loop;
  nm := nullif(btrim(regexp_replace(coalesce(p_set->>'name', ''), '[[:cntrl:]<>]', '', 'g')), '');
  if nm is not null and char_length(nm) > 20 then nm := left(nm, 20); end if;
  th := p_set->>'theme'; if th is not null and th not in ('glass','ceramic','wood','leather','smith','textile','bake','coffee','garden','perfume','paper','jewel') then th := null; end if;
  insert into public.ds_ws_profile(user_id, name, theme, mode, is_public, guest_on, layout, avatar, consent_ver, consent_at, updated_at)
  values (me, nm, th, case when p_set->>'mode' = 'plain' then 'plain' else 'ws' end, coalesce((p_set->>'is_public')::boolean, true), coalesce((p_set->>'guest_on')::boolean, true),
          jsonb_build_object('v', 1, 'fl', p_layout->'fl', 'it', p_layout->'it'), p_avatar, nullif(p_set->>'consent', ''), case when coalesce(p_set->>'consent', '') <> '' then now() end, now())
  on conflict (user_id) do update set name = case when p_set ? 'name' then excluded.name else public.ds_ws_profile.name end, theme = coalesce(excluded.theme, public.ds_ws_profile.theme),
    mode = case when p_set ? 'mode' then excluded.mode else public.ds_ws_profile.mode end,
    is_public = case when p_set ? 'is_public' then excluded.is_public else public.ds_ws_profile.is_public end,
    guest_on = case when p_set ? 'guest_on' then excluded.guest_on else public.ds_ws_profile.guest_on end,
    layout = excluded.layout, avatar = excluded.avatar,
    consent_ver = coalesce(excluded.consent_ver, public.ds_ws_profile.consent_ver), consent_at = coalesce(excluded.consent_at, public.ds_ws_profile.consent_at), updated_at = now();
  return jsonb_build_object('ok', true, 'pub', (select pub_id from public.ds_ws_profile where user_id = me));
end $$;
