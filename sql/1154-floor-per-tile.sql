-- ============================================================
-- [1154] 공방 바닥을 한 칸마다 크레딧으로  (v3.23.0, 2026-11-14 대표 지시: 「타일들도 갯수에 따라 크레딧 차감, 모든 아이템 마찬가지」, 재실행 안전)
--   · 먼저 sql/1148-workshop-catalog.sql(다시 만든 판: 바닥 값이 한 칸 값으로 바뀜, 예전의 1/10)을 실행합니다.
--   · 바닥은 깐 칸 수만큼 가지고 있어야 저장됩니다(무료 바닥·운영자 바닥은 제한 없음). 한 번에 49칸까지, 모두 999칸까지 구매.
--   · 다른 물건은 지금처럼 놓은 개수만큼 가지고 있어야 하며, 한 번에 10개까지 구매.
--   · 이번 변경 전에 바닥을 산 분(예전 값으로 한 종류를 통째로 산 분)은 그 바닥을 48칸 더 가진 것으로 셉니다(ds_ws_floor_legacy — 새 표에 적기만 하고 가진 수는 바꾸지 않음).
--   · 처음 고른 추구미 기본 세트의 바닥은 49칸씩 드립니다.
--   · 이용자 데이터를 바꾸거나 지우지 않습니다. 되돌리기: sql/1154-floor-per-tile-rollback.sql
-- ============================================================
create table if not exists public.ds_ws_floor_legacy (
  user_id uuid not null references auth.users(id) on delete cascade,
  item text not null,
  primary key (user_id, item)
);
alter table public.ds_ws_floor_legacy enable row level security;
revoke all on public.ds_ws_floor_legacy from anon, authenticated;
insert into public.ds_ws_floor_legacy(user_id, item)
  select user_id, item from public.ds_ws_owned where item like 'fl\_%' and qty > 0 and updated_at < '2026-11-14 07:58:00+00' on conflict do nothing;

create or replace function public._ds_ws_cap(p_uid uuid, p_key text, p_admin boolean) returns integer
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare it jsonb := public._ds_ws_it(p_key); q int; fl boolean;
begin
  if it is null then return 0; end if;
  fl := it->>2 = 'floor';
  if (it->>1)::int = 1 then return case when not p_admin then 0 when fl then 99 else 4 end; end if;
  if (it->>0)::int = 0 then return case when fl then 99 else 4 end; end if;
  select qty into q from public.ds_ws_owned where user_id = p_uid and item = p_key;
  q := coalesce(q, 0);
  if fl and q > 0 and exists (select 1 from public.ds_ws_floor_legacy where user_id = p_uid and item = p_key) then q := q + 48; end if;
  /* 추구미 기본 세트를 처음 받는 저장 중: 바닥은 49칸, 그 밖은 1개로 셈 */
  if p_key = any(string_to_array(coalesce(current_setting('ds.ws_kit', true), ''), ',')) then q := greatest(q, case when fl then 49 else 1 end); end if;
  return q;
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
  for k, n in select value #>> '{}', count(*)::int from jsonb_array_elements(p_layout->'fl') group by 1 loop
    it := public._ds_ws_it(k);
    if it is null or it->>2 <> 'floor' or public._ds_ws_cap(me, k, adm) < n then return jsonb_build_object('ok', false, 'why', 'floor', 'item', k, 'need', n); end if;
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
    insert into public.ds_ws_owned(user_id, item, qty, src) select me, kt.v, case when kt.v like 'fl\_%' then 49 else 1 end, 'starter' from unnest(public._ds_ws_kit(kth)) as kt(v)
    on conflict (user_id, item) do update set qty = greatest(public.ds_ws_owned.qty, excluded.qty), updated_at = now();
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

create or replace function public.ds_ws_buy(p_item text, p_qty integer default 1) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); it jsonb := public._ds_ws_it(p_item); q int := greatest(1, least(coalesce(p_qty, 1), case when public._ds_ws_it(p_item)->>2 = 'floor' then 49 else 10 end)); cost bigint; bal bigint; have int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if it is null or (it->>1)::int = 1 then return jsonb_build_object('ok', false, 'why', 'item'); end if;
  if (it->>0)::int = 0 then return jsonb_build_object('ok', false, 'why', 'free'); end if;
  perform pg_advisory_xact_lock(hashtext('ds_ws_buy:' || me::text));
  select qty into have from public.ds_ws_owned where user_id = me and item = p_item;
  if it->>2 in ('av','svc') then q := 1; if coalesce(have, 0) >= 1 then return jsonb_build_object('ok', false, 'why', 'already'); end if; end if;
  if coalesce(have, 0) + q > (case when it->>2 = 'floor' then 999 else 20 end) then return jsonb_build_object('ok', false, 'why', 'max'); end if;
  cost := (it->>0)::bigint * q; bal := public.ds_credit_bal(me);
  if bal < cost then return jsonb_build_object('ok', false, 'why', 'credits', 'need', cost, 'bal', bal); end if;
  insert into public.ds_credit_ledger(user_id, amount, kind, note, created_by) values (me, -cost, 'spend_ws', '공방 아이템 ' || p_item || ' ×' || q, me);
  insert into public.ds_ws_owned(user_id, item, qty, src) values (me, p_item, q, 'buy')
  on conflict (user_id, item) do update set qty = public.ds_ws_owned.qty + q, updated_at = now();
  return jsonb_build_object('ok', true, 'bal', public.ds_credit_bal(me), 'qty', coalesce(have, 0) + q + case when it->>2 = 'floor' and exists (select 1 from public.ds_ws_floor_legacy l where l.user_id = me and l.item = p_item) then 48 else 0 end, 'added', q);
end $$;

create or replace function public.ds_ws_me() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); adm boolean; p public.ds_ws_profile%rowtype; owned jsonb; gifts jsonb; gb int; st int := 0; d date := (now() at time zone 'Asia/Seoul')::date;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  adm := coalesce(public.datasmith_is_super_admin(), false);
  select * into p from public.ds_ws_profile where user_id = me;
  select coalesce(jsonb_object_agg(o.item, o.qty + case when l.item is not null then 48 else 0 end), '{}'::jsonb) into owned from public.ds_ws_owned o left join public.ds_ws_floor_legacy l on l.user_id = o.user_id and l.item = o.item where o.user_id = me and o.qty > 0;
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'item', g.item, 'msg', g.msg, 'from', public._ds_ws_who(g.from_user), 'at', g.created_at) order by g.id), '[]'::jsonb)
    into gifts from (select * from public.ds_ws_gifts where to_user = me and seen_at is null order by id limit 20) g;
  select count(*) into gb from public.ds_ws_guestbook where user_id = me and not deleted;
  if not exists (select 1 from public.ds_ws_attend where user_id = me and day = d) then d := d - 1; end if;
  while exists (select 1 from public.ds_ws_attend where user_id = me and day = d) and st < 400 loop st := st + 1; d := d - 1; end loop;
  return jsonb_build_object('exists', p.user_id is not null, 'admin', adm, 'credits', public.ds_credit_bal(me), 'owned', owned, 'gifts', gifts, 'guest_n', gb,
    'nick', (select nickname from public.community_profiles where user_id = me),
    'attended', exists (select 1 from public.ds_ws_attend where user_id = me and day = (now() at time zone 'Asia/Seoul')::date), 'att_streak', st,
    'social', case when p.user_id is null then null else public._ds_ws_social(me, me) end,
    'profile', case when p.user_id is null then null else jsonb_build_object('pub', p.pub_id, 'name', p.name, 'theme', p.theme, 'mode', p.mode, 'is_public', p.is_public,
      'guest_on', p.guest_on, 'layout', p.layout, 'avatar', p.avatar, 'consent_ver', p.consent_ver, 'starter', p.starter, 'status', p.status) end);
end $$;
revoke all on function public._ds_ws_cap(uuid, text, boolean) from public, anon, authenticated;
notify pgrst, 'reload schema';
select '1154 ok' as ok;
