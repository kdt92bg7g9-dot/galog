-- [1268] 가족 초대 링크 — 한 링크로 여러 사람이 가족 가계부 구성원으로 참여 (2026-11-29 대표 「구성원 초대하기 → 가입 링크 공유 → 그 링크로 가입하면 해당 가족 구성원으로 바로 참여 · 같은 링크로 여러 명」)
--   · 새 표 1개: biz_join_links(초대 링크 — 링크 값은 암호화(해시)해서만 저장, 만든 사람 · 가계부 · 권한 · 만료일(7일) · 끈 때 · 쓰인 횟수)
--   · 새 함수 4개: biz_join_link_create(만든 사람만) · biz_join_link_info(로그인한 사람이 링크가 어느 가족 것인지 확인) ·
--     biz_join_link_accept(「참여하기」를 눌렀을 때 구성원으로 넣음 — 이미 구성원이면 권한을 바꾸지 않음) · biz_join_link_revoke(이 가족의 초대 링크 모두 끄기)
--   · 가족 · 모임 가계부(template_key = 'family')에만 씁니다. 구성원은 30명까지(예전 규칙 그대로). 틀린 링크를 여러 번 넣으면 잠시 막습니다(biz_invite_attempts — 예전 표).
--   · 이미 있는 표 · 함수 · 기록은 바꾸지 않습니다. 되돌리기: sql/1268-fam-join-link-rollback.sql
begin;

create table if not exists public.biz_join_links (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.biz_profiles(id) on delete cascade,
  token_hash text not null unique,
  perms jsonb not null default '{}'::jsonb,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  uses int not null default 0
);
create index if not exists biz_join_links_profile_idx on public.biz_join_links(profile_id, expires_at);
alter table public.biz_join_links enable row level security;   -- 규칙 없음: 화면에서 직접 읽거나 쓸 수 없고 아래 함수로만
revoke all on table public.biz_join_links from public, anon, authenticated;

create or replace function public.biz_join_link_create(p_profile uuid, p_perms jsonb) returns text language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); tok text; n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  if not exists (select 1 from public.biz_profiles p where p.id = p_profile and p.template_key = 'family') then raise exception 'NOT_FAMILY'; end if;
  select count(*) into n from public.biz_join_links where created_by = me and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'TOO_MANY_REQUESTS'; end if;
  select count(*) into n from public.biz_members where profile_id = p_profile;
  if n >= 30 then raise exception 'TOO_MANY_MEMBERS'; end if;
  tok := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  insert into public.biz_join_links(profile_id, token_hash, perms, created_by, expires_at)
  values (p_profile, encode(sha256(convert_to(tok, 'UTF8')), 'hex'), public.biz_clean_perms(coalesce(p_perms, '{}'::jsonb)), me, now() + interval '7 days');
  return tok;
end $$;

-- 링크가 어느 가족 것인지(이름 · 초대한 분 표시 이름만). 틀린 링크는 횟수를 세어 잠시 막음
create or replace function public.biz_join_link_info(p_token text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); l public.biz_join_links%rowtype; pn text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9]{32,64}$' then return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if (select count(*) from public.biz_invite_attempts where user_id = me and at > now() - interval '10 minutes') >= 10 then return jsonb_build_object('ok', false, 'why', 'TOO_MANY'); end if;
  select * into l from public.biz_join_links where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex');
  if not found then insert into public.biz_invite_attempts(user_id) values (me); return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if l.revoked_at is not null then return jsonb_build_object('ok', false, 'why', 'REVOKED'); end if;
  if l.expires_at <= now() then return jsonb_build_object('ok', false, 'why', 'EXPIRED'); end if;
  select name into pn from public.biz_profiles where id = l.profile_id;
  if public.biz_owner_of(l.profile_id) = me then return jsonb_build_object('ok', false, 'why', 'SELF', 'name', pn); end if;
  if exists (select 1 from public.biz_members m where m.profile_id = l.profile_id and m.user_id = me) then return jsonb_build_object('ok', false, 'why', 'MEMBER', 'name', pn, 'profile', l.profile_id); end if;
  return jsonb_build_object('ok', true, 'name', pn, 'by', left(public._ds_disp(l.created_by), 30), 'edit', (l.perms->>'entry') = 'edit');
end $$;

create or replace function public.biz_join_link_accept(p_token text) returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); l public.biz_join_links%rowtype; pn text; nm text; n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if coalesce(p_token, '') !~ '^[A-Za-z0-9]{32,64}$' then return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if (select count(*) from public.biz_invite_attempts where user_id = me and at > now() - interval '10 minutes') >= 10 then return jsonb_build_object('ok', false, 'why', 'TOO_MANY'); end if;
  select * into l from public.biz_join_links where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found then insert into public.biz_invite_attempts(user_id) values (me); return jsonb_build_object('ok', false, 'why', 'INVALID'); end if;
  if l.revoked_at is not null then return jsonb_build_object('ok', false, 'why', 'REVOKED'); end if;
  if l.expires_at <= now() then return jsonb_build_object('ok', false, 'why', 'EXPIRED'); end if;
  select name into pn from public.biz_profiles where id = l.profile_id;
  if public.biz_owner_of(l.profile_id) = me then return jsonb_build_object('ok', false, 'why', 'SELF', 'name', pn); end if;
  if exists (select 1 from public.biz_members m where m.profile_id = l.profile_id and m.user_id = me) then
    return jsonb_build_object('ok', true, 'already', true, 'name', pn, 'profile', l.profile_id);   -- 이미 구성원: 권한은 그대로
  end if;
  select count(*) into n from public.biz_members where profile_id = l.profile_id;
  if n >= 30 then return jsonb_build_object('ok', false, 'why', 'FULL', 'name', pn); end if;
  select nullif(left(trim(coalesce(u.raw_user_meta_data->>'display_name', '')), 20), '') into nm from auth.users u where u.id = me;
  insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
  values (l.profile_id, me, coalesce(nm, left(public._ds_disp(me), 20), '구성원'), l.perms, l.created_by)
  on conflict (profile_id, user_id) do nothing;
  update public.biz_join_links set uses = uses + 1 where id = l.id;
  perform public._ds_notif_put(l.created_by, 'asset', left(public._ds_disp(me), 30) || ' 님이 초대 링크로 「' || left(coalesce(pn, '가족'), 30) || '」에 참여했습니다',
    '가족 수정에서 구성원과 권한을 확인하실 수 있습니다.', '/ledger/', 'asset:famjoin:' || l.id || ':' || me, me);
  return jsonb_build_object('ok', true, 'name', pn, 'profile', l.profile_id);
end $$;

create or replace function public.biz_join_link_revoke(p_profile uuid) returns int language plpgsql security definer set search_path to 'public' as $$
declare me uuid := auth.uid(); n int;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  update public.biz_join_links set revoked_at = now() where profile_id = p_profile and revoked_at is null and expires_at > now();
  get diagnostics n = row_count;
  return n;
end $$;

revoke all on function public.biz_join_link_create(uuid, jsonb), public.biz_join_link_info(text), public.biz_join_link_accept(text), public.biz_join_link_revoke(uuid) from public, anon;
grant execute on function public.biz_join_link_create(uuid, jsonb), public.biz_join_link_info(text), public.biz_join_link_accept(text), public.biz_join_link_revoke(uuid) to authenticated;
commit;
notify pgrst, 'reload schema';
