-- 1235 장부 공간 「추가하기」 · 초대 재전송 · 연결 요청 메일 · 초대 링크로 가입하면 바로 연결 — 2026-11-20 대표 지시
--  ① 가족 · 사업 공간: 연결된 사람 가운데 장부 함께 쓰기를 켜 둔 사람(상대가 나에게 장부를 공유 중 = 상대의 동의)은 초대 없이 바로 추가(biz_member_add_linked).
--     연결됐지만 아직 켜지 않은 사람은 공간 초대(받는 사람이 「수락」해야 참여 — biz_invite_linked, 메일 주소를 만든 사람에게 보이지 않게 계정 번호로).
--  ② 공간 초대 · 연결 요청 재전송: 하루 1번, 30일 안에 3번까지(biz_invite_resend · ds_link_resend). 대기 중인 초대를 지우고 다시 만들어 횟수를 피하지 못하게 막음.
--  ③ 연결 요청을 가입한 회원에게 보낼 때 알림 센터와 함께 메일 한 통(Edge Function link-mail 이 ds_link_mail_payload 로 받는 주소를 받음).
--  ④ 가입하지 않은 사람: 초대 링크(ds_link_invite_create)를 이용자가 직접 보내고, 그 링크로 가입 · 로그인하면 바로 연결(ds_link_invite_accept). 가록이 비회원에게 메일을 보내지 않음.
--  이용자 기록은 바꾸거나 지우지 않는다(표에 칸을 더하고 함수를 바꿈). 바꾸기 전 함수는 ds_fn_backup_1235 에 남기고, 되돌리기 파일이 그것으로 되돌린다.
--  되돌리기: sql/1235-space-add-resend-rollback.sql
begin;

-- 바꾸기 전 함수 보관(되돌리기용)
create table if not exists public.ds_fn_backup_1235 (name text primary key, def text not null, saved_at timestamptz not null default now());
alter table public.ds_fn_backup_1235 enable row level security;
revoke all on public.ds_fn_backup_1235 from public, anon, authenticated;
insert into public.ds_fn_backup_1235(name, def)
select p.oid::regprocedure::text, pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname in ('biz_invite_email_create', 'biz_family_invites_mine', 'biz_family_invite_answer', '_ds_biz_invite_notify', 'biz_invite_mail_payload', 'ds_link_list', 'ds_link_request')
on conflict (name) do nothing;

alter table public.biz_invites add column if not exists invitee uuid references auth.users(id) on delete cascade;
alter table public.biz_invites add column if not exists resend_n int not null default 0;
alter table public.biz_invites add column if not exists resent_at timestamptz;
create index if not exists biz_invites_invitee_open on public.biz_invites(invitee) where invitee is not null and used_at is null;
alter table public.ds_links add column if not exists resend_n int not null default 0;
alter table public.ds_links add column if not exists resent_at timestamptz;
alter table public.ds_links add column if not exists mail_sent_at timestamptz;

-- 같은 사람에게 보낸 연결 요청 기록(요청을 취소하고 다시 보내도 30일 4번 — 처음 1번 + 재전송 3번 — 을 넘지 않게)
create table if not exists public.ds_link_sends (
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  at timestamptz not null default now()
);
create index if not exists ds_link_sends_idx on public.ds_link_sends(from_id, to_id, at desc);
alter table public.ds_link_sends enable row level security;
revoke all on public.ds_link_sends from public, anon, authenticated;

-- ── ① 연결된 사람 바로 추가 ─────────────────────────────────────────────
create or replace function public.biz_member_add_linked(p_profile uuid, p_member uuid, p_perms jsonb) returns jsonb
 language plpgsql security definer set search_path to 'public', 'auth' as $function$
declare me uuid := auth.uid(); lk uuid; nm text; pn text; fam boolean; n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  if p_member is null or p_member = me then raise exception 'INVALID_TARGET'; end if;
  select l.id into lk from public.ds_links l where l.status = 'accepted' and l.user_a = least(me, p_member) and l.user_b = greatest(me, p_member);
  if lk is null then raise exception 'NOT_LINKED'; end if;
  -- 상대가 나에게 장부를 함께 쓰기로 켜 둔 경우만(상대의 동의). 아니면 초대(수락 필요)로
  if not exists (select 1 from public.ds_link_shares s where s.link_id = lk and s.owner_id = p_member and s.service_key = 'asset' and s.enabled) then raise exception 'NEED_CONSENT'; end if;
  if exists (select 1 from public.biz_members m where m.profile_id = p_profile and m.user_id = p_member) then return jsonb_build_object('ok', true, 'already', true); end if;
  select count(*) into n from public.biz_members where profile_id = p_profile;
  if n >= 30 then raise exception 'TOO_MANY_MEMBERS'; end if;
  select name, coalesce(template_key, '') = 'family' into pn, fam from public.biz_profiles where id = p_profile;
  select coalesce(nullif(left(trim(coalesce(u.raw_user_meta_data->>'display_name', u.raw_user_meta_data->>'name', '')), 20), ''), left(public._ds_disp(p_member), 20), '멤버')
    into nm from auth.users u where u.id = p_member;
  insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
  values (p_profile, p_member, coalesce(nm, '멤버'), public.biz_clean_perms(p_perms), me)
  on conflict (profile_id, user_id) do nothing;
  -- 같은 사람에게 남아 있던 대기 초대는 쓴 것으로 표시
  update public.biz_invites set used_at = now(), used_by = p_member
   where profile_id = p_profile and used_at is null and (invitee = p_member or lower(email) = (select lower(email) from auth.users where id = p_member));
  perform public._ds_notif_put(p_member, 'asset', left(public._ds_disp(me), 30) || ' 님이 「' || left(coalesce(pn, case when fam then '가족' else '사업장' end), 30) || '」 ' || case when fam then '가족 장부' else '사업 장부' end || '에 추가했습니다',
    '장부를 열면 이 공간이 보입니다. 원하지 않으시면 그 공간의 「함께 쓰는 사람」에서 나가실 수 있습니다.', '/ledger/', 'bizadd:' || p_profile || ':' || p_member, me);
  return jsonb_build_object('ok', true);
end $function$;
revoke all on function public.biz_member_add_linked(uuid, uuid, jsonb) from public, anon;
grant execute on function public.biz_member_add_linked(uuid, uuid, jsonb) to authenticated;

-- ── ① 연결됐지만 아직 동의 전인 사람에게 공간 초대(메일 주소를 쓰지 않고 계정 번호로) ──
create or replace function public.biz_invite_linked(p_profile uuid, p_member uuid, p_perms jsonb) returns uuid
 language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); n int; nid uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  if p_member is null or p_member = me then raise exception 'INVALID_TARGET'; end if;
  if not exists (select 1 from public.ds_links l where l.status = 'accepted' and l.user_a = least(me, p_member) and l.user_b = greatest(me, p_member)) then raise exception 'NOT_LINKED'; end if;
  if exists (select 1 from public.biz_members m where m.profile_id = p_profile and m.user_id = p_member) then raise exception 'ALREADY_MEMBER'; end if;
  if exists (select 1 from public.biz_invites i where i.profile_id = p_profile and i.invitee = p_member and i.used_at is null and i.declined_at is null and i.expires_at > now()) then raise exception 'ALREADY_PENDING'; end if;
  select count(*) into n from public.biz_invites where profile_id = p_profile and used_at is null and expires_at > now();
  if n >= 20 then raise exception 'TOO_MANY_INVITES'; end if;
  select count(*) into n from public.biz_invites where created_by = me and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'TOO_MANY_INVITES'; end if;
  insert into public.biz_invites(profile_id, code_hash, label, perms, created_by, expires_at, email, invitee)
  values (p_profile, encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'), null, public.biz_clean_perms(p_perms), me, now() + interval '30 days', null, p_member)
  returning id into nid;
  return nid;
end $function$;
revoke all on function public.biz_invite_linked(uuid, uuid, jsonb) from public, anon;
grant execute on function public.biz_invite_linked(uuid, uuid, jsonb) to authenticated;

-- 이메일 초대: 같은 주소에 대기 중인 초대가 있으면 지우고 다시 만들지 않음(재전송 횟수를 피하지 못하게 — 「재전송」을 쓰게 함)
create or replace function public.biz_invite_email_create(p_profile uuid, p_email text, p_perms jsonb, p_label text)
 returns uuid language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); em text := lower(trim(coalesce(p_email, ''))); n int; nid uuid; my_em text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(em) > 254 then raise exception 'INVALID_EMAIL'; end if;
  select lower(email) into my_em from auth.users where id = me;
  if my_em = em then raise exception 'ALREADY_MASTER'; end if;
  if exists (select 1 from public.biz_members m join auth.users u on u.id = m.user_id where m.profile_id = p_profile and lower(u.email) = em) then raise exception 'ALREADY_MEMBER'; end if;
  if exists (select 1 from public.biz_invites where profile_id = p_profile and lower(email) = em and used_at is null and declined_at is null and expires_at > now()) then raise exception 'ALREADY_PENDING'; end if;
  select count(*) into n from public.biz_invites where profile_id = p_profile and used_at is null and expires_at > now();
  if n >= 20 then raise exception 'TOO_MANY_INVITES'; end if;
  select count(*) into n from public.biz_members where profile_id = p_profile;
  if n >= 30 then raise exception 'TOO_MANY_MEMBERS'; end if;
  select count(*) into n from public.biz_invites where created_by = me and email is not null and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'TOO_MANY_INVITES'; end if;
  -- 거절했거나 기간이 지난 같은 주소의 초대는 정리(같은 주소에 30일 안에 거절된 초대가 있으면 다시 보내지 않음)
  if exists (select 1 from public.biz_invites where profile_id = p_profile and lower(email) = em and declined_at > now() - interval '30 days') then raise exception 'DECLINED_RECENTLY'; end if;
  delete from public.biz_invites where profile_id = p_profile and lower(email) = em and used_at is null;
  insert into public.biz_invites(profile_id, code_hash, label, perms, created_by, expires_at, email)
  values (p_profile, encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
          nullif(left(trim(coalesce(p_label, '')), 30), ''), public.biz_clean_perms(p_perms), me, now() + interval '30 days', em)
  returning id into nid;
  return nid;
end $function$;

-- 받은 초대 목록: 가족 공간 초대 + 계정으로 받은 초대(사업 공간도 「수락」해야 참여)
create or replace function public.biz_family_invites_mine() returns jsonb
 language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); em text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select lower(u.email) into em from auth.users u where u.id = me and u.email_confirmed_at is not null;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', i.id, 'name', p.name, 'from', coalesce(nullif(public._ds_disp(i.created_by), ''), split_part(coalesce(o.email, ''), '@', 1)), 'at', i.created_at,
                                        'kind', case when p.template_key = 'family' then 'fam' else 'store' end) order by i.created_at desc)
    from public.biz_invites i
    join public.biz_profiles p on p.id = i.profile_id
    left join auth.users o on o.id = i.created_by
    where i.used_at is null and i.declined_at is null and i.expires_at > now()
      and ((em is not null and lower(i.email) = em and p.template_key = 'family') or i.invitee = me)
      and public.biz_owner_of(i.profile_id) is distinct from me
      and not exists (select 1 from public.biz_members m where m.profile_id = i.profile_id and m.user_id = me)
  ), '[]'::jsonb);
end $function$;

create or replace function public.biz_family_invite_answer(p_id uuid, p_yes boolean) returns jsonb
 language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); em text; nm text; inv record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select lower(u.email), nullif(left(trim(coalesce(u.raw_user_meta_data->>'display_name', '')), 20), '')
    into em, nm from auth.users u where u.id = me;
  select i.* into inv from public.biz_invites i
   where i.id = p_id and (i.invitee = me or (em is not null and lower(i.email) = em and exists (select 1 from auth.users u where u.id = me and u.email_confirmed_at is not null)))
     and i.used_at is null and i.declined_at is null and i.expires_at > now()
   for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if not p_yes then
    update public.biz_invites set declined_at = now() where id = inv.id;
    return jsonb_build_object('ok', true, 'joined', false);
  end if;
  insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
  values (inv.profile_id, me, coalesce(inv.label, nm, left(public._ds_disp(me), 20), '멤버'), inv.perms, inv.created_by)
  on conflict (profile_id, user_id) do update set perms = excluded.perms;
  update public.biz_invites set used_at = now(), used_by = me where id = inv.id;
  return jsonb_build_object('ok', true, 'joined', true, 'profile', inv.profile_id);
end $function$;

-- 초대 알림: 계정으로 보낸 초대(invitee)도 알림 센터로
create or replace function public._ds_biz_invite_notify() returns trigger
 language plpgsql security definer set search_path to 'public', 'pg_temp' as $function$
declare v_to uuid; v_name text; v_fam boolean;
begin
  select name, coalesce(template_key, '') = 'family' into v_name, v_fam from public.biz_profiles where id = new.profile_id;
  if tg_op = 'INSERT' and (new.email is not null or new.invitee is not null) then
    v_to := new.invitee;
    if v_to is null then select id into v_to from auth.users where lower(email) = lower(new.email) limit 1; end if;
    perform public._ds_notif_put(v_to, 'asset', left(public._ds_disp(new.created_by), 30) || ' 님이 「' || left(coalesce(v_name, '사업장'), 30) || '」 ' || case when v_fam then '가족 장부' else '구성원' end || '로 초대했습니다',
      case when v_fam or new.invitee is not null then '장부를 열어 「수락」을 누르면 참여합니다.' else '초대 메일의 안내에 따라 참여할 수 있습니다.' end, '/semteo/', 'bizinv:' || new.id, new.created_by);
  elsif tg_op = 'UPDATE' and new.used_at is not null and old.used_at is null and new.used_by is not null then
    perform public._ds_notif_put(new.created_by, 'asset', left(public._ds_disp(new.used_by), 30) || ' 님이 「' || left(coalesce(v_name, '사업장'), 30) || '」 초대를 수락했습니다',
      '이제 함께 기록합니다.', '/semteo/', 'bizacc:' || new.id, new.used_by);
  end if;
  return null;
exception when others then
  perform public._ds_notify_fail('_ds_biz_invite_notify', sqlerrm); return null;
end $function$;

-- ── ② 공간 초대 대기 목록 · 재전송 ─────────────────────────────────────
create or replace function public.biz_invites_pending(p_profile uuid) returns jsonb
 language plpgsql stable security definer set search_path to 'public' as $function$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', i.id, 'who', case when i.invitee is not null then public._ds_disp(i.invitee) else i.email end, 'linked', i.invitee is not null,
      'at', i.created_at, 'resend_n', i.resend_n, 'left', greatest(0, 3 - i.resend_n),
      'next_at', case when i.resend_n >= 3 or i.created_at <= now() - interval '30 days' then null else coalesce(i.resent_at, i.mail_sent_at, i.created_at) + interval '1 day' end) order by i.created_at desc)
    from public.biz_invites i
   where i.profile_id = p_profile and i.used_at is null and i.declined_at is null and i.expires_at > now() and (i.email is not null or i.invitee is not null)), '[]'::jsonb);
end $function$;
revoke all on function public.biz_invites_pending(uuid) from public, anon;
grant execute on function public.biz_invites_pending(uuid) to authenticated;

create or replace function public.biz_invite_resend(p_invite uuid) returns jsonb
 language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); inv public.biz_invites%rowtype; v_to uuid; v_name text; v_fam boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into inv from public.biz_invites where id = p_invite for update;
  if not found or public.biz_owner_of(inv.profile_id) is distinct from me or inv.used_at is not null or inv.declined_at is not null or inv.expires_at <= now() then raise exception 'NOT_FOUND'; end if;
  if inv.created_at <= now() - interval '30 days' then raise exception 'RESEND_EXPIRED'; end if;
  if inv.resend_n >= 3 then raise exception 'RESEND_LIMIT'; end if;
  if coalesce(inv.resent_at, inv.mail_sent_at, inv.created_at) > now() - interval '1 day' then
    return jsonb_build_object('ok', false, 'why', 'TOO_SOON', 'next_at', coalesce(inv.resent_at, inv.mail_sent_at, inv.created_at) + interval '1 day');
  end if;
  update public.biz_invites set resend_n = resend_n + 1, resent_at = now(), expires_at = greatest(expires_at, now() + interval '7 days') where id = inv.id;
  select name, coalesce(template_key, '') = 'family' into v_name, v_fam from public.biz_profiles where id = inv.profile_id;
  v_to := inv.invitee; if v_to is null then select id into v_to from auth.users where lower(email) = lower(inv.email) limit 1; end if;
  perform public._ds_notif_put(v_to, 'asset', left(public._ds_disp(me), 30) || ' 님이 「' || left(coalesce(v_name, '사업장'), 30) || '」 초대를 다시 보냈습니다',
    case when v_fam or inv.invitee is not null then '장부를 열어 「수락」 또는 「거절」을 누르시길 바랍니다.' else '초대 메일의 안내에 따라 참여할 수 있습니다.' end, '/semteo/', 'bizinv:' || inv.id || ':r' || (inv.resend_n + 1), me);
  return jsonb_build_object('ok', true, 'resend_n', inv.resend_n + 1, 'left', 2 - inv.resend_n);
end $function$;
revoke all on function public.biz_invite_resend(uuid) from public, anon;
grant execute on function public.biz_invite_resend(uuid) to authenticated;

-- 초대 메일: 처음 한 번 + 재전송한 때마다 한 번(10분 제한 대신). 계정으로 보낸 초대는 그 계정의 메일로
create or replace function public.biz_invite_mail_payload(p_invite uuid) returns jsonb
 language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); inv public.biz_invites%rowtype; pn text; em text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into inv from public.biz_invites where id = p_invite for update;
  if not found or inv.created_by is distinct from me or (inv.email is null and inv.invitee is null) or inv.used_at is not null or inv.expires_at <= now() then raise exception 'INVALID_INVITE'; end if;
  if inv.mail_sent_at is not null and (inv.resent_at is null or inv.mail_sent_at >= inv.resent_at) then raise exception 'MAIL_TOO_SOON'; end if;
  em := inv.email; if em is null then select lower(email) into em from auth.users where id = inv.invitee; end if;
  if em is null then raise exception 'INVALID_INVITE'; end if;
  update public.biz_invites set mail_sent_at = now() where id = inv.id;
  select name into pn from public.biz_profiles where id = inv.profile_id;
  return jsonb_build_object('email', em, 'workplace', pn, 'expires_at', inv.expires_at);
end $function$;

-- ── ②③ 연결 요청: 보낸 기록 · 재전송 · 메일 ───────────────────────────
create or replace function public.ds_link_request(p_target text) returns jsonb
 language plpgsql security definer set search_path to 'public', 'auth' as $function$
declare me uuid := auth.uid(); t text := lower(trim(coalesce(p_target, ''))); other uuid; a uuid; b uuid; lid uuid; st text; rb uuid; who text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if length(t) < 4 or length(t) > 120 then raise exception 'INVALID_TARGET'; end if;
  if (select count(*) from public.ds_link_attempts where user_id = me and at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY_REQUESTS'; end if;
  insert into public.ds_link_attempts(user_id) values (me);
  if (select count(*) from public.ds_links where requested_by = me and status = 'pending') >= 20 then raise exception 'TOO_MANY_PENDING'; end if;
  if position('@' in t) > 0 then
    select id into other from auth.users where lower(email) = t limit 1;
  else
    select user_id into other from public.ds_profiles where lower(ds_code) = t limit 1;
  end if;
  if other is null then return jsonb_build_object('ok', false, 'error', 'NOT_REGISTERED'); end if;
  if other = me then return jsonb_build_object('ok', false, 'error', 'SELF'); end if;
  a := least(me, other); b := greatest(me, other);
  select id, status, requested_by into lid, st, rb from public.ds_links where user_a = a and user_b = b;
  if lid is not null then return jsonb_build_object('ok', true, 'state', st, 'incoming', (st = 'pending' and rb <> me), 'id', lid); end if;
  -- 요청을 취소하고 다시 보내도 같은 사람에게 30일 안에 4번(처음 + 재전송 3번)까지, 하루 1번
  if (select count(*) from public.ds_link_sends where from_id = me and to_id = other and at > now() - interval '30 days') >= 4 then raise exception 'TARGET_LIMIT'; end if;
  if exists (select 1 from public.ds_link_sends where from_id = me and to_id = other and at > now() - interval '1 day') then raise exception 'TARGET_TOO_SOON'; end if;
  insert into public.ds_links(user_a, user_b, requested_by) values (a, b, me) returning id into lid;
  insert into public.ds_link_sends(from_id, to_id) values (me, other);
  who := public._ds_disp(me);
  insert into public.datasmith_notifications(user_id, svc, title, body, href, important)
  values (other, 'os', '함께 쓰기 요청이 왔습니다', who || '님이 함께 쓰기를 요청했습니다. 수락하면 서로 선택한 서비스만 함께 쓸 수 있습니다.', 'ds-link:' || lid::text, true);
  return jsonb_build_object('ok', true, 'state', 'pending', 'id', lid);
end $function$;

create or replace function public.ds_link_resend(p_link uuid) returns jsonb
 language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); l public.ds_links%rowtype; other uuid; last timestamptz; n30 int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into l from public.ds_links where id = p_link and status = 'pending' and requested_by = me for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  other := case when l.user_a = me then l.user_b else l.user_a end;
  if l.created_at <= now() - interval '30 days' then raise exception 'RESEND_EXPIRED'; end if;
  if l.resend_n >= 3 then raise exception 'RESEND_LIMIT'; end if;
  select count(*), max(at) into n30, last from public.ds_link_sends where from_id = me and to_id = other and at > now() - interval '30 days';
  if n30 >= 4 then raise exception 'RESEND_LIMIT'; end if;
  last := greatest(coalesce(last, l.created_at), coalesce(l.resent_at, l.created_at));
  if last > now() - interval '1 day' then return jsonb_build_object('ok', false, 'why', 'TOO_SOON', 'next_at', last + interval '1 day'); end if;
  update public.ds_links set resend_n = resend_n + 1, resent_at = now() where id = l.id;
  insert into public.ds_link_sends(from_id, to_id) values (me, other);
  -- 예전 요청 알림은 그대로 두고 새 알림 한 줄(같은 줄을 다시 안 읽음으로 바꾸지 않음)
  insert into public.datasmith_notifications(user_id, svc, title, body, href, important, event_id)
  values (other, 'os', '함께 쓰기 요청을 다시 보냈습니다', public._ds_disp(me) || '님이 함께 쓰기를 다시 요청했습니다. 내 계정 「함께 쓰기」에서 수락하거나 거절하실 수 있습니다.', 'ds-link:' || l.id::text, true,
          'os:link.request:' || l.id || ':r' || (l.resend_n + 1))
  on conflict do nothing;
  return jsonb_build_object('ok', true, 'resend_n', l.resend_n + 1, 'left', 2 - l.resend_n);
end $function$;
revoke all on function public.ds_link_resend(uuid) from public, anon;
grant execute on function public.ds_link_resend(uuid) to authenticated;

-- 연결 요청 메일(Edge Function link-mail): 요청을 보낸 본인만, 처음 한 번 + 재전송한 때마다 한 번. 받는 주소는 서버가 찾음(요청한 사람에게 보이지 않음)
create or replace function public.ds_link_mail_payload(p_link uuid) returns jsonb
 language plpgsql security definer set search_path to 'public', 'auth' as $function$
declare me uuid := auth.uid(); l public.ds_links%rowtype; other uuid; em text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into l from public.ds_links where id = p_link and status = 'pending' and requested_by = me for update;
  if not found then raise exception 'INVALID_LINK'; end if;
  if l.mail_sent_at is not null and (l.resent_at is null or l.mail_sent_at >= l.resent_at) then raise exception 'MAIL_TOO_SOON'; end if;
  other := case when l.user_a = me then l.user_b else l.user_a end;
  select lower(email) into em from auth.users where id = other;
  if em is null then raise exception 'INVALID_LINK'; end if;
  update public.ds_links set mail_sent_at = now() where id = l.id;
  return jsonb_build_object('email', em, 'from', public._ds_disp(me), 'again', l.resend_n > 0);
end $function$;
revoke all on function public.ds_link_mail_payload(uuid) from public, anon;
grant execute on function public.ds_link_mail_payload(uuid) to authenticated;

create or replace function public.ds_link_list() returns jsonb
 language plpgsql stable security definer set search_path to 'public', 'auth' as $function$
declare me uuid := auth.uid(); r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]'::jsonb) into r from (
    select jsonb_build_object(
      'id', l.id, 'status', l.status, 'mine', l.requested_by = me, 'created_at', l.created_at,
      'other_id', o.oid, 'name', public._ds_disp(o.oid),
      'my', coalesce((select jsonb_object_agg(s.service_key, s.enabled) from public.ds_link_shares s where s.link_id = l.id and s.owner_id = me), '{}'::jsonb),
      'their', coalesce((select jsonb_object_agg(s.service_key, s.enabled) from public.ds_link_shares s where s.link_id = l.id and s.owner_id = o.oid), '{}'::jsonb),
      'my_scope', coalesce((select jsonb_object_agg(s.service_key, s.scope) from public.ds_link_shares s where s.link_id = l.id and s.owner_id = me), '{}'::jsonb),
      'resend_n', l.resend_n,
      'next_at', case when l.status <> 'pending' or l.requested_by <> me or l.resend_n >= 3 or l.created_at <= now() - interval '30 days' then null
                      else greatest(coalesce(l.resent_at, l.created_at), l.created_at) + interval '1 day' end
    ) x
    from public.ds_links l
    cross join lateral (select case when l.user_a = me then l.user_b else l.user_a end oid) o
    where me in (l.user_a, l.user_b)
  ) q;
  return r;
end $function$;

-- ── ④ 초대 링크: 이용자가 직접 보내고, 그 링크로 가입 · 로그인하면 바로 연결 ──
create table if not exists public.ds_link_invites (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  used_at timestamptz,
  used_by uuid references auth.users(id) on delete set null
);
create index if not exists ds_link_invites_by on public.ds_link_invites(created_by, created_at desc);
alter table public.ds_link_invites enable row level security;
revoke all on public.ds_link_invites from public, anon, authenticated;

create or replace function public.ds_link_invite_create() returns text
 language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); tok text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if (select count(*) from public.ds_link_invites where created_by = me and created_at > now() - interval '1 day') >= 10 then raise exception 'TOO_MANY_REQUESTS'; end if;
  tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.ds_link_invites(token_hash, created_by) values (encode(sha256(convert_to(tok, 'UTF8')), 'hex'), me);
  return tok;
end $function$;
revoke all on function public.ds_link_invite_create() from public, anon;
grant execute on function public.ds_link_invite_create() to authenticated;

create or replace function public.ds_link_invite_accept(p_token text) returns jsonb
 language plpgsql security definer set search_path to 'public' as $function$
declare me uuid := auth.uid(); inv public.ds_link_invites%rowtype; a uuid; b uuid; lid uuid; st text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9_-]{16,64}$' then return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if (select count(*) from public.ds_link_attempts where user_id = me and at > now() - interval '1 day') >= 30 then raise exception 'TOO_MANY_REQUESTS'; end if;
  select * into inv from public.ds_link_invites where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found then insert into public.ds_link_attempts(user_id) values (me); return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if inv.created_by = me then return jsonb_build_object('ok', false, 'why', 'SELF'); end if;
  if inv.used_at is not null and inv.used_by is distinct from me then return jsonb_build_object('ok', false, 'why', 'USED'); end if;
  if inv.expires_at <= now() then return jsonb_build_object('ok', false, 'why', 'EXPIRED'); end if;
  a := least(me, inv.created_by); b := greatest(me, inv.created_by);
  select id, status into lid, st from public.ds_links where user_a = a and user_b = b for update;
  if lid is null then
    insert into public.ds_links(user_a, user_b, requested_by, status, accepted_at) values (a, b, inv.created_by, 'accepted', now()) returning id into lid;
  elsif st = 'pending' then
    update public.ds_links set status = 'accepted', accepted_at = now() where id = lid;
  end if;
  update public.ds_link_invites set used_at = coalesce(used_at, now()), used_by = me where id = inv.id;
  perform public._ds_notif_put(inv.created_by, 'os', left(public._ds_disp(me), 30) || ' 님이 초대 링크로 연결했습니다',
    '내 계정 「함께 쓰기」에서 함께 쓸 서비스를 골라 보시길 바랍니다.', '/account.html#share', 'os:link.invite:' || inv.id, me);
  return jsonb_build_object('ok', true, 'name', public._ds_disp(inv.created_by));
end $function$;
revoke all on function public.ds_link_invite_accept(text) from public, anon;
grant execute on function public.ds_link_invite_accept(text) to authenticated;

commit;
select '1235 ok' as ok;
