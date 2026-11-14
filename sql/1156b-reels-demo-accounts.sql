-- ============================================================
-- [1156b] 촬영용 데모 계정 5개 만들기 + 데모 공방 채우기  (2026-11-14 대표 지시, 재실행 안전)
--   · 먼저 sql/1156-reels-demo.sql 이 들어가 있어야 합니다(운영: 2026-11-14 들어감, 채우기 함수만 이 파일이 다시 넣음).
--   · 메일 주소는 운영자(슈퍼어드민) 메일 아이디 뒤에 +demo1~+demo5 를 붙여 만듭니다(파일에 실제 주소를 적지 않음).
--     메일 인증은 끝난 상태로 만들고, 비밀번호는 비워 둡니다 — 대표님이 로그인 화면 「비밀번호 찾기」로 정합니다.
--   · 표시 이름: 노을·바람·솔잎·구슬·보리. 이미 있으면 새로 만들지 않고 다시 채우기만 합니다.
--   · 촬영이 끝나면 sql/1156c-reels-demo-remove.sql 로 지웁니다.
-- ============================================================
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
    insert into public.ds_ws_owned(user_id, item, qty, src) select u, q.it, 1, 'starter' from unnest(public._ds_ws_kit(d->>'theme')) as q(it) on conflict (user_id, item) do update set qty = greatest(public.ds_ws_owned.qty, 1);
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
select p.name as "공방", d.role as "역할", split_part(u.email, '@', 1) as "메일 아이디" from public.ds_ws_demo d join public.ds_ws_profile p on p.user_id = d.user_id join auth.users u on u.id = d.user_id order by d.role;
