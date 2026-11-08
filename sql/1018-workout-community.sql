-- =====================================================================
-- DATASMITH v2.54.0 — 1018-workout-community.sql  (Workout 2단계: 커뮤니티 · 실시간 공유 · 좋아요 · 전문가 조언 · 전문가 인증)
-- ■ 선택 실행(1017 을 먼저 실행해야 함). 기존 표·함수는 바꾸지 않고, wk_sessions 에 열 1개(is_public)만 추가합니다.
-- ■ 하는 일
--   wk_community   내 커뮤니티 사용 여부·닉네임(실명·이메일은 공개되지 않음)
--   wk_likes / wk_advice / wk_reports   좋아요 · 전문가 조언 · 신고   (표 직접 접근 없음 — 아래 함수로만)
--   wk_experts / wk_expert_requests     전문가 승인 목록 · 인증 신청(관리자 승인 필요, 거절 시 한 달 뒤 재신청)
--   Storage 비공개 버킷 wk-proofs       인증 자료(명함·재직증명서 등) — 본인과 최고관리자만 열람, 결정 후 파일 삭제
--   함수: wk_community_set · wk_set_public · wk_feed · wk_feed_detail · wk_like_toggle · wk_advice_add · wk_advice_delete · wk_report
--         wk_expert_apply · wk_expert_status · wk_admin_expert_list · wk_admin_expert_decide · wk_admin_expert_revoke · wk_admin_reports · wk_admin_report_handle
-- ■ 공개 범위: 커뮤니티를 「활성화」한 이용자끼리만 서로의 공개 운동을 봅니다. 공개는 이용자가 켠 운동만, 언제든 비활성화하면 즉시 모두 비공개.
--   다른 이용자에게는 닉네임·부위·시간·세트 기록만 보이며 계정 ID·이메일은 내려가지 않습니다.
-- ■ 실행: Supabase SQL Editor 에서 전체 실행(재실행 안전). 되돌리기: sql/1018-workout-community-rollback.sql
-- =====================================================================

alter table public.wk_sessions add column if not exists is_public boolean not null default false;

create table if not exists public.wk_community (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  nickname text check (nickname is null or nickname ~ '^[가-힣A-Za-z0-9_]{2,12}$'),
  updated_at timestamptz not null default now()
);
create unique index if not exists wk_community_nick_uq on public.wk_community (lower(nickname)) where nickname is not null;

create table if not exists public.wk_likes (
  session_id uuid not null references public.wk_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (session_id, user_id)
);
create table if not exists public.wk_advice (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.wk_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists wk_advice_session on public.wk_advice(session_id, created_at);
create table if not exists public.wk_reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('session','advice')),
  target_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 200),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.wk_experts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  field text not null check (char_length(field) between 1 and 30),
  approved_at timestamptz not null default now(),
  approved_by uuid
);
create table if not exists public.wk_expert_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  field text not null check (char_length(field) between 1 and 30),
  intro text not null check (char_length(intro) between 1 and 300),
  proof_path text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 300),
  retry_after timestamptz,
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid
);
create unique index if not exists wk_expert_req_one_pending on public.wk_expert_requests(user_id) where status = 'pending';

alter table public.wk_community enable row level security;
alter table public.wk_likes enable row level security;
alter table public.wk_advice enable row level security;
alter table public.wk_reports enable row level security;
alter table public.wk_experts enable row level security;
alter table public.wk_expert_requests enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where tablename='wk_community' and policyname='wk_community_own') then
    create policy wk_community_own on public.wk_community for select using (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_experts' and policyname='wk_experts_own') then
    create policy wk_experts_own on public.wk_experts for select using (user_id = auth.uid());
  end if;
  if not exists (select 1 from pg_policies where tablename='wk_expert_requests' and policyname='wk_expert_req_own') then
    create policy wk_expert_req_own on public.wk_expert_requests for select using (user_id = auth.uid());
  end if;
end $$;
revoke all on public.wk_community, public.wk_likes, public.wk_advice, public.wk_reports, public.wk_experts, public.wk_expert_requests from anon, authenticated;
grant select on public.wk_community, public.wk_experts, public.wk_expert_requests to authenticated;

-- 공개는 커뮤니티를 켠 이용자만 가능(직접 표를 고쳐도 막힘)
create or replace function public.wk_sessions_public_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_public and not exists (select 1 from public.wk_community c where c.user_id = new.user_id and c.enabled) then new.is_public := false; end if;
  return new;
end $$;
drop trigger if exists wk_sessions_public_guard on public.wk_sessions;
create trigger wk_sessions_public_guard before insert or update of is_public on public.wk_sessions for each row execute function public.wk_sessions_public_guard();

create or replace function public.wk_me_enabled() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select enabled from public.wk_community where user_id = auth.uid()), false) $$;

create or replace function public.wk_community_set(p_enabled boolean, p_nick text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); nk text := nullif(btrim(coalesce(p_nick,'')), '');
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if nk is not null then
    if nk !~ '^[가-힣A-Za-z0-9_]{2,12}$' then raise exception 'NICK_INVALID'; end if;
    if lower(nk) ~ '(admin|datasmith|관리자|관리팀|운영자|운영진|공식)' then raise exception 'NICK_RESERVED'; end if;
    if exists (select 1 from public.wk_community c where lower(c.nickname) = lower(nk) and c.user_id <> me) then raise exception 'NICK_TAKEN'; end if;
  end if;
  if p_enabled and nk is null and not exists (select 1 from public.wk_community where user_id = me and nickname is not null) then raise exception 'NICK_REQUIRED'; end if;
  insert into public.wk_community(user_id, enabled, nickname) values (me, p_enabled, nk)
  on conflict (user_id) do update set enabled = excluded.enabled, nickname = coalesce(excluded.nickname, public.wk_community.nickname), updated_at = now();
  if not p_enabled then update public.wk_sessions set is_public = false where user_id = me and is_public; end if;
  return (select to_jsonb(c) - 'user_id' from public.wk_community c where c.user_id = me);
end $$;

create or replace function public.wk_set_public(p_session uuid, p_public boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare r boolean;
begin
  update public.wk_sessions set is_public = p_public where id = p_session and user_id = auth.uid() returning is_public into r;
  return coalesce(r, false);
end $$;

-- 공통: 공개 운동 요약
create or replace function public.wk_feed(p_limit int default 30)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  return coalesce((select jsonb_agg(x order by x.live desc, x.sort_at desc) from (
    select s.id, c.nickname as nick, e.field as expert, s.sport, s.parts, s.title, s.started_at, s.ended_at, s.duration_sec,
           (s.ended_at is null) as live, coalesce(s.ended_at, s.started_at) as sort_at,
           (select count(*) from public.wk_sets t where t.session_id = s.id) as sets_n,
           (select coalesce(sum(t.reps * t.weight_kg), 0) from public.wk_sets t where t.session_id = s.id) as volume,
           (select count(*) from public.wk_likes l where l.session_id = s.id) as likes,
           exists (select 1 from public.wk_likes l where l.session_id = s.id and l.user_id = me) as liked,
           (select count(*) from public.wk_advice a where a.session_id = s.id) as advice_n,
           (s.user_id = me) as mine
    from public.wk_sessions s
    join public.wk_community c on c.user_id = s.user_id and c.enabled and c.nickname is not null
    left join public.wk_experts e on e.user_id = s.user_id
    where s.is_public and (s.ended_at is not null or s.started_at > now() - interval '6 hours')
    order by (s.ended_at is null) desc, coalesce(s.ended_at, s.started_at) desc
    limit greatest(1, least(coalesce(p_limit, 30), 60))
  ) x), '[]'::jsonb);
end $$;

create or replace function public.wk_feed_detail(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); s record; owner uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  select * into s from public.wk_sessions where id = p_session and is_public;
  if not found or not exists (select 1 from public.wk_community c where c.user_id = s.user_id and c.enabled) then raise exception 'NOT_FOUND'; end if;
  owner := s.user_id;
  return jsonb_build_object(
    'id', s.id, 'mine', owner = me, 'live', s.ended_at is null,
    'sets', (select coalesce(jsonb_agg(jsonb_build_object('exercise_name', t.exercise_name, 'part', t.part, 'set_no', t.set_no, 'reps', t.reps, 'weight_kg', t.weight_kg) order by t.done_at), '[]'::jsonb) from public.wk_sets t where t.session_id = s.id),
    'advice', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'body', a.body, 'created_at', a.created_at, 'nick', c.nickname, 'expert', e.field,
                 'mine', a.user_id = me, 'can_delete', a.user_id = me or owner = me or public.livera_is_super_admin()) order by a.created_at), '[]'::jsonb)
               from public.wk_advice a left join public.wk_community c on c.user_id = a.user_id left join public.wk_experts e on e.user_id = a.user_id where a.session_id = s.id));
end $$;

create or replace function public.wk_like_toggle(p_session uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n int; liked boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  if not exists (select 1 from public.wk_sessions s join public.wk_community c on c.user_id = s.user_id and c.enabled where s.id = p_session and s.is_public) then raise exception 'NOT_FOUND'; end if;
  if exists (select 1 from public.wk_likes where session_id = p_session and user_id = me) then
    delete from public.wk_likes where session_id = p_session and user_id = me; liked := false;
  else insert into public.wk_likes(session_id, user_id) values (p_session, me); liked := true; end if;
  select count(*) into n from public.wk_likes where session_id = p_session;
  return jsonb_build_object('liked', liked, 'count', n);
end $$;

create or replace function public.wk_advice_add(p_session uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); b text := btrim(coalesce(p_body,'')); id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  if not exists (select 1 from public.wk_experts where user_id = me) then raise exception 'NOT_EXPERT'; end if;
  if char_length(b) < 1 or char_length(b) > 500 then raise exception 'BODY_INVALID'; end if;
  if not exists (select 1 from public.wk_sessions s join public.wk_community c on c.user_id = s.user_id and c.enabled where s.id = p_session and s.is_public) then raise exception 'NOT_FOUND'; end if;
  if (select count(*) from public.wk_advice where user_id = me and created_at > now() - interval '1 hour') >= 20 then raise exception 'RATE_LIMIT'; end if;
  insert into public.wk_advice(session_id, user_id, body) values (p_session, me, b) returning wk_advice.id into id;
  return jsonb_build_object('id', id);
end $$;

create or replace function public.wk_advice_delete(p_id uuid)
returns boolean language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); a record;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select a2.*, s.user_id as owner into a from public.wk_advice a2 join public.wk_sessions s on s.id = a2.session_id where a2.id = p_id;
  if not found then return false; end if;
  if a.user_id = me or a.owner = me or public.livera_is_super_admin() then delete from public.wk_advice where id = p_id; return true; end if;
  raise exception 'NO_PERMISSION';
end $$;

create or replace function public.wk_report(p_kind text, p_target uuid, p_reason text)
returns boolean language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if not public.wk_me_enabled() then raise exception 'COMMUNITY_OFF'; end if;
  if p_kind not in ('session','advice') then raise exception 'BAD_KIND'; end if;
  if char_length(btrim(coalesce(p_reason,''))) < 1 then raise exception 'REASON_REQUIRED'; end if;
  if (select count(*) from public.wk_reports where reporter = me and created_at > now() - interval '1 hour') >= 10 then raise exception 'RATE_LIMIT'; end if;
  insert into public.wk_reports(reporter, kind, target_id, reason) values (me, p_kind, p_target, left(btrim(p_reason), 200));
  return true;
end $$;

-- 전문가 인증 ------------------------------------------------------------
create or replace function public.wk_expert_apply(p_field text, p_intro text, p_proof_path text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); last record; id uuid;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.wk_experts where user_id = me) then raise exception 'ALREADY_EXPERT'; end if;
  if exists (select 1 from public.wk_expert_requests where user_id = me and status = 'pending') then raise exception 'ALREADY_PENDING'; end if;
  select * into last from public.wk_expert_requests where user_id = me and status = 'rejected' order by decided_at desc limit 1;
  if found and last.retry_after is not null and last.retry_after > now() then raise exception 'RETRY_AFTER:%', to_char(last.retry_after at time zone 'Asia/Seoul', 'YYYY-MM-DD'); end if;
  if char_length(btrim(coalesce(p_field,''))) < 1 or char_length(btrim(coalesce(p_intro,''))) < 1 then raise exception 'FIELD_REQUIRED'; end if;
  if p_proof_path is null or p_proof_path not like (me::text || '/%') then raise exception 'PROOF_REQUIRED'; end if;
  insert into public.wk_expert_requests(user_id, field, intro, proof_path) values (me, left(btrim(p_field), 30), left(btrim(p_intro), 300), p_proof_path) returning wk_expert_requests.id into id;
  return jsonb_build_object('id', id);
end $$;

create or replace function public.wk_expert_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); e public.wk_experts%rowtype; r public.wk_expert_requests%rowtype; is_e boolean;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into e from public.wk_experts where user_id = me; is_e := found;
  select * into r from public.wk_expert_requests where user_id = me order by created_at desc limit 1;
  return jsonb_build_object('expert', is_e, 'field', case when is_e then e.field end,
    'request', case when r.id is null then null else jsonb_build_object('status', r.status, 'created_at', r.created_at, 'decided_at', r.decided_at, 'retry_after', r.retry_after, 'reject_reason', r.reject_reason) end);
end $$;

create or replace function public.wk_admin_expert_list()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return jsonb_build_object(
    'requests', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'user_id', r.user_id, 'email', u.email, 'nick', c.nickname, 'field', r.field, 'intro', r.intro, 'proof_path', r.proof_path,
                 'status', r.status, 'created_at', r.created_at, 'decided_at', r.decided_at, 'reject_reason', r.reject_reason) order by (r.status = 'pending') desc, r.created_at desc), '[]'::jsonb)
               from public.wk_expert_requests r left join auth.users u on u.id = r.user_id left join public.wk_community c on c.user_id = r.user_id),
    'experts', (select coalesce(jsonb_agg(jsonb_build_object('user_id', e.user_id, 'email', u.email, 'nick', c.nickname, 'field', e.field, 'approved_at', e.approved_at) order by e.approved_at desc), '[]'::jsonb)
               from public.wk_experts e left join auth.users u on u.id = e.user_id left join public.wk_community c on c.user_id = e.user_id));
end $$;

create or replace function public.wk_admin_expert_decide(p_id uuid, p_approve boolean, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r record; path text;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select * into r from public.wk_expert_requests where id = p_id and status = 'pending';
  if not found then raise exception 'NOT_PENDING'; end if;
  path := r.proof_path;
  if p_approve then
    insert into public.wk_experts(user_id, field, approved_by) values (r.user_id, r.field, auth.uid()) on conflict (user_id) do update set field = excluded.field, approved_at = now(), approved_by = auth.uid();
    update public.wk_expert_requests set status = 'approved', decided_at = now(), decided_by = auth.uid(), proof_path = null where id = p_id;
  else
    update public.wk_expert_requests set status = 'rejected', decided_at = now(), decided_by = auth.uid(), reject_reason = left(nullif(btrim(coalesce(p_reason,'')), ''), 300),
           retry_after = now() + interval '30 days', proof_path = null where id = p_id;
  end if;
  return jsonb_build_object('proof_path', path);
end $$;

create or replace function public.wk_admin_expert_revoke(p_user uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  delete from public.wk_experts where user_id = p_user;
  return true;
end $$;

create or replace function public.wk_admin_reports()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'target_id', r.target_id, 'reason', r.reason, 'created_at', r.created_at, 'handled', r.handled,
            'reporter', ru.email, 'target_text', case when r.kind = 'advice' then (select a.body from public.wk_advice a where a.id = r.target_id)
                                                     else (select array_to_string(s.parts, '·') || ' ' || coalesce(s.title,'') from public.wk_sessions s where s.id = r.target_id) end,
            'target_nick', case when r.kind = 'advice' then (select c.nickname from public.wk_advice a join public.wk_community c on c.user_id = a.user_id where a.id = r.target_id)
                                else (select c.nickname from public.wk_sessions s join public.wk_community c on c.user_id = s.user_id where s.id = r.target_id) end)
            order by r.handled, r.created_at desc) from public.wk_reports r left join auth.users ru on ru.id = r.reporter), '[]'::jsonb);
end $$;

create or replace function public.wk_admin_report_handle(p_id uuid, p_hide boolean default false)
returns boolean language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select * into r from public.wk_reports where id = p_id; if not found then return false; end if;
  if p_hide then
    if r.kind = 'advice' then delete from public.wk_advice where id = r.target_id;
    else update public.wk_sessions set is_public = false where id = r.target_id; end if;
  end if;
  update public.wk_reports set handled = true where id = p_id;
  return true;
end $$;

grant execute on function public.wk_community_set(boolean, text), public.wk_set_public(uuid, boolean), public.wk_feed(int), public.wk_feed_detail(uuid), public.wk_like_toggle(uuid),
  public.wk_advice_add(uuid, text), public.wk_advice_delete(uuid), public.wk_report(text, uuid, text), public.wk_expert_apply(text, text, text), public.wk_expert_status(),
  public.wk_admin_expert_list(), public.wk_admin_expert_decide(uuid, boolean, text), public.wk_admin_expert_revoke(uuid), public.wk_admin_reports(), public.wk_admin_report_handle(uuid, boolean) to authenticated;

-- 인증 자료 저장소(비공개) ---------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wk-proofs', 'wk-proofs', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do nothing;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='wk_proofs_insert') then
    create policy wk_proofs_insert on storage.objects for insert to authenticated with check (bucket_id = 'wk-proofs' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='wk_proofs_select') then
    create policy wk_proofs_select on storage.objects for select to authenticated using (bucket_id = 'wk-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.livera_is_super_admin()));
  end if;
  if not exists (select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='wk_proofs_delete') then
    create policy wk_proofs_delete on storage.objects for delete to authenticated using (bucket_id = 'wk-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or public.livera_is_super_admin()));
  end if;
end $$;
