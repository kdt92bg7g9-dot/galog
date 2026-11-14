-- ============================================================
-- [1150] 공방 — 추구미마다 다른 처음 모습(기본 세트 1인 1회)  (v3.19.2, 2026-11-14 대표 지시)
--   · 먼저 sql/1148-workshop-catalog.sql(다시 만든 판: _ds_ws_kit 함수 포함)을 실행합니다.
--   · ds_ws_profile.starter(받은 기본 세트의 추구미) 칸 추가, ds_ws_owned.src 에 'starter' 추가.
--   · 저장 검사 중에만 기본 세트를 가진 것으로 보고, 저장이 성공했을 때만 실제로 넣어 줍니다(실패하면 아무것도 안 줌 → 여러 번 받기 불가).
--   · 이용자 기록은 바꾸거나 지우지 않습니다(칸 추가·함수 교체만). 재실행 안전.
--   · 되돌리기: sql/1150-workshop-starter-rollback.sql
-- ============================================================
alter table public.ds_ws_profile add column if not exists starter text;
alter table public.ds_ws_owned drop constraint if exists ds_ws_owned_src_check;
alter table public.ds_ws_owned add constraint ds_ws_owned_src_check check (src in ('buy','gift','admin','starter'));

create or replace function public._ds_ws_cap(p_uid uuid, p_key text, p_admin boolean) returns integer
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare it jsonb := public._ds_ws_it(p_key); q int;
begin
  if it is null then return 0; end if;
  if (it->>1)::int = 1 then return case when p_admin then 4 else 0 end; end if;
  if (it->>0)::int = 0 then return 4; end if;
  select qty into q from public.ds_ws_owned where user_id = p_uid and item = p_key;
  /* 공방을 처음 열거나 추구미를 처음 정하는 저장 중에는, 그 추구미 기본 세트를 1개씩 가진 것으로 봅니다(저장이 끝나면 실제로 넣어 줌) */
  if coalesce(q, 0) < 1 and p_key = any(string_to_array(coalesce(current_setting('ds.ws_kit', true), ''), ',')) then return 1; end if;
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
      'guest_on', p.guest_on, 'layout', p.layout, 'avatar', p.avatar, 'consent_ver', p.consent_ver, 'starter', p.starter) end);
end $$;

create or replace function public.ds_ws_save(p_layout jsonb, p_avatar jsonb, p_set jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); adm boolean; e jsonb; it jsonb; k text; x int; y int; r int; cnt jsonb := '{}'::jsonb; n int; pets int := 0; svc jsonb := '{}'::jsonb;
  ex boolean; nm text; th text; kk text; vv text; i int; kth text; st text; hasp boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  adm := coalesce(public.datasmith_is_super_admin(), false);
  /* 추구미 기본 세트: 아직 받지 않았고, 이번 저장에 추구미가 있으면 → 이번 검사 동안 가진 것으로 보고, 저장이 성공하면 넣어 줌(1인 1회) */
  select true, starter into hasp, st from public.ds_ws_profile where user_id = me;
  kth := p_set->>'theme';
  if kth is null or kth not in ('glass','ceramic','wood','leather','smith','textile','bake','coffee','garden','perfume','paper','jewel') or st is not null then kth := null; end if;
  perform set_config('ds.ws_kit', case when kth is null then '' else array_to_string(public._ds_ws_kit(kth), ',') end, true);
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
  perform set_config('ds.ws_kit', '', true);
  if kth is not null then
    insert into public.ds_ws_owned(user_id, item, qty, src) select me, kt.v, 1, 'starter' from unnest(public._ds_ws_kit(kth)) as kt(v)
    on conflict (user_id, item) do update set qty = greatest(public.ds_ws_owned.qty, 1), updated_at = now();
  end if;
  insert into public.ds_ws_profile(user_id, name, theme, mode, is_public, guest_on, layout, avatar, consent_ver, consent_at, updated_at)
  values (me, nm, th, case when p_set->>'mode' = 'plain' then 'plain' else 'ws' end, coalesce((p_set->>'is_public')::boolean, true), coalesce((p_set->>'guest_on')::boolean, true),
          jsonb_build_object('v', 1, 'fl', p_layout->'fl', 'it', p_layout->'it'), p_avatar, nullif(p_set->>'consent', ''), case when coalesce(p_set->>'consent', '') <> '' then now() end, now())
  on conflict (user_id) do update set name = case when p_set ? 'name' then excluded.name else public.ds_ws_profile.name end, theme = coalesce(excluded.theme, public.ds_ws_profile.theme),
    mode = case when p_set ? 'mode' then excluded.mode else public.ds_ws_profile.mode end,
    is_public = case when p_set ? 'is_public' then excluded.is_public else public.ds_ws_profile.is_public end,
    guest_on = case when p_set ? 'guest_on' then excluded.guest_on else public.ds_ws_profile.guest_on end,
    layout = excluded.layout, avatar = excluded.avatar,
    consent_ver = coalesce(excluded.consent_ver, public.ds_ws_profile.consent_ver), consent_at = coalesce(excluded.consent_at, public.ds_ws_profile.consent_at), updated_at = now();
  if kth is not null then update public.ds_ws_profile set starter = kth where user_id = me and starter is null; end if;
  return jsonb_build_object('ok', true, 'pub', (select pub_id from public.ds_ws_profile where user_id = me));
end $$;
revoke all on function public._ds_ws_cap(uuid, text, boolean) from public, anon, authenticated;
