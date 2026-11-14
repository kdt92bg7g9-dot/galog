-- ============================================================
-- [1156] 릴스 촬영용 데모 공방  (v3.26.0, 2026-11-14 대표 최종 콘티, 재실행 안전)
--   · ds_ws_profile.demo: 데모 공방 표시. 데모 공방은 데모 계정끼리만 둘러보기·랭킹에 보이고,
--     실제 회원에게는 보이지 않습니다(실제 회원 공방도 데모 계정에게 보이지 않음 — 영상에 실제 회원 이름이 나오지 않게).
--   · ds_ws_demo: 데모 계정의 처음 모습(배치·아바타·대표 칭호)과 역할(owner=촬영 주인공, visitor=놀러 오는 이웃, n3~n5=랭킹 이웃).
--   · _ds_demo_seed(계정 5개): 운영자가 SQL 로만 실행. 데모 계정 5개에 공방·아이템·기록 진척·칭호·출석·방문·하트·이웃을 채웁니다.
--     이미 실제 공방이 있는 계정이면 멈춥니다(실제 회원 데이터를 덮어쓰지 않음).
--   · ds_demo_reset(): 촬영 주인공 데모 계정만 누를 수 있는 「촬영 처음 상태로」 — 다시 찍을 때 같은 결과가 나오게 되돌립니다.
--     데모 계정의 데이터만 바꾸고, 실제 회원 데이터는 건드리지 않습니다.
--   · 되돌리기: sql/1156-reels-demo-rollback.sql
-- ============================================================
alter table public.ds_ws_profile add column if not exists demo boolean not null default false;
create table if not exists public.ds_ws_demo (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('owner','visitor','n3','n4','n5')),
  layout jsonb, avatar jsonb, title text, items text[] not null default '{}',
  created_at timestamptz not null default now()
);
alter table public.ds_ws_demo enable row level security;
revoke all on public.ds_ws_demo from anon, authenticated;

create or replace function public._ds_ws_demo(p_uid uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$ select coalesce((select demo from public.ds_ws_profile where user_id = p_uid), false) $$;

/* 둘러보기: 데모는 데모끼리 */
create or replace function public.ds_ws_explore(p_limit integer default 24, p_sort text default 'new') returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(x.j order by x.k1 desc, x.k2 desc), '[]'::jsonb) from (
    select jsonb_build_object('pub', t.pub_id, 'name', t.name, 'theme', t.theme, 'owner', public._ds_ws_who(t.user_id), 'layout', t.layout, 'avatar', t.avatar, 'at', t.updated_at, 'status', t.status, 'hearts', t.h, 'visits', t.visits) j,
           case when p_sort = 'hot' then t.h else 0 end k1, extract(epoch from t.updated_at) k2
      from (select w.*, (select count(*) from public.ds_ws_hearts h where h.owner_id = w.user_id) h from public.ds_ws_profile w
             where w.is_public and w.layout is not null and w.mode = 'ws' and auth.uid() is not null and w.demo = public._ds_ws_demo(auth.uid())) t
     order by case when p_sort = 'hot' then t.h else 0 end desc, t.updated_at desc
     limit greatest(1, least(coalesce(p_limit, 24), 48))) x
$$;

/* 랭킹: 데모는 데모끼리 (1155 와 같고 demo 조건만 더함) */
create or replace function public.ds_ws_rank(p_kind text, p_limit int default 50) returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); cat jsonb := public._ds_ws_cat(); tcat jsonb := public._ds_title_cat(); fr int; lim int := least(greatest(coalesce(p_limit, 50), 1), 100);
  dm boolean := public._ds_ws_demo(auth.uid()); top jsonb; mine jsonb; mp public.ds_ws_profile%rowtype; mv int; mr int; tot int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_kind not in ('title_score','titles','dex','hearts','visits','followers','attend') then return jsonb_build_object('ok', false, 'why', 'kind'); end if;
  select count(*) into fr from jsonb_each(cat) e where (e.value->>1)::int <> 1 and (e.value->>0)::int = 0;
  with b as (
    select p.user_id, p.pub_id, p.name, p.title, p.avatar, p.theme, p.created_at, public._ds_ws_rank_v(p.user_id, p_kind, cat, tcat, fr) v
      from public.ds_ws_profile p where p.is_public and p.layout is not null and p.demo = dm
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
      select 1 + count(*) into mr from public.ds_ws_profile p where p.is_public and p.layout is not null and p.demo = dm and p.user_id <> me and public._ds_ws_rank_v(p.user_id, p_kind, cat, tcat, fr) > mv;
    end if;
    mine := jsonb_build_object('state', 'public', 'v', mv, 'rank', mr, 'pub', mp.pub_id, 'name', mp.name, 'owner', public._ds_ws_who(me), 'title', mp.title, 'avatar', mp.avatar);
  end if;
  return jsonb_build_object('ok', true, 'kind', p_kind, 'top', top, 'total', coalesce(tot, 0), 'mine', mine);
end $$;

/* 앱의 기본 배치(ws-catalog.js defaultLayout)와 같은 모양을 기본 세트로 만듦 */
create or replace function public._ds_demo_layout(p_theme text) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  with k as (select public._ds_ws_kit(p_theme) a)
  select jsonb_build_object('v', 1,
    'fl', (select jsonb_agg(case when (i % 7, i / 7) in ((3,1),(3,2),(1,3),(2,3),(3,3),(4,3),(5,3),(3,4),(3,5),(2,5),(4,5)) then k.a[2] else k.a[1] end order by i) from generate_series(0, 48) i),
    'it', jsonb_build_array(jsonb_build_array('sv_asset_0',2,0,0), jsonb_build_array('sv_pet_0',5,1,0), jsonb_build_array('sv_cv_0',0,3,0), jsonb_build_array('sv_workout_0',6,3,0),
      jsonb_build_array('sv_envelope_0',1,6,0), jsonb_build_array('sv_business_0',5,6,0), jsonb_build_array('th_' || p_theme || '_0',4,0,0), jsonb_build_array(k.a[3],6,0,0),
      jsonb_build_array(k.a[4],0,0,0), jsonb_build_array(k.a[5],2,2,0), jsonb_build_array(k.a[6],1,2,3), jsonb_build_array(k.a[7],4,2,0),
      jsonb_build_array('pl_bush',6,6,0), jsonb_build_array('pl_oak',0,6,0), jsonb_build_array('pt_dog_w',4,4,0)))
  from k
$$;

/* 데모 계정 채우기 — 운영자가 SQL 로만 실행(앱에서 부를 수 없음) */
create or replace function public._ds_demo_seed(p_users uuid[]) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare S jsonb := $seed$[{"role":"owner","name":"노을빛 공방","theme":"coffee","avatar":{"skin":"2","hair":"bun","hairc":"5","top":"knit_c","bot":"khaki","shoe":"white","apron":"apron_coffee","hat":"beret","acc":"cup"},"items":["av_top_shirt_b","av_top_knit_c","av_top_hood_g","av_top_work_d","av_bot_khaki","av_bot_skirt_n","av_bot_white","av_shoe_white","av_shoe_boot","av_hat_beret","av_hat_straw","av_hat_cap_w","av_acc_glasses","av_acc_scarf_r","av_acc_cup","av_hair_bun","av_hair_long","av_hairc_5","av_hairc_7"],"prog":[34,52,12,31,0,105],"days":40,"streak":8,"att":36,"visits":128,"status":"오늘도 한 줄씩 기록 중입니다","title":"s_business_100"},{"role":"visitor","name":"바람결 공방","theme":"garden","avatar":{"skin":"0","hair":"pony","hairc":"4","top":"hood_g","bot":"white","shoe":"red","apron":"apron_garden","hat":"straw","acc":"none"},"items":["av_hair_pony","av_hairc_4","av_top_hood_g","av_top_tee_y","av_bot_white","av_shoe_red","av_hat_straw","av_hat_flower","av_acc_bag","av_acc_scarf_g","av_top_shirt_s","av_bot_skirt_b","av_shoe_boot","av_hat_headband","av_acc_sun","av_top_knit_b","av_bot_short","av_hairc_8","av_hair_side","av_top_tee_g","av_bot_gray","av_acc_glasses"],"prog":[120,64,33,310,18,41],"days":104,"streak":15,"att":61,"visits":342,"status":"정원에 꽃이 피었습니다","title":"s_workout_300"},{"role":"n3","name":"은행나무 작업실","theme":"wood","avatar":{"skin":"3","hair":"curly","hairc":"2","top":"work_d","bot":"brown","shoe":"boot","apron":"apron_wood","hat":"helmet","acc":"hammer"},"items":["av_hair_curly","av_top_work_d","av_bot_brown","av_shoe_boot","av_hat_helmet","av_acc_hammer","av_acc_gloves","av_top_tee_n"],"prog":[12,0,48,22,9,31],"days":22,"streak":3,"att":18,"visits":57,"status":null,"title":"s_cv_30"},{"role":"n4","name":"유리구슬 공방","theme":"glass","avatar":{"skin":"1","hair":"long","hairc":"9","top":"shirt_s","bot":"skirt_r","shoe":"gold","apron":"apron_glass","hat":"flower","acc":"glasses"},"items":["av_hair_long","av_hairc_9","av_top_shirt_s","av_bot_skirt_r","av_shoe_gold","av_hat_flower","av_acc_glasses","av_top_tee_r","av_bot_skirt_n","av_hat_beanie_r","av_acc_scarf_r","av_top_hood_p","av_shoe_white","av_hairc_6"],"prog":[58,31,10,14,32,3],"days":51,"streak":6,"att":44,"visits":96,"status":"반짝이는 하루 보내시길 바랍니다","title":"t_total_100"},{"role":"n5","name":"밀가루 공방","theme":"bake","avatar":{"skin":"4","hair":"side","hairc":"1","top":"tee_y","bot":"black","shoe":"black","apron":"apron_bake","hat":"chef","acc":"none"},"items":["av_hair_side","av_top_tee_y","av_hat_chef","av_acc_brush"],"prog":[3,11,1,5,2,9],"days":9,"streak":1,"att":7,"visits":19,"status":null,"title":"s_pet_10"}]$seed$::jsonb;
  td date := (now() at time zone 'Asia/Seoul')::date; sv text[] := array['asset','pet','cv','workout','envelope','business'];
  i int; j int; u uuid; d jsonb; st jsonb; tk text; v jsonb; dd text[]; bal int; nd int; sk int;
begin
  if coalesce(array_length(p_users, 1), 0) <> 5 then raise exception '데모 계정 5개가 필요합니다'; end if;
  for i in 1..5 loop
    u := p_users[i];
    if u is null or not exists (select 1 from auth.users where id = u) then raise exception '%번째 계정이 없습니다', i; end if;
    if exists (select 1 from public.ds_ws_profile where user_id = u and not demo and layout is not null) then raise exception '%번째 계정에 이미 실제 공방이 있어 멈춥니다', i; end if;
    if exists (select 1 from public.user_roles ur where ur.user_id = u and ur.role = 'super_admin') then raise exception '%번째 계정은 운영자 계정이라 쓸 수 없습니다', i; end if;
  end loop;
  for i in 1..5 loop
    u := p_users[i]; d := S -> (i - 1);
    insert into public.ds_ws_profile(user_id, name, theme, mode, is_public, guest_on, layout, avatar, consent_ver, consent_at, starter, status, status_at, visits, demo, updated_at)
    values (u, d->>'name', d->>'theme', 'ws', true, true, public._ds_demo_layout(d->>'theme'), d->'avatar', '2026-11-21', now(), d->>'theme', d->>'status', case when d->>'status' is not null then now() end, (d->>'visits')::int, true, now() - make_interval(hours => i))
    on conflict (user_id) do update set name = excluded.name, theme = excluded.theme, mode = 'ws', is_public = true, guest_on = true, layout = excluded.layout, avatar = excluded.avatar,
      consent_ver = excluded.consent_ver, consent_at = excluded.consent_at, starter = excluded.starter, status = excluded.status, status_at = excluded.status_at, visits = excluded.visits, demo = true, updated_at = excluded.updated_at;
    insert into public.ds_ws_demo(user_id, role, layout, avatar, title, items) values (u, d->>'role', public._ds_demo_layout(d->>'theme'), d->'avatar', d->>'title', array(select jsonb_array_elements_text(d->'items')))
    on conflict (user_id) do update set role = excluded.role, layout = excluded.layout, avatar = excluded.avatar, title = excluded.title, items = excluded.items;
    insert into public.ds_ws_owned(user_id, item, qty, src) select u, q.it, case when public._ds_ws_it(q.it)->>2 = 'floor' then 49 else 1 end, 'starter' from unnest(public._ds_ws_kit(d->>'theme')) as q(it) on conflict (user_id, item) do update set qty = greatest(public.ds_ws_owned.qty, excluded.qty);
    insert into public.ds_ws_owned(user_id, item, qty, src) select u, q.it, 1, 'gift' from jsonb_array_elements_text(d->'items') as q(it) on conflict (user_id, item) do update set qty = greatest(public.ds_ws_owned.qty, 1);
    insert into public.datasmith_entitlements(user_id, service_key, source, expires_at, note) select u, x.svk, 'admin', now() + interval '60 days', '촬영용 데모 계정' from unnest(sv) as x(svk)
    on conflict (user_id, service_key) do update set expires_at = case when public.datasmith_entitlements.expires_at is null then null else greatest(public.datasmith_entitlements.expires_at, excluded.expires_at) end;
    for j in 1..6 loop
      insert into public.ds_rec_progress(user_id, svc, total, paid, day, day_n, last_at) values (u, sv[j], (d->'prog'->>(j - 1))::int, (d->'prog'->>(j - 1))::int / 10, null, 0, null)
      on conflict (user_id, svc) do update set total = excluded.total, paid = excluded.paid, day = null, day_n = 0, last_at = null;
    end loop;
    dd := array(select sv[q.n] from generate_series(1, 6) as q(n) where (d->'prog'->>(q.n - 1))::int > 0 order by q.n limit 3);
    delete from public.ds_rec_days where user_id = u;
    nd := (d->>'days')::int; sk := least((d->>'streak')::int, nd);
    insert into public.ds_rec_days(user_id, day, svcs, combo) select u, td - q.n, dd, coalesce(array_length(dd, 1), 0) >= 3 and q.n % 3 = 0 from generate_series(1, sk) as q(n);
    insert into public.ds_rec_days(user_id, day, svcs, combo) select u, td - sk - 2 * q.n, dd, false from generate_series(1, nd - sk) as q(n);
    delete from public.ds_ws_attend where user_id = u;
    insert into public.ds_ws_attend(user_id, day) select u, td - q.n from generate_series(1, least(sk, (d->>'att')::int)) as q(n);
    insert into public.ds_ws_attend(user_id, day) select u, td - sk - 2 * q.n from generate_series(1, greatest(0, (d->>'att')::int - sk)) as q(n) on conflict do nothing;
  end loop;
  /* 데모 계정끼리의 하트·이웃·방문(오늘은 비워 둠 — 오늘 방문은 촬영 때 생김) */
  delete from public.ds_ws_hearts where owner_id = any(p_users) and user_id = any(p_users);
  delete from public.ds_ws_neighbors where user_id = any(p_users) and target_user = any(p_users);
  delete from public.ds_ws_visits where owner_id = any(p_users) and user_id = any(p_users);
  delete from public.ds_ws_thanks where owner_id = any(p_users) and user_id = any(p_users);
  insert into public.ds_ws_hearts(owner_id, user_id) select p_users[a], p_users[b] from (values (1,2),(1,3),(1,4),(1,5),(2,1),(2,3),(2,4),(2,5),(4,1),(4,2),(4,3),(3,2),(5,1)) x(a, b);
  insert into public.ds_ws_neighbors(user_id, target_user) select p_users[a], p_users[b] from (values (2,1),(3,1),(4,1),(1,2),(3,2),(4,2),(5,2),(2,4),(1,4)) x(a, b);
  insert into public.ds_ws_visits(owner_id, user_id, day) select p_users[a], p_users[b], td - dy from (values (1,3,1),(1,4,2),(1,5,3),(1,3,5),(2,1,1),(2,4,2),(4,2,3),(3,1,4)) x(a, b, dy) on conflict do nothing;
  /* 칭호: 지금 숫자로 다시 계산 */
  for i in 1..5 loop
    u := p_users[i]; d := S -> (i - 1);
    delete from public.ds_titles_owned where user_id = u;
    st := public._ds_title_stats(u);
    for tk, v in select key, value from jsonb_each(public._ds_title_cat()) loop
      if coalesce((st->>(v->>0))::int, 0) >= (v->>1)::int then insert into public.ds_titles_owned(user_id, k, created_at) values (u, tk, now() - make_interval(days => (abs(hashtext(tk)) % 20) + 1)) on conflict do nothing; end if;
    end loop;
    update public.ds_ws_profile set title = case when exists (select 1 from public.ds_titles_owned where user_id = u and k = d->>'title') then d->>'title' end where user_id = u;
    update public.ds_ws_demo set title = (select title from public.ds_ws_profile where user_id = u) where user_id = u;
  end loop;
  /* 촬영 주인공: 크레딧 3,000 으로 맞춤 */
  bal := public.ds_credit_bal(p_users[1]);
  if bal <> 3000 then insert into public.ds_credit_ledger(user_id, amount, kind, note) values (p_users[1], 3000 - bal, 'admin_adjust', '촬영용 데모 계정 크레딧 맞춤'); end if;
  return '1156 seed ok';
end $$;

/* 내가 데모 계정인가(촬영 주인공이면 「촬영 처음 상태로」 단추를 보여 줌) */
create or replace function public.ds_demo_me() returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select d.role from public.ds_ws_demo d join public.ds_ws_profile p on p.user_id = d.user_id and p.demo where d.user_id = auth.uid()
$$;

/* 촬영 처음 상태로 — 촬영 주인공 데모 계정만 */
create or replace function public.ds_demo_reset() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); dm public.ds_ws_demo%rowtype; td date := (now() at time zone 'Asia/Seoul')::date; bal int; th text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into dm from public.ds_ws_demo where user_id = me;
  if dm.user_id is null or dm.role <> 'owner' or not public._ds_ws_demo(me) then return jsonb_build_object('ok', false, 'why', 'not_demo'); end if;
  select theme into th from public.ds_ws_profile where user_id = me;
  update public.ds_ws_profile set layout = dm.layout, avatar = dm.avatar, title = dm.title, is_public = true, updated_at = now() where user_id = me;
  /* 촬영 중에 산 물건은 내려놓음(처음 받은 기본 세트와 아바타 옷은 그대로) */
  delete from public.ds_ws_owned where user_id = me and src = 'buy' and item <> all(dm.items) and item <> all(public._ds_ws_kit(th));
  update public.ds_ws_owned w set qty = case when public._ds_ws_it(w.item)->>2 = 'floor' and w.item = any(public._ds_ws_kit(th)) then 49 else 1 end
   where w.user_id = me and (w.item = any(dm.items) or w.item = any(public._ds_ws_kit(th)));
  /* 경조사 첫 기록 장면을 다시 찍을 수 있게 */
  update public.ds_rec_progress set total = 0, paid = 0, day = null, day_n = 0, last_at = null where user_id = me and svc = 'envelope';
  delete from public.ds_rec_days where user_id = me and day = td;
  delete from public.ds_titles_owned where user_id = me and k in ('s_envelope_1', 't_svc1_6');
  delete from public.ds_ws_thanks where owner_id = me;
  bal := public.ds_credit_bal(me);
  if bal <> 3000 then insert into public.ds_credit_ledger(user_id, amount, kind, note) values (me, 3000 - bal, 'admin_adjust', '촬영 처음 상태로'); end if;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._ds_ws_demo(uuid), public._ds_demo_seed(uuid[]), public._ds_demo_layout(text) from public, anon, authenticated;
revoke all on function public.ds_demo_me(), public.ds_demo_reset() from public, anon;
grant execute on function public.ds_demo_me(), public.ds_demo_reset() to authenticated;
notify pgrst, 'reload schema';
select '1156 ok' as ok;
