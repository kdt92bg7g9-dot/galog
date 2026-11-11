-- 1109 Business 패밀리: 마스터가 메일로 초대 → 그 메일의 계정은 바로 그 사업장 멤버
-- · 이용자 기록을 바꾸거나 지우지 않습니다(새 칸·새 표·새 함수만 추가, 가입 자동 체험 함수 1개 수정).
-- · 되돌리기: sql/1109-business-family-rollback.sql
-- · 공식 멤버십이 아닙니다(datasmith_memberships 를 건드리지 않음). 사업장 추가·삭제는 기존 규칙대로 마스터만.

alter table public.biz_invites add column if not exists email text;
alter table public.biz_invites add column if not exists mail_sent_at timestamptz;
create index if not exists biz_invites_email_open on public.biz_invites (lower(email)) where email is not null and used_at is null;

-- 패밀리로 시작한 계정 표시(전환 이력 구분용). 직접 쓰기는 막고, 본인 것만 읽습니다.
create table if not exists public.biz_family (
  user_id uuid primary key references auth.users(id) on delete cascade,
  since timestamptz not null default now()
);
alter table public.biz_family enable row level security;
drop policy if exists biz_family_sel on public.biz_family;
create policy biz_family_sel on public.biz_family for select to authenticated using (user_id = auth.uid());
revoke all on public.biz_family from anon, public;
grant select on public.biz_family to authenticated;

-- 마스터: 메일로 초대 만들기 (30일 안에 그 메일 계정이 들어오면 자동 참여)
create or replace function public.biz_invite_email_create(p_profile uuid, p_email text, p_perms jsonb, p_label text)
returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); em text := lower(trim(coalesce(p_email, ''))); n int; nid uuid; my_em text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if public.biz_owner_of(p_profile) is distinct from me then raise exception 'NOT_MASTER'; end if;
  if not public.has_service_access('business') then raise exception 'NO_ACCESS'; end if;
  if em !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or length(em) > 254 then raise exception 'INVALID_EMAIL'; end if;
  select lower(email) into my_em from auth.users where id = me;
  if my_em = em then raise exception 'ALREADY_MASTER'; end if;
  select count(*) into n from public.biz_invites where profile_id = p_profile and used_at is null and expires_at > now();
  if n >= 20 then raise exception 'TOO_MANY_INVITES'; end if;
  select count(*) into n from public.biz_members where profile_id = p_profile;
  if n >= 30 then raise exception 'TOO_MANY_MEMBERS'; end if;
  -- 하루에 만들 수 있는 메일 초대 수(메일 남용 방지)
  select count(*) into n from public.biz_invites where created_by = me and email is not null and created_at > now() - interval '1 day';
  if n >= 20 then raise exception 'TOO_MANY_INVITES'; end if;
  delete from public.biz_invites where profile_id = p_profile and lower(email) = em and used_at is null;
  insert into public.biz_invites(profile_id, code_hash, label, perms, created_by, expires_at, email)
  values (p_profile, encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'hex'),
          nullif(left(trim(coalesce(p_label, '')), 30), ''), public.biz_clean_perms(p_perms), me, now() + interval '30 days', em)
  returning id into nid;
  return nid;
end $$;

-- 메일 발송 함수(send-mail)가 부르는 함수: 초대를 만든 본인만, 10분에 한 번만 내용을 받아 갑니다.
create or replace function public.biz_invite_mail_payload(p_invite uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); inv public.biz_invites%rowtype; pn text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into inv from public.biz_invites where id = p_invite for update;
  if not found or inv.created_by is distinct from me or inv.email is null or inv.used_at is not null or inv.expires_at <= now() then raise exception 'INVALID_INVITE'; end if;
  if inv.mail_sent_at is not null and inv.mail_sent_at > now() - interval '10 minutes' then raise exception 'MAIL_TOO_SOON'; end if;
  update public.biz_invites set mail_sent_at = now() where id = inv.id;
  select name into pn from public.biz_profiles where id = inv.profile_id;
  return jsonb_build_object('email', inv.email, 'workplace', pn, 'expires_at', inv.expires_at);
end $$;

-- 초대받은 사람: 로그인하면 자동으로 불립니다. 확인된 내 메일로 온 초대를 모두 멤버로 바꿉니다.
create or replace function public.biz_family_claim()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); em text; inv record; n int := 0; nm text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select lower(u.email), nullif(left(trim(coalesce(u.raw_user_meta_data->>'display_name', '')), 20), '')
    into em, nm from auth.users u where u.id = me and u.email_confirmed_at is not null;
  if em is null then return jsonb_build_object('joined', 0); end if;
  for inv in select i.* from public.biz_invites i
              where lower(i.email) = em and i.used_at is null and i.expires_at > now()
                and public.biz_owner_of(i.profile_id) is distinct from me
              for update loop
    insert into public.biz_members(profile_id, user_id, display_name, perms, invited_by)
    values (inv.profile_id, me, coalesce(inv.label, nm, '멤버'), inv.perms, inv.created_by)
    on conflict (profile_id, user_id) do update set perms = excluded.perms;
    update public.biz_invites set used_at = now(), used_by = me where id = inv.id;
    n := n + 1;
  end loop;
  -- 일반 멤버십 없이 초대로 시작한 계정만 「패밀리로 시작」 표시
  if n > 0 and not exists (select 1 from public.datasmith_memberships m where m.user_id = me) then
    insert into public.biz_family(user_id) values (me) on conflict do nothing;
  end if;
  return jsonb_build_object('joined', n);
end $$;

-- 내 상태: origin = 패밀리로 시작했는지, member = 지금 참여 중인 사업장이 있는지
create or replace function public.biz_family_state()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'origin', exists (select 1 from public.biz_family f where f.user_id = auth.uid()),
    'member', exists (select 1 from public.biz_members m where m.user_id = auth.uid()),
    'since', (select f.since from public.biz_family f where f.user_id = auth.uid()))
$$;

-- 가입 자동 체험: 메일 초대를 받고 가입하는 사람은 Business 패밀리로 시작하므로 7일 체험을 자동으로 주지 않습니다
-- (나중에 내 계정에서 「통합 계정으로 전환」으로 직접 시작).
create or replace function public.trg_free_trial_on_signup()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if new.email is not null and exists (select 1 from public.biz_invites i where lower(i.email) = lower(new.email) and i.used_at is null and i.expires_at > now()) then
      return new;
    end if;
  exception when others then null; end;
  begin perform public.datasmith_grant_free_trial(new.id); exception when others then null; end;
  return new;
end $$;

revoke all on function public.biz_invite_email_create(uuid, text, jsonb, text), public.biz_invite_mail_payload(uuid), public.biz_family_claim(), public.biz_family_state() from public, anon;
grant execute on function public.biz_invite_email_create(uuid, text, jsonb, text), public.biz_invite_mail_payload(uuid), public.biz_family_claim(), public.biz_family_state() to authenticated;

select '1109 business family ok' as ok;
