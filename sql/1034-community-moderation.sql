-- =====================================================================
-- DATASMITH v2.78.0 — 1034-community-moderation.sql  (선택 · 커뮤니티 정책 시행 2단계: 서버 검사·신고·제재·이의 제기)
-- ■ 하는 일
--   1) 서버 검사: 산책 파티·산책 친구 쪽지·산책 프로필·(있으면) Workout 조언·닉네임에 글이 저장되기 직전에
--      욕설·비방·위협 표현이면 'policy_violation' 으로 막고, 전화번호·주민번호 형식·이메일·카드·계좌·상세주소는 가려서 저장합니다.
--      (브라우저를 우회해도 서버에서 한 번 더 걸러집니다. 기존에 저장된 글은 바꾸지 않습니다.)
--   2) 신고: 산책 파티 글·파티를 파티원이 신고(community_report). 쪽지 신고(walk_report)는 그대로 쓰고 관리 목록에 같이 모아 봅니다.
--   3) 제재: 경고 / 글쓰기 제한(restrict) / 이용 정지(suspend, 커뮤니티 글쓰기 불가). 기간·사유 기록, 처리 이력(감사 로그) 보존.
--   4) 이의 제기: 제재를 받은 이용자가 14일 안에 1회 이의 제기, 관리자가 수락(해제)/거절.
-- ■ 선행: 992·993(산책 친구·파티) 이 적용되어 있어야 합니다(없는 표는 건너뜁니다). 최고관리자 함수 livera_is_super_admin() 필요.
-- ■ 건드리지 않는 것: 기존 함수·표의 데이터. 새 표 3개·함수·트리거만 추가하고 walk_reports 에 처리 상태 열 2개를 더합니다.
-- ■ 되돌리기: sql/1034-community-moderation-rollback.sql (신고·제재 기록 표도 삭제되므로 필요한 기록은 먼저 백업)
-- =====================================================================
do $$
begin
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
end $$;

-- 1) 표 -----------------------------------------------------------------
create table if not exists public.community_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter    uuid not null references auth.users(id) on delete cascade,
  service     text not null default 'pet' check (service in ('pet')),
  kind        text not null check (kind in ('party_post','party')),
  target_ref  text not null,
  target_user uuid references auth.users(id) on delete set null,
  reason_code text not null check (reason_code in ('abuse','privacy','spam','scam','danger','illegal','other')),
  reason      text check (reason is null or char_length(reason) <= 200),
  snapshot    text,
  status      text not null default 'open' check (status in ('open','actioned','dismissed')),
  action      text,
  note        text,
  handled_by  uuid,
  handled_at  timestamptz,
  created_at  timestamptz not null default now()
);
create unique index if not exists community_reports_dup on public.community_reports (reporter, kind, target_ref) where status = 'open';
create index if not exists community_reports_status on public.community_reports (status, created_at desc);

create table if not exists public.community_sanctions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  level         text not null check (level in ('warn','restrict','suspend')),
  reason        text not null check (char_length(reason) between 2 and 300),
  report_id     text,
  starts_at     timestamptz not null default now(),
  ends_at       timestamptz,
  lifted_at     timestamptz,
  lifted_note   text,
  created_by    uuid,
  created_at    timestamptz not null default now(),
  appeal_text   text check (appeal_text is null or char_length(appeal_text) <= 500),
  appeal_at     timestamptz,
  appeal_status text check (appeal_status is null or appeal_status in ('pending','accepted','rejected')),
  appeal_note   text
);
create index if not exists community_sanctions_user on public.community_sanctions (user_id, created_at desc);

create table if not exists public.community_audit (
  id          bigint generated always as identity primary key,
  actor       uuid,
  action      text not null,
  target_user uuid,
  ref         text,
  detail      text,
  created_at  timestamptz not null default now()
);

alter table public.community_reports   enable row level security;
alter table public.community_sanctions enable row level security;
alter table public.community_audit     enable row level security;
revoke all on public.community_reports, public.community_sanctions, public.community_audit from public, anon, authenticated;

do $$ begin
  if to_regclass('moapet.walk_reports') is not null then
    execute 'alter table moapet.walk_reports add column if not exists status text not null default ''open''';
    execute 'alter table moapet.walk_reports add column if not exists handled_at timestamptz';
  end if;
end $$;

-- 2) 서버 검사 함수 (내부용: 이용자가 직접 호출하지 못하게 권한을 막습니다) -----------------
create or replace function public.cm_bad(t text)
returns boolean language plpgsql immutable set search_path = public as $$
declare x text; s text;
begin
  if t is null or t = '' then return false; end if;
  x := lower(regexp_replace(t, 'shit\s?tzu', '', 'gi'));
  if x ~ '(^|[^가-힣])[시씨쓰]+\s?[발빨]+(놈|년|새끼)?(아|들|이야|이다|임|인)?($|[^가-힣])'
     or x ~ 'ㅅ\s*ㅂ|ㅆ\s*ㅂ|ㅂ\s*ㅅ|ㅈ\s*ㄹ|ㄲ\s*ㅈ|ㅄ'
     or x ~ '(^|[^가-힣])(병\s*신|븅\s*신)|개병신'
     or x ~ '지\s*랄|염\s*병|옘\s*병|미친\s*(놈|년|새끼|개)|또\s*라이'
     or x ~ '개\s*새\s*끼|개\s*새\s*키|개\s*(년|놈)|씹\s*(새|년|놈|할|창|쌔)|좆|존\s*나|졸\s*라|느\s*금\s*마|니\s*(애미|미|엄마)|애미\s*뒤|엿\s*(먹|이나)'
     or x ~ '(죽어|뒤져|뒈져|꺼져)\s*(버려|라|야지|줘)|죽여\s*버|죽여\s*주|죽일\s*(거|꺼|게)|패\s*죽|자살\s*(해|하라|이나)'
     or x ~ '(^|[^a-z])(fuck[a-z]*|f\*+ck|motherfuck[a-z]*|bitch[a-z]*|asshole|bastard|dickhead|shit)($|[^a-z])'
  then return true; end if;
  s := regexp_replace(x, '[[:space:]\.\-_\*~!@#\$%\^&\(\)\+=,;:''"`/\\|\?<>\[\]\{\}]+', '', 'g');
  return s like '%씨발%' or s like '%시발놈%' or s like '%시발년%' or s like '%개새끼%' or s like '%좆같%' or s like '%느금마%' or s like '%지랄하%' or s like '%병신새끼%';
end $$;

create or replace function public.cm_mask(t text)
returns text language plpgsql immutable set search_path = public as $$
declare r text := t;
begin
  if r is null or r = '' then return r; end if;
  r := regexp_replace(r, '(^|[^0-9])[0-9]{6}[-[:space:]]?[1-4][0-9]{6}(?![0-9])', '\1******-*******', 'g');
  r := regexp_replace(r, '(^|[^0-9])(?:[0-9]{4}[-[:space:]]?){3}([0-9]{4})(?![0-9])', '\1****-****-****-\2', 'g');
  r := regexp_replace(r, '(^|[^0-9])01[016789][-. ]?[0-9]{3,4}[-. ]?([0-9]{4})(?![0-9])', '\1010-****-\2', 'g');
  r := regexp_replace(r, '(^|[^0-9])0(?:2|[3-6][1-5])[-. ]?[0-9]{3,4}[-. ]?([0-9]{4})(?![0-9])', '\10**-****-\2', 'g');
  r := regexp_replace(r, '([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})', '\1***@\2', 'g');
  r := regexp_replace(r, '((?:계좌|입금|송금|은행|농협|국민|신한|우리|하나|기업|카카오뱅크|토스뱅크|케이뱅크|새마을|우체국)[^0-9]{0,12})(?:[0-9][- ]?){8,16}[0-9]', '\1********', 'g');
  r := regexp_replace(r, '([가-힣0-9]{1,15}(?:로|길)[[:space:]]?)[0-9]{1,4}(?:-[0-9]{1,4})?', '\1***', 'g');
  return r;
end $$;

create or replace function public.cm_screen(t text, lim int)
returns text language plpgsql immutable set search_path = public as $$
begin
  if t is null then return null; end if;
  if public.cm_bad(t) then raise exception 'policy_violation'; end if;
  return left(public.cm_mask(t), lim);
end $$;

create or replace function public.cm_restricted(u uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.community_sanctions s
                 where s.user_id = u and s.level in ('restrict','suspend') and s.lifted_at is null
                   and s.starts_at <= now() and (s.ends_at is null or s.ends_at > now()))
$$;
revoke all on function public.cm_bad(text), public.cm_mask(text), public.cm_screen(text, int), public.cm_restricted(uuid) from public, anon, authenticated;

-- 3) 저장 직전 검사 트리거 -------------------------------------------------
create or replace function public.cm_trg_walk_messages() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.cm_restricted(NEW.sender) then raise exception 'restricted'; end if;
  NEW.body := public.cm_screen(NEW.body, 300); return NEW;
end $$;
create or replace function public.cm_trg_walk_party_posts() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.cm_restricted(NEW.author) then raise exception 'restricted'; end if;
  NEW.body := public.cm_screen(NEW.body, 500);
  if NEW.data is not null and jsonb_typeof(NEW.data) = 'object' and NEW.data ? 'place' and jsonb_typeof(NEW.data -> 'place') = 'string' then
    NEW.data := jsonb_set(NEW.data, '{place}', to_jsonb(public.cm_screen(NEW.data ->> 'place', 60)));
  end if;
  return NEW;
end $$;
create or replace function public.cm_trg_walk_parties() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.cm_restricted(NEW.leader) then raise exception 'restricted'; end if;
  NEW.title := public.cm_screen(NEW.title, 30); NEW.descr := public.cm_screen(NEW.descr, 200); return NEW;
end $$;
create or replace function public.cm_trg_walk_party_requests() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.cm_restricted(NEW.user_id) then raise exception 'restricted'; end if;
  NEW.msg := public.cm_screen(NEW.msg, 100); return NEW;
end $$;
create or replace function public.cm_trg_walk_profiles() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.cm_bad(NEW.handle) or public.cm_bad(NEW.pet_name) then raise exception 'policy_violation'; end if;
  NEW.bio := public.cm_screen(NEW.bio, 200); return NEW;
end $$;
create or replace function public.cm_trg_wk_advice() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.cm_restricted(NEW.user_id) then raise exception 'restricted'; end if;
  NEW.body := public.cm_screen(NEW.body, 500); return NEW;
end $$;
create or replace function public.cm_trg_wk_community() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if NEW.nickname is not null and public.cm_bad(NEW.nickname) then raise exception 'policy_violation'; end if;
  return NEW;
end $$;
revoke all on function public.cm_trg_walk_messages(), public.cm_trg_walk_party_posts(), public.cm_trg_walk_parties(), public.cm_trg_walk_party_requests(),
  public.cm_trg_walk_profiles(), public.cm_trg_wk_advice(), public.cm_trg_wk_community() from public, anon, authenticated;

do $$
declare t record;
begin
  for t in select * from (values
    ('moapet.walk_messages',      'cm_walk_messages',      'cm_trg_walk_messages',      'insert or update of body'),
    ('moapet.walk_party_posts',   'cm_walk_party_posts',   'cm_trg_walk_party_posts',   'insert or update of body, data'),
    ('moapet.walk_parties',       'cm_walk_parties',       'cm_trg_walk_parties',       'insert or update of title, descr'),
    ('moapet.walk_party_requests','cm_walk_party_requests','cm_trg_walk_party_requests','insert or update of msg'),
    ('moapet.walk_profiles',      'cm_walk_profiles',      'cm_trg_walk_profiles',      'insert or update of handle, pet_name, bio'),
    ('public.wk_advice',          'cm_wk_advice',          'cm_trg_wk_advice',          'insert or update of body'),
    ('public.wk_community',       'cm_wk_community',       'cm_trg_wk_community',       'insert or update of nickname')
  ) as v(tbl, trg, fn, ev)
  loop
    if to_regclass(t.tbl) is not null then
      execute format('drop trigger if exists %I on %s', t.trg, t.tbl);
      execute format('create trigger %I before %s on %s for each row execute function public.%I()', t.trg, t.ev, t.tbl, t.fn);
    end if;
  end loop;
end $$;

-- 4) 신고 (파티원용 — Pet 화면은 moapet 스키마로 호출) ----------------------------
create or replace function moapet.community_report(p_kind text, p_ref text, p_code text, p_reason text default null)
returns boolean language plpgsql security definer set search_path = public, moapet as $$
declare me uuid := auth.uid(); pid uuid; tu uuid; snap text; ref text := btrim(coalesce(p_ref, ''));
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_code not in ('abuse','privacy','spam','scam','danger','illegal','other') then raise exception 'bad_body'; end if;
  if (select count(*) from public.community_reports where reporter = me and created_at > now() - interval '1 hour') >= 10 then raise exception 'rate_limited'; end if;
  if p_kind = 'party_post' then
    select po.party_id, po.author, left(coalesce(po.body, po.data::text, ''), 300) into pid, tu, snap from moapet.walk_party_posts po where po.id = ref::bigint;
  elsif p_kind = 'party' then
    select pa.id, pa.leader, left(pa.title || ' / ' || coalesce(pa.descr, ''), 300) into pid, tu, snap from moapet.walk_parties pa where pa.id = ref::uuid;
  else raise exception 'bad_body'; end if;
  if pid is null then raise exception 'not_found'; end if;
  if not (moapet._wp_is_member(pid, me) or p_kind = 'party') then raise exception 'not_member'; end if;
  if tu = me then raise exception 'not_found'; end if;
  insert into public.community_reports (reporter, kind, target_ref, target_user, reason_code, reason, snapshot)
  values (me, p_kind, ref, tu, p_code, left(nullif(btrim(coalesce(p_reason, '')), ''), 200), snap)
  on conflict do nothing;
  return true;
end $$;
revoke all on function moapet.community_report(text, text, text, text) from public, anon;
grant execute on function moapet.community_report(text, text, text, text) to authenticated;

-- 5) 내 제재 현황 · 이의 제기 (이용자용) -----------------------------------------
create or replace function moapet.community_my_status()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'level', s.level, 'reason', s.reason, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
           'appeal_status', s.appeal_status, 'can_appeal', (s.appeal_status is null and s.starts_at > now() - interval '14 days')) order by s.starts_at desc), '[]'::jsonb)
  from public.community_sanctions s
  where s.user_id = auth.uid() and s.lifted_at is null and (s.ends_at is null or s.ends_at > now())
$$;
create or replace function moapet.community_appeal(p_id uuid, p_text text)
returns boolean language plpgsql security definer set search_path = public as $$
declare s record;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into s from public.community_sanctions where id = p_id and user_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
  if s.appeal_status is not null then raise exception 'already_appealed'; end if;
  if s.starts_at < now() - interval '14 days' then raise exception 'appeal_expired'; end if;
  if char_length(btrim(coalesce(p_text, ''))) < 5 then raise exception 'bad_body'; end if;
  update public.community_sanctions set appeal_text = left(btrim(p_text), 500), appeal_at = now(), appeal_status = 'pending' where id = p_id;
  insert into public.community_audit (actor, action, target_user, ref) values (auth.uid(), 'appeal', s.user_id, p_id::text);
  return true;
end $$;
revoke all on function moapet.community_my_status(), moapet.community_appeal(uuid, text) from public, anon;
grant execute on function moapet.community_my_status(), moapet.community_appeal(uuid, text) to authenticated;

-- 6) 관리자용 (최고관리자만) ------------------------------------------------------
create or replace function public.community_admin_list(p_status text default 'open')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare a jsonb := '[]'::jsonb; b jsonb := '[]'::jsonb;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id::text, 'kind', r.kind, 'ref', r.target_ref, 'code', r.reason_code, 'reason', r.reason, 'snapshot', r.snapshot,
      'status', r.status, 'action', r.action, 'note', r.note, 'created_at', r.created_at, 'handled_at', r.handled_at, 'target_user', r.target_user,
      'target_email', tu.email, 'reporter_email', ru.email,
      'prior', (select count(*) from public.community_sanctions s where s.user_id = r.target_user)) order by r.created_at desc), '[]'::jsonb)
    into a from public.community_reports r left join auth.users tu on tu.id = r.target_user left join auth.users ru on ru.id = r.reporter
    where p_status = 'all' or r.status = p_status;
  if to_regclass('moapet.walk_reports') is not null then
    execute $q$ select coalesce(jsonb_agg(jsonb_build_object('id', 'w:' || w.id, 'kind', 'chat', 'ref', w.target::text, 'code', 'other', 'reason', w.reason, 'snapshot', null,
        'status', w.status, 'action', null, 'note', null, 'created_at', w.created_at, 'handled_at', w.handled_at, 'target_user', w.target,
        'target_email', tu.email, 'reporter_email', ru.email,
        'prior', (select count(*) from public.community_sanctions s where s.user_id = w.target)) order by w.created_at desc), '[]'::jsonb)
      from moapet.walk_reports w left join auth.users tu on tu.id = w.target left join auth.users ru on ru.id = w.reporter
      where $1 = 'all' or w.status = $1 $q$ into b using p_status;
  end if;
  return a || b;
end $$;

create or replace function public.community_admin_act(p_id text, p_action text, p_days int default null, p_note text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare r record; tu uuid; wid bigint; nt text := left(btrim(coalesce(p_note, '')), 300); lvl text; ends timestamptz; hid boolean := false;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  if p_action not in ('dismiss','hide','warn','restrict','suspend') then raise exception 'bad_action'; end if;
  if p_id like 'w:%' then
    wid := substr(p_id, 3)::bigint;
    if to_regclass('moapet.walk_reports') is null then return false; end if;
    execute 'select target from moapet.walk_reports where id = $1' into tu using wid;
    if tu is null then return false; end if;
  else
    select * into r from public.community_reports where id = p_id::uuid;
    if not found then return false; end if;
    tu := r.target_user;
  end if;
  if p_action in ('warn','restrict','suspend') then
    if char_length(nt) < 2 then raise exception 'note_required'; end if;
    if tu is null then raise exception 'no_target'; end if;
    lvl := p_action;
    ends := case when p_action = 'warn' then now() + interval '30 days'
                 when p_days is null then (case when p_action = 'restrict' then now() + interval '7 days' else now() + interval '30 days' end)
                 else now() + make_interval(days => greatest(1, least(p_days, 365))) end;
    insert into public.community_sanctions (user_id, level, reason, report_id, ends_at, created_by) values (tu, lvl, nt, p_id, ends, auth.uid());
  end if;
  if p_action = 'hide' and p_id not like 'w:%' then
    if r.kind = 'party_post' then delete from moapet.walk_party_posts where id = r.target_ref::bigint; hid := true;
    elsif r.kind = 'party' then update moapet.walk_parties set closed = true where id = r.target_ref::uuid; hid := true; end if;
  end if;
  if p_id like 'w:%' then
    execute 'update moapet.walk_reports set status = $2, handled_at = now() where id = $1' using wid, case when p_action = 'dismiss' then 'dismissed' else 'actioned' end;
  else
    update public.community_reports set status = case when p_action = 'dismiss' then 'dismissed' else 'actioned' end, action = p_action, note = nullif(nt, ''), handled_by = auth.uid(), handled_at = now() where id = p_id::uuid;
  end if;
  insert into public.community_audit (actor, action, target_user, ref, detail) values (auth.uid(), 'report_' || p_action, tu, p_id, nullif(nt, ''));
  return true;
end $$;

create or replace function public.community_admin_sanctions()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'user_id', s.user_id, 'email', u.email, 'level', s.level, 'reason', s.reason, 'starts_at', s.starts_at, 'ends_at', s.ends_at,
      'lifted_at', s.lifted_at, 'lifted_note', s.lifted_note, 'appeal_text', s.appeal_text, 'appeal_at', s.appeal_at, 'appeal_status', s.appeal_status, 'appeal_note', s.appeal_note,
      'active', (s.lifted_at is null and (s.ends_at is null or s.ends_at > now()))) order by (s.appeal_status = 'pending') desc nulls last, s.created_at desc)
    from public.community_sanctions s left join auth.users u on u.id = s.user_id), '[]'::jsonb);
end $$;

create or replace function public.community_admin_lift(p_id uuid, p_note text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare s record;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select * into s from public.community_sanctions where id = p_id; if not found then return false; end if;
  update public.community_sanctions set lifted_at = now(), lifted_note = left(btrim(coalesce(p_note, '')), 300) where id = p_id;
  insert into public.community_audit (actor, action, target_user, ref, detail) values (auth.uid(), 'lift', s.user_id, p_id::text, left(btrim(coalesce(p_note, '')), 300));
  return true;
end $$;

create or replace function public.community_admin_appeal(p_id uuid, p_accept boolean, p_note text default null)
returns boolean language plpgsql security definer set search_path = public as $$
declare s record; n text := left(btrim(coalesce(p_note, '')), 300);
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select * into s from public.community_sanctions where id = p_id and appeal_status = 'pending'; if not found then return false; end if;
  if p_accept then
    update public.community_sanctions set appeal_status = 'accepted', appeal_note = n, lifted_at = now(), lifted_note = coalesce(nullif(n, ''), '이의 제기 수락') where id = p_id;
  else
    update public.community_sanctions set appeal_status = 'rejected', appeal_note = n where id = p_id;
  end if;
  insert into public.community_audit (actor, action, target_user, ref, detail) values (auth.uid(), case when p_accept then 'appeal_accept' else 'appeal_reject' end, s.user_id, p_id::text, n);
  return true;
end $$;

create or replace function public.community_admin_audit(p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return coalesce((select jsonb_agg(x) from (select jsonb_build_object('at', a.created_at, 'action', a.action, 'actor', au.email, 'target', tu.email, 'ref', a.ref, 'detail', a.detail) x
    from public.community_audit a left join auth.users au on au.id = a.actor left join auth.users tu on tu.id = a.target_user order by a.id desc limit greatest(1, least(p_limit, 500))) q), '[]'::jsonb);
end $$;

revoke all on function public.community_admin_list(text), public.community_admin_act(text, text, int, text), public.community_admin_sanctions(),
  public.community_admin_lift(uuid, text), public.community_admin_appeal(uuid, boolean, text), public.community_admin_audit(int) from public, anon;
grant execute on function public.community_admin_list(text), public.community_admin_act(text, text, int, text), public.community_admin_sanctions(),
  public.community_admin_lift(uuid, text), public.community_admin_appeal(uuid, boolean, text), public.community_admin_audit(int) to authenticated;

-- 새 함수를 API 가 바로 인식하도록 스키마 캐시를 새로 고칩니다.
notify pgrst, 'reload schema';
