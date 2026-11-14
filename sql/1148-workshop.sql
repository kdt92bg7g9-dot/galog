-- ============================================================
-- [1148] DATASMITH 공방(아바타 홈) — 내 공방 · 보유 아이템 · 크레딧으로 사기 · 선물 · 방명록 · 놀러 가기 (재실행 안전)
--   선행: 1084(크레딧), 1125(크레딧 쓰기 종류), 1054(커뮤니티 별명), 1148-workshop-catalog.sql(아이템 값표 _ds_ws_cat)
--   ■ 새 표 4개(RLS 켬, 직접 읽기·쓰기 없음 — 아래 함수로만)
--     ds_ws_profile  : 공방 이름·추구미·홈 화면 방식(공방/간단)·공개 여부·방명록 받기·배치·아바타
--     ds_ws_owned    : 산·받은 아이템(개수)
--     ds_ws_guestbook: 방명록(공방 주인 user_id, 쓴 사람 author_id)
--     ds_ws_gifts    : 선물 기록(from_user → to_user)
--   ■ 크레딧: 기존 장부(ds_credit_ledger)에 「spend_ws」(사기)·「spend_ws_gift」(선물) 줄을 더합니다. 크레딧은 무상 적립분이며 돈으로 사고팔지 않습니다.
--   ■ 슈퍼어드민 전용 아이템(값표 a=1)은 datasmith_is_super_admin() 인 계정만 갖고 쓸 수 있습니다. 사거나 선물할 수 없습니다.
--   ■ 기존 데이터·함수는 바꾸지 않습니다(크레딧 장부의 종류 목록에 두 가지를 더하는 것만). 되돌리기: 1148-workshop-rollback.sql
-- ============================================================
do $$ begin
  if to_regprocedure('public.datasmith_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(datasmith_is_super_admin)가 필요합니다.'; end if;
  if to_regprocedure('public.ds_credit_bal(uuid)') is null then raise exception '먼저 sql/1084(크레딧)가 필요합니다.'; end if;
  if to_regprocedure('public._ds_ws_cat()') is null then raise exception '먼저 sql/1148-workshop-catalog.sql 을 실행하세요.'; end if;
end $$;

create table if not exists public.ds_ws_profile (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pub_id uuid not null unique default gen_random_uuid(),
  name text check (name is null or char_length(name) between 1 and 20),
  theme text,
  mode text not null default 'ws' check (mode in ('ws','plain')),
  is_public boolean not null default true,
  guest_on boolean not null default true,
  layout jsonb,
  avatar jsonb,
  consent_ver text,
  consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.ds_ws_owned (
  user_id uuid not null references auth.users(id) on delete cascade,
  item text not null,
  qty integer not null default 1 check (qty between 0 and 999),
  src text not null default 'buy' check (src in ('buy','gift','admin')),
  updated_at timestamptz not null default now(),
  primary key (user_id, item)
);
create table if not exists public.ds_ws_guestbook (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 200),
  created_at timestamptz not null default now(),
  deleted boolean not null default false
);
create index if not exists ds_ws_guestbook_owner on public.ds_ws_guestbook (user_id, id desc);
create index if not exists ds_ws_guestbook_author on public.ds_ws_guestbook (author_id, created_at);
create table if not exists public.ds_ws_gifts (
  id bigserial primary key,
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  item text not null,
  msg text check (msg is null or char_length(msg) <= 60),
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists ds_ws_gifts_to on public.ds_ws_gifts (to_user, seen_at);
create index if not exists ds_ws_gifts_from on public.ds_ws_gifts (from_user, created_at);

alter table public.ds_ws_profile enable row level security;
alter table public.ds_ws_owned enable row level security;
alter table public.ds_ws_guestbook enable row level security;
alter table public.ds_ws_gifts enable row level security;
revoke all on public.ds_ws_profile, public.ds_ws_owned, public.ds_ws_guestbook, public.ds_ws_gifts from anon, authenticated;
revoke all on sequence public.ds_ws_guestbook_id_seq, public.ds_ws_gifts_id_seq from anon, authenticated;

/* 크레딧 장부 종류에 공방 두 가지 더하기(기존 종류는 그대로) */
do $$
declare d text; ks text[];
begin
  select pg_get_constraintdef(oid) into d from pg_constraint where conname = 'ds_credit_ledger_kind_check';
  if d is null or position('spend_ws' in d) = 0 then
    select array_agg(m[1]) into ks from regexp_matches(coalesce(d, ''), '''([a-z_]+)''', 'g') as m;
    ks := coalesce(ks, array['earn_streak','admin_grant','admin_revoke','admin_adjust','spend_cv_mail']) || array['spend_ws','spend_ws_gift'];
    alter table public.ds_credit_ledger drop constraint if exists ds_credit_ledger_kind_check;
    execute format('alter table public.ds_credit_ledger add constraint ds_credit_ledger_kind_check check (kind = any (%L::text[]))', ks);
  end if;
end $$;

/* ---------- 도움 함수 ---------- */
create or replace function public._ds_ws_it(p_key text) returns jsonb
language sql stable set search_path = public, pg_temp as $$ select public._ds_ws_cat() -> p_key $$;
create or replace function public._ds_ws_avkey(p_kind text, p_val text) returns text
language sql immutable as $$ select case when p_val in ('crown','robe') then 'ad_' || p_val else 'av_' || p_kind || '_' || p_val end $$;
/* 이 사람이 이 아이템을 몇 개까지 놓을 수 있는가: 무료=4, 관리자 전용=관리자만 4, 그 밖=가진 개수 */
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
create or replace function public._ds_ws_notify(p_uid uuid, p_evt text, p_title text, p_body text, p_dkey text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_uid is null then return; end if;
  if to_regprocedure('public.datasmith_notif_channel_ok(uuid,text,text,text,text)') is not null
     and not public.datasmith_notif_channel_ok(p_uid, 'os', '공방', p_evt, 'in_app') then return; end if;
  insert into public.datasmith_notifications(user_id, svc, notification_type, title, body, href, important, category, event_id, dedupe_key)
  values (p_uid, 'os', 'event', left(p_title, 80), left(p_body, 300), '/workshop/', false, '공방', p_dkey, p_dkey)
  on conflict do nothing;
exception when others then null;   -- 알림이 안 만들어져도 방명록·선물은 막지 않습니다
end $$;
create or replace function public._ds_ws_who(p_uid uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select nickname from public.community_profiles where user_id = p_uid), (select name from public.ds_ws_profile where user_id = p_uid), 'DATASMITH 회원')
$$;
revoke all on function public._ds_ws_it(text), public._ds_ws_cap(uuid, text, boolean), public._ds_ws_notify(uuid, text, text, text, text), public._ds_ws_who(uuid) from public, anon, authenticated;

/* ---------- 내 공방 불러오기 ---------- */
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

/* ---------- 홈 화면 방식만 바꾸기(공방/간단) — 간단을 고르면 공방 정보는 만들지 않음 ---------- */
create or replace function public.ds_ws_mode(p_mode text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_mode not in ('ws','plain') then return jsonb_build_object('ok', false); end if;
  update public.ds_ws_profile set mode = p_mode, updated_at = now() where user_id = me;
  if not found then
    if p_mode = 'ws' then return jsonb_build_object('ok', false, 'why', 'need_setup'); end if;
    insert into public.ds_ws_profile(user_id, mode) values (me, 'plain') on conflict (user_id) do update set mode = 'plain';
  end if;
  return jsonb_build_object('ok', true);
end $$;

/* ---------- 저장: 배치·아바타·설정 — 가진 아이템만, 칸 안에서만 ---------- */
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

/* ---------- 크레딧으로 사기 ---------- */
create or replace function public.ds_ws_buy(p_item text, p_qty integer default 1) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); it jsonb := public._ds_ws_it(p_item); q int := greatest(1, least(coalesce(p_qty, 1), 10)); cost bigint; bal bigint; have int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if it is null or (it->>1)::int = 1 then return jsonb_build_object('ok', false, 'why', 'item'); end if;
  if (it->>0)::int = 0 then return jsonb_build_object('ok', false, 'why', 'free'); end if;
  perform pg_advisory_xact_lock(hashtext('ds_ws_buy:' || me::text));
  select qty into have from public.ds_ws_owned where user_id = me and item = p_item;
  if it->>2 in ('floor','av','svc') then q := 1; if coalesce(have, 0) >= 1 then return jsonb_build_object('ok', false, 'why', 'already'); end if; end if;
  if coalesce(have, 0) + q > 20 then return jsonb_build_object('ok', false, 'why', 'max'); end if;
  cost := (it->>0)::bigint * q; bal := public.ds_credit_bal(me);
  if bal < cost then return jsonb_build_object('ok', false, 'why', 'credits', 'need', cost, 'bal', bal); end if;
  insert into public.ds_credit_ledger(user_id, amount, kind, note, created_by) values (me, -cost, 'spend_ws', '공방 아이템 ' || p_item || ' ×' || q, me);
  insert into public.ds_ws_owned(user_id, item, qty, src) values (me, p_item, q, 'buy')
  on conflict (user_id, item) do update set qty = public.ds_ws_owned.qty + q, updated_at = now();
  return jsonb_build_object('ok', true, 'bal', public.ds_credit_bal(me), 'qty', coalesce(have, 0) + q);
end $$;

/* ---------- 놀러 가기: 공개 공방 보기 ---------- */
create or replace function public.ds_ws_view(p_pub uuid) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); p public.ds_ws_profile%rowtype; gb jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into p from public.ds_ws_profile where pub_id = p_pub and layout is not null;
  if p.user_id is null or (not p.is_public and p.user_id <> me) then return jsonb_build_object('ok', false, 'why', 'private'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'who', public._ds_ws_who(g.author_id), 'body', g.body, 'at', g.created_at,
      'mine', g.author_id = me, 'pub', (select case when x.is_public then x.pub_id end from public.ds_ws_profile x where x.user_id = g.author_id and x.layout is not null)) order by g.id desc), '[]'::jsonb)
    into gb from (select * from public.ds_ws_guestbook where user_id = p.user_id and not deleted order by id desc limit 50) g;
  return jsonb_build_object('ok', true, 'pub', p.pub_id, 'name', p.name, 'theme', p.theme, 'layout', p.layout, 'avatar', p.avatar, 'guest_on', p.guest_on,
    'owner', public._ds_ws_who(p.user_id), 'mine', p.user_id = me, 'guest', gb);
end $$;

/* ---------- 둘러보기: 최근에 꾸민 공개 공방 ---------- */
create or replace function public.ds_ws_explore(p_limit integer default 24) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('pub', pub_id, 'name', name, 'theme', theme, 'owner', public._ds_ws_who(user_id), 'layout', layout, 'avatar', avatar, 'at', updated_at) order by updated_at desc), '[]'::jsonb)
    from (select * from public.ds_ws_profile where is_public and layout is not null and mode = 'ws' and auth.uid() is not null order by updated_at desc limit greatest(1, least(coalesce(p_limit, 24), 48))) t
$$;

/* ---------- 커뮤니티 별명 → 공개 공방 ---------- */
create or replace function public.ds_ws_by_nicks(p_nicks text[]) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_object_agg(c.nickname, w.pub_id), '{}'::jsonb)
    from public.community_profiles c join public.ds_ws_profile w on w.user_id = c.user_id
   where auth.uid() is not null and c.nickname = any ((coalesce(p_nicks, '{}'))[1:60]) and w.is_public and w.layout is not null
$$;

/* ---------- 방명록 ---------- */
create or replace function public.ds_ws_guest_add(p_pub uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); o public.ds_ws_profile%rowtype; b text := btrim(regexp_replace(coalesce(p_body, ''), '[[:cntrl:]]', ' ', 'g'));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into o from public.ds_ws_profile where pub_id = p_pub and layout is not null;
  if o.user_id is null or (not o.is_public and o.user_id <> me) then return jsonb_build_object('ok', false, 'why', 'private'); end if;
  if not o.guest_on then return jsonb_build_object('ok', false, 'why', 'closed'); end if;
  if char_length(b) < 1 or char_length(b) > 200 then return jsonb_build_object('ok', false, 'why', 'length'); end if;
  if (select count(*) from public.ds_ws_guestbook where author_id = me and created_at > now() - interval '1 day') >= 20
     or (select count(*) from public.ds_ws_guestbook where author_id = me and user_id = o.user_id and created_at > now() - interval '1 day') >= 5 then
    return jsonb_build_object('ok', false, 'why', 'limit'); end if;
  insert into public.ds_ws_guestbook(user_id, author_id, body) values (o.user_id, me, b);
  if o.user_id <> me then
    perform public._ds_ws_notify(o.user_id, 'ws.guest', public._ds_ws_who(me) || '님이 공방 방명록을 남겼습니다', left(b, 80), 'os:ws.guest:' || currval('public.ds_ws_guestbook_id_seq'));
  end if;
  return jsonb_build_object('ok', true);
end $$;
create or replace function public.ds_ws_guest_del(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  update public.ds_ws_guestbook set deleted = true where id = p_id and (user_id = me or author_id = me);
  return jsonb_build_object('ok', found);
end $$;

/* ---------- 선물: 보내는 사람이 크레딧으로 사서 받는 사람에게 ---------- */
create or replace function public.ds_ws_gift(p_pub uuid, p_item text, p_msg text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); o public.ds_ws_profile%rowtype; it jsonb := public._ds_ws_it(p_item); cost bigint; bal bigint; have int; m text := nullif(left(btrim(regexp_replace(coalesce(p_msg, ''), '[[:cntrl:]]', ' ', 'g')), 60), '');
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into o from public.ds_ws_profile where pub_id = p_pub and layout is not null;
  if o.user_id is null or not o.is_public then return jsonb_build_object('ok', false, 'why', 'private'); end if;
  if o.user_id = me then return jsonb_build_object('ok', false, 'why', 'self'); end if;
  if it is null or (it->>1)::int = 1 or (it->>0)::int = 0 then return jsonb_build_object('ok', false, 'why', 'item'); end if;
  if (select count(*) from public.ds_ws_gifts where from_user = me and created_at > now() - interval '1 day') >= 5
     or (select count(*) from public.ds_ws_gifts where from_user = me and to_user = o.user_id and created_at > now() - interval '1 day') >= 3 then
    return jsonb_build_object('ok', false, 'why', 'limit'); end if;
  perform pg_advisory_xact_lock(hashtext('ds_ws_buy:' || me::text));
  select qty into have from public.ds_ws_owned where user_id = o.user_id and item = p_item;
  if it->>2 in ('floor','av','svc') and coalesce(have, 0) >= 1 then return jsonb_build_object('ok', false, 'why', 'already'); end if;
  if coalesce(have, 0) >= 20 then return jsonb_build_object('ok', false, 'why', 'max'); end if;
  cost := (it->>0)::bigint; bal := public.ds_credit_bal(me);
  if bal < cost then return jsonb_build_object('ok', false, 'why', 'credits', 'need', cost, 'bal', bal); end if;
  insert into public.ds_credit_ledger(user_id, amount, kind, note, created_by) values (me, -cost, 'spend_ws_gift', '공방 선물 ' || p_item, me);
  insert into public.ds_ws_owned(user_id, item, qty, src) values (o.user_id, p_item, 1, 'gift')
  on conflict (user_id, item) do update set qty = public.ds_ws_owned.qty + 1, updated_at = now();
  insert into public.ds_ws_gifts(from_user, to_user, item, msg) values (me, o.user_id, p_item, m);
  perform public._ds_ws_notify(o.user_id, 'ws.gift', public._ds_ws_who(me) || '님이 공방 선물을 보냈습니다', coalesce(m, '공방의 「보관함」에서 확인할 수 있습니다.'), 'os:ws.gift:' || currval('public.ds_ws_gifts_id_seq'));
  return jsonb_build_object('ok', true, 'bal', public.ds_credit_bal(me));
end $$;
create or replace function public.ds_ws_gift_seen(p_ids bigint[]) returns void
language sql security definer set search_path = public, pg_temp as $$
  update public.ds_ws_gifts set seen_at = now() where to_user = auth.uid() and seen_at is null and id = any (coalesce(p_ids, '{}'));
$$;

/* ---------- 슈퍼어드민: 전용 아이템 받기 ---------- */
create or replace function public.ds_ws_admin_claim() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); k text; n int := 0;
begin
  if me is null or not coalesce(public.datasmith_is_super_admin(), false) then return jsonb_build_object('ok', false); end if;
  for k in select key from jsonb_each(public._ds_ws_cat()) where (value->>1)::int = 1 loop
    insert into public.ds_ws_owned(user_id, item, qty, src) values (me, k, 1, 'admin') on conflict (user_id, item) do nothing; n := n + 1;
  end loop;
  return jsonb_build_object('ok', true, 'n', n);
end $$;

revoke all on function public.ds_ws_me(), public.ds_ws_mode(text), public.ds_ws_save(jsonb, jsonb, jsonb), public.ds_ws_buy(text, integer), public.ds_ws_view(uuid),
  public.ds_ws_explore(integer), public.ds_ws_by_nicks(text[]), public.ds_ws_guest_add(uuid, text), public.ds_ws_guest_del(bigint), public.ds_ws_gift(uuid, text, text),
  public.ds_ws_gift_seen(bigint[]), public.ds_ws_admin_claim() from public, anon;
grant execute on function public.ds_ws_me(), public.ds_ws_mode(text), public.ds_ws_save(jsonb, jsonb, jsonb), public.ds_ws_buy(text, integer), public.ds_ws_view(uuid),
  public.ds_ws_explore(integer), public.ds_ws_by_nicks(text[]), public.ds_ws_guest_add(uuid, text), public.ds_ws_guest_del(bigint), public.ds_ws_gift(uuid, text, text),
  public.ds_ws_gift_seen(bigint[]), public.ds_ws_admin_claim() to authenticated;
