-- ============================================================
-- [1156b] 촬영용 데모 계정 5개 만들기 + 데모 공방 채우기  (2026-11-14 대표 지시, 재실행 안전)
--   · 먼저 sql/1156-reels-demo.sql 이 들어가 있어야 합니다(운영: 2026-11-14 들어감, 채우기 함수만 이 파일이 다시 넣음).
--   · 메일 주소는 운영자(슈퍼어드민) 메일 아이디 뒤에 +demo1~+demo5 를 붙여 만듭니다(파일에 실제 주소를 적지 않음).
--     메일 인증은 끝난 상태로 만듭니다. 임시 비밀번호는 맨 아래 칸에 대표님이 직접 적습니다(파일·대화에 비밀번호를 남기지 않음).
--   · 공방마다 추구미에 맞는 가구·식물·장식·반려동물을 10~14개 더 놓습니다(모두 지어낸 이름의 공방).
--   · 표시 이름: 노을·바람·솔잎·구슬·보리. 이미 있으면 새로 만들지 않고 다시 채우기만 합니다.
--   · 촬영이 끝나면 sql/1156c-reels-demo-remove.sql 로 지웁니다.
-- ============================================================
/* 데모 계정 채우기 — 운영자가 SQL 로만 실행(앱에서 부를 수 없음) */
create or replace function public._ds_demo_seed(p_users uuid[]) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare S jsonb := $seed$[{"role":"owner","name":"노을빛 공방","theme":"coffee","avatar":{"skin":"2","hair":"bun","hairc":"5","top":"knit_c","bot":"khaki","shoe":"white","apron":"apron_coffee","hat":"beret","acc":"cup"},"items":["av_top_shirt_b","av_top_knit_c","av_top_hood_g","av_top_work_d","av_bot_khaki","av_bot_skirt_n","av_bot_white","av_shoe_white","av_shoe_boot","av_hat_beret","av_hat_straw","av_hat_cap_w","av_acc_glasses","av_acc_scarf_r","av_acc_cup","av_hair_bun","av_hair_long","av_hairc_5","av_hairc_7","fu_shelf_walnut","de_lights","pl_pot_orange","fu_sofa","de_frame","fu_table_oak","fu_chair_oak","de_barrel","pt_cat_o","pl_pot_brown","de_lamppost","de_sign","pl_pot_red"],"prog":[34,52,12,31,0,105],"days":40,"streak":8,"att":36,"visits":128,"status":"오늘도 한 줄씩 기록 중입니다","title":"s_business_100","extra":[["fu_shelf_walnut",1,0,0],["de_lights",3,0,0],["pl_pot_orange",0,1,0],["fu_sofa",1,1,0],["de_frame",6,1,0],["fu_table_oak",5,2,0],["fu_chair_oak",6,2,3],["de_barrel",0,4,0],["pt_cat_o",6,4,0],["pl_pot_brown",0,5,0],["de_lamppost",6,5,0],["de_sign",2,6,0],["pl_pot_red",4,6,0]]},{"role":"visitor","name":"바람결 공방","theme":"garden","avatar":{"skin":"0","hair":"pony","hairc":"4","top":"hood_g","bot":"white","shoe":"red","apron":"apron_garden","hat":"straw","acc":"none"},"items":["av_hair_pony","av_hairc_4","av_top_hood_g","av_top_tee_y","av_bot_white","av_shoe_red","av_hat_straw","av_hat_flower","av_acc_bag","av_acc_scarf_g","av_top_shirt_s","av_bot_skirt_b","av_shoe_boot","av_hat_headband","av_acc_sun","av_top_knit_b","av_bot_short","av_hairc_8","av_hair_side","av_top_tee_g","av_bot_gray","av_acc_glasses","pl_gingko","de_arch","pl_flowerbush","pl_pot_pink","pl_pot_yellow","de_bird","pl_mushroom","pl_pond","pl_reed","pt_rabbit_w","de_wfence","de_well","pl_maple","pl_pot_purple"],"prog":[120,64,33,310,18,41],"days":104,"streak":15,"att":61,"visits":342,"status":"정원에 꽃이 피었습니다","title":"s_workout_300","extra":[["pl_gingko",1,0,0],["de_arch",3,0,0],["pl_flowerbush",5,0,0],["pl_pot_pink",0,1,0],["pl_pot_yellow",6,1,0],["de_bird",0,2,0],["pl_mushroom",6,2,0],["pl_pond",1,4,0],["pl_reed",2,4,0],["pt_rabbit_w",6,4,0],["de_wfence",0,5,0],["de_well",6,5,0],["pl_maple",2,6,0],["pl_pot_purple",4,6,0]]},{"role":"n3","name":"은행나무 작업실","theme":"wood","avatar":{"skin":"3","hair":"curly","hairc":"2","top":"work_d","bot":"brown","shoe":"boot","apron":"apron_wood","hat":"helmet","acc":"hammer"},"items":["av_hair_curly","av_top_work_d","av_bot_brown","av_shoe_boot","av_hat_helmet","av_acc_hammer","av_acc_gloves","av_top_tee_n","fu_shelf_birch","de_sign","de_barrel","pl_maple","fu_stool","de_cart","de_fence","pt_dog_b","de_wfence","pl_fir","de_lamppost"],"prog":[12,0,48,22,9,31],"days":22,"streak":3,"att":18,"visits":57,"status":null,"title":"s_cv_30","extra":[["fu_shelf_birch",1,0,0],["de_sign",3,0,0],["de_barrel",0,1,0],["pl_maple",6,1,0],["fu_stool",5,2,0],["de_cart",6,2,0],["de_fence",0,4,0],["pt_dog_b",6,4,0],["de_wfence",0,5,0],["pl_fir",2,6,0],["de_lamppost",4,6,0]]},{"role":"n4","name":"유리구슬 공방","theme":"glass","avatar":{"skin":"1","hair":"long","hairc":"9","top":"shirt_s","bot":"skirt_r","shoe":"gold","apron":"apron_glass","hat":"flower","acc":"glasses"},"items":["av_hair_long","av_hairc_9","av_top_shirt_s","av_bot_skirt_r","av_shoe_gold","av_hat_flower","av_acc_glasses","av_top_tee_r","av_bot_skirt_n","av_hat_beanie_r","av_acc_scarf_r","av_top_hood_p","av_shoe_white","av_hairc_6","fu_shelf_white","de_window","pl_pot_blue","de_lights","fu_lamp","de_telescope","pt_cat_w","pl_cactus","pl_pot_navy","de_frame"],"prog":[58,31,10,14,32,3],"days":51,"streak":6,"att":44,"visits":96,"status":"반짝이는 하루 보내시길 바랍니다","title":"t_total_100","extra":[["fu_shelf_white",1,0,0],["de_window",3,0,0],["pl_pot_blue",0,1,0],["de_lights",6,1,0],["fu_lamp",5,2,0],["de_telescope",6,2,0],["pt_cat_w",6,4,0],["pl_cactus",0,5,0],["pl_pot_navy",2,6,0],["de_frame",4,6,0]]},{"role":"n5","name":"밀가루 공방","theme":"bake","avatar":{"skin":"4","hair":"side","hairc":"1","top":"tee_y","bot":"black","shoe":"black","apron":"apron_bake","hat":"chef","acc":"none"},"items":["av_hair_side","av_top_tee_y","av_hat_chef","av_acc_brush","fu_stove","de_sign","fu_shelf_birch","pl_pot_pink","fu_table_white","fu_chair_white","pt_hamster","de_barrel","de_cart","pl_pot_red"],"prog":[3,11,1,5,2,9],"days":9,"streak":1,"att":7,"visits":19,"status":null,"title":"s_pet_10","extra":[["fu_stove",1,0,0],["de_sign",3,0,0],["fu_shelf_birch",0,1,0],["pl_pot_pink",6,1,0],["fu_table_white",5,2,0],["fu_chair_white",6,2,3],["pt_hamster",6,4,0],["de_barrel",0,5,0],["de_cart",2,6,0],["pl_pot_red",4,6,0]]}]$seed$::jsonb;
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
    values (u, d->>'name', d->>'theme', 'ws', true, true, jsonb_set(public._ds_demo_layout(d->>'theme'), '{it}', (public._ds_demo_layout(d->>'theme')->'it') || coalesce(d->'extra', '[]'::jsonb)), d->'avatar', '2026-11-21', now(), d->>'theme', d->>'status', case when d->>'status' is not null then now() end, (d->>'visits')::int, true, now() - make_interval(hours => i))
    on conflict (user_id) do update set name = excluded.name, theme = excluded.theme, mode = 'ws', is_public = true, guest_on = true, layout = excluded.layout, avatar = excluded.avatar,
      consent_ver = excluded.consent_ver, consent_at = excluded.consent_at, starter = excluded.starter, status = excluded.status, status_at = excluded.status_at, visits = excluded.visits, demo = true, updated_at = excluded.updated_at;
    insert into public.ds_ws_demo(user_id, role, layout, avatar, title, items) values (u, d->>'role', jsonb_set(public._ds_demo_layout(d->>'theme'), '{it}', (public._ds_demo_layout(d->>'theme')->'it') || coalesce(d->'extra', '[]'::jsonb)), d->'avatar', d->>'title', array(select jsonb_array_elements_text(d->'items')))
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
revoke all on function public._ds_demo_seed(uuid[]) from public, anon, authenticated;

/* 촬영 처음 상태로(1156 보완): 기본 세트 바닥은 49칸으로 되돌림 */
create or replace function public.ds_demo_reset() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare me uuid := auth.uid(); dm public.ds_ws_demo%rowtype; td date := (now() at time zone 'Asia/Seoul')::date; bal int; th text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into dm from public.ds_ws_demo where user_id = me;
  if dm.user_id is null or dm.role <> 'owner' or not public._ds_ws_demo(me) then return jsonb_build_object('ok', false, 'why', 'not_demo'); end if;
  select theme into th from public.ds_ws_profile where user_id = me;
  update public.ds_ws_profile set layout = dm.layout, avatar = dm.avatar, title = dm.title, is_public = true, updated_at = now() where user_id = me;
  delete from public.ds_ws_owned where user_id = me and src = 'buy' and item <> all(dm.items) and item <> all(public._ds_ws_kit(th));
  update public.ds_ws_owned w set qty = case when public._ds_ws_it(w.item)->>2 = 'floor' and w.item = any(public._ds_ws_kit(th)) then 49 else 1 end
   where w.user_id = me and (w.item = any(dm.items) or w.item = any(public._ds_ws_kit(th)));
  update public.ds_rec_progress set total = 0, paid = 0, day = null, day_n = 0, last_at = null where user_id = me and svc = 'envelope';
  delete from public.ds_rec_days where user_id = me and day = td;
  delete from public.ds_titles_owned where user_id = me and k in ('s_envelope_1', 't_svc1_6');
  delete from public.ds_ws_thanks where owner_id = me;
  bal := public.ds_credit_bal(me);
  if bal <> 3000 then insert into public.ds_credit_ledger(user_id, amount, kind, note) values (me, 3000 - bal, 'admin_adjust', '촬영 처음 상태로'); end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.ds_demo_reset() from public, anon;
grant execute on function public.ds_demo_reset() to authenticated;

do $$
declare base text; loc text; dom text; e text; i int; uid uuid; nm text[] := array['노을','바람','솔잎','구슬','보리']; ids uuid[] := '{}';
begin
  select u.email into base from auth.users u join public.user_roles r on r.user_id = u.id and r.role = 'super_admin' order by u.created_at limit 1;
  if base is null or base not like '%@gmail.com' then raise exception '운영자 Gmail 주소를 찾지 못했습니다'; end if;
  loc := split_part(split_part(base, '@', 1), '+', 1); dom := split_part(base, '@', 2);
  for i in 1..5 loop
    e := lower(loc || '+demo' || i || '@' || dom);
    select id into uid from auth.users where lower(email) = e;
    if uid is null then
      uid := gen_random_uuid();
      insert into auth.users(instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
      values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', e, '', now(), '{"provider":"email","providers":["email"]}', jsonb_build_object('display_name', nm[i]), now(), now(), '', '', '', '');
      insert into auth.identities(provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (uid::text, uid, jsonb_build_object('sub', uid::text, 'email', e, 'email_verified', true, 'phone_verified', false), 'email', now(), now(), now());
    end if;
    ids := ids || uid; uid := null;
  end loop;
  perform public._ds_demo_seed(ids);
end $$;
-- ▼ 임시 비밀번호(5개 계정 모두 같음): 아래 따옴표 안을 대표님이 정한 8자 이상 비밀번호로 바꾼 뒤 실행하시길 바랍니다.
--   바꾸지 않으면 비밀번호는 정하지 않고 넘어갑니다(그때는 로그인 화면 「비밀번호 찾기」로 정함). 실행 뒤에는 편집기에서 지우시길 바랍니다.
do $$
declare pw text := '여기에_임시_비밀번호';
begin
  if pw = '여기에_임시_비밀번호' or length(pw) < 8 then raise notice '비밀번호는 정하지 않았습니다'; return; end if;
  update auth.users u set encrypted_password = extensions.crypt(pw, extensions.gen_salt('bf')), updated_at = now()
    from public.ds_ws_demo d where d.user_id = u.id and u.email ~ '\+demo[0-9]+@';
end $$;

select p.name as "공방", d.role as "역할", split_part(u.email, '@', 1) as "메일 아이디" from public.ds_ws_demo d join public.ds_ws_profile p on p.user_id = d.user_id join auth.users u on u.id = d.user_id order by d.role;
