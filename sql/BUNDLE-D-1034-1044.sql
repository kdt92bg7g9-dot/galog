-- DATASMITH 아직 안 돌린 SQL 묶음 (1034→1035→1036→1038→1039→1037→1040→1041→1042→1043→1044). 전부 다시 실행해도 안전.

-- ===== 1034-community-moderation =====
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

-- ===== 1035-storage-quota =====
-- =====================================================================
-- DATASMITH v2.80.0 — 1035-storage-quota.sql  (선택 · 이용자별 저장 용량 기준·사용량 계산·초과 시 업로드 차단)
-- ■ 하는 일
--   1) 등급별 기본 용량표 livera_storage_plans — 용량을 두 칸으로 따로 둡니다.
--      · 데이터 칸(db): 앱을 열 때마다 내려받는 데이터(Pet·Asset 데이터, 지금은 Pet 사진 포함). 서버 비용·전송량에 민감해 작게.
--        무료 30MB · Plus 100MB · Premium 300MB · Elite 600MB · Business 1GB · Master 2GB · Super 5GB (Pet 사진을 파일로 옮긴 뒤 낮출 예정)
--      · 파일 칸(file): 사진·증빙·백업 파일. 필요할 때만 받으므로 넉넉하게.
--        무료 50MB · Plus 512MB · Premium 2GB · Elite 5GB · Business 10GB · Master 20GB · Super 50GB
--      → 숫자는 표에서 바로 고칠 수 있습니다(코드를 고칠 필요 없음). 구독 플랜 가격 정책은 이 표만 바꾸면 반영됩니다.
--   2) 추가 용량(과금·이벤트용) livera_storage_extra: 사람별로 용량을 더해 줄 수 있고 만료일을 둘 수 있습니다(결제 연동 시 이 표에 한 줄 기록).
--   3) 어디에 저장된 용량을 세는지 목록 livera_storage_sources: Asset 데이터·Pet 데이터(사진 포함)·Asset 증빙 사진·Asset 백업·Workout 인증 파일.
--      새 서비스가 파일을 저장하게 되면 이 표에 한 줄만 추가하면 됩니다.
--   4) 내 사용량 조회 my_storage_status() — 화면(내 계정 > 저장 용량)이 이 값을 보여 줍니다.
--   5) 초과 시 막는 방법
--      · 사진·파일 업로드(Storage): 파일 칸이 기본 용량에 도달하면 새 업로드만 막습니다(보기·내려받기·삭제는 항상 가능).
--      · Pet·Asset 데이터(사진이 데이터 안에 들어가는 방식): 데이터 칸이 기본 용량의 110%를 넘는 "큰 증가(4KB 초과)"만 막습니다.
--        글자 위주의 작은 수정(4KB 이하)이나 줄어드는 저장은 언제나 통과 → 용량이 가득 차도 기존 기록 수정·삭제는 됩니다.
--   6) 관리자: 용량 상위 이용자 admin_storage_top(), 추가 용량 부여 admin_storage_set_extra() (최고관리자만).
-- ■ 건드리지 않는 것: 기존 데이터·기존 함수·기존 정책. 새 표 3개·함수·트리거 3개·정책 1개만 추가합니다.
-- ■ 주의(솔직하게)
--   · 파일 1개가 올라가는 순간에는 크기를 미리 알 수 없어, 마지막 1개(최대 5MB~25MB 한도)만큼은 기본 용량을 조금 넘을 수 있습니다.
--   · 등급 만료·해지에 따른 자동 하향은 하지 않습니다(멤버십 로직과 맞춰야 함). 지금은 현재 등급값 그대로 계산합니다.
--   · 서버 비용 기준 숫자는 제안값입니다. 실제 사용 패턴을 본 뒤 표의 숫자만 조정하세요.
-- ■ 선행: 1020(livera_memberships)·최고관리자 함수 livera_is_super_admin. 재실행 안전.
-- ■ 되돌리기: sql/1035-storage-quota-rollback.sql
-- =====================================================================
do $$
begin
  if to_regclass('public.livera_memberships') is null then raise exception '먼저 멤버십 표(livera_memberships)가 필요합니다.'; end if;
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
end $$;

-- 1) 등급별 기본 용량 ------------------------------------------------------
create table if not exists public.livera_storage_plans (
  tier        text primary key,
  label       text not null,
  quota_bytes bigint not null check (quota_bytes >= 0),      -- 파일 칸
  db_quota_bytes bigint not null default 0 check (db_quota_bytes >= 0),   -- 데이터 칸
  sort        int not null default 100
);
alter table public.livera_storage_plans add column if not exists db_quota_bytes bigint not null default 0;
alter table public.livera_storage_plans enable row level security;
drop policy if exists storage_plans_read on public.livera_storage_plans;
create policy storage_plans_read on public.livera_storage_plans for select using (true);
revoke all on public.livera_storage_plans from anon, authenticated;
grant select on public.livera_storage_plans to anon, authenticated;
insert into public.livera_storage_plans(tier, label, quota_bytes, db_quota_bytes, sort) values
  ('free',     '무료',     52428800,    31457280,   10),   -- 파일 50MB / 데이터 30MB
  ('plus',     'Plus',     536870912,   104857600,  20),   -- 512MB / 100MB
  ('premium',  'Premium',  2147483648,  314572800,  30),   -- 2GB / 300MB
  ('elite',    'Elite',    5368709120,  629145600,  40),   -- 5GB / 600MB
  ('business', 'Business', 10737418240, 1073741824, 50),   -- 10GB / 1GB
  ('master',   'Master',   21474836480, 2147483648, 60),   -- 20GB / 2GB
  ('super',    'Super',    53687091200, 5368709120, 70)    -- 50GB / 5GB
on conflict (tier) do nothing;

-- 이미 예전 버전으로 표가 만들어져 있던 경우(데이터 칸이 0 으로 남음) 바로잡기: 0 인 칸만 기본값으로 채움(직접 고친 값은 건드리지 않음)
update public.livera_storage_plans p set db_quota_bytes = v.d
from (values ('free',31457280::bigint),('plus',104857600),('premium',314572800),('elite',629145600),('business',1073741824),('master',2147483648),('super',5368709120)) v(t,d)
where p.tier = v.t and p.db_quota_bytes = 0;

-- 2) 추가 용량(과금·이벤트·개별 부여) -------------------------------------
create table if not exists public.livera_storage_extra (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  extra_bytes bigint not null default 0 check (extra_bytes >= 0),      -- 파일 칸 추가
  extra_db_bytes bigint not null default 0 check (extra_db_bytes >= 0), -- 데이터 칸 추가
  expires_at  timestamptz,
  note        text not null default '',
  updated_at  timestamptz not null default now()
);
alter table public.livera_storage_extra add column if not exists extra_db_bytes bigint not null default 0;
alter table public.livera_storage_extra enable row level security;
revoke all on public.livera_storage_extra from anon, authenticated;

-- 3) 용량을 세는 위치 ------------------------------------------------------
create table if not exists public.livera_storage_sources (
  key         text primary key check (key ~ '^[a-z0-9_-]{2,40}$'),
  label       text not null,
  kind        text not null check (kind in ('json_column','bucket')),
  schema_name text,
  table_name  text,
  user_expr   text,      -- 표 별칭 t 기준, 이 행이 누구 것인지 알려주는 식 (예: t.user_id)
  data_col    text,      -- 크기를 잴 열(JSON)
  bucket      text,      -- Storage 버킷 이름(파일 경로 첫 폴더 = 이용자 id)
  active      boolean not null default true
);
alter table public.livera_storage_sources enable row level security;
revoke all on public.livera_storage_sources from anon, authenticated;
insert into public.livera_storage_sources(key,label,kind,schema_name,table_name,user_expr,data_col,bucket) values
  ('asset_data',    'Asset 데이터',        'json_column','livfolio','account_sync_state','t.user_id','entries',null),
  ('pet_data',      'Pet 데이터·사진',      'json_column','moapet','user_state','t.user_id','payload',null),
  ('pet_pet_data',  'Pet 반려동물별 기록',  'json_column','moapet','pet_state','(select p.owner_id from moapet.pets p where p.id = t.pet_id)','payload',null),
  ('asset_evidence','Asset 증빙 사진',     'bucket',null,null,null,null,'evidence'),
  ('asset_backup',  'Asset 백업 파일',     'bucket',null,null,null,null,'assetly-backups'),
  ('workout_proof', 'Workout 인증 파일',   'bucket',null,null,null,null,'wk-proofs')
on conflict (key) do nothing;

-- 4) 계산 함수 -------------------------------------------------------------
create or replace function public.livera_storage_quota(p_uid uuid, p_pool text default 'file')
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select case when p_pool = 'db'
    then coalesce((select p.db_quota_bytes from public.livera_storage_plans p where p.tier = coalesce((select m.tier from public.livera_memberships m where m.user_id = p_uid), 'free')), 31457280)
       + coalesce((select e.extra_db_bytes from public.livera_storage_extra e where e.user_id = p_uid and (e.expires_at is null or e.expires_at > now())), 0)
    else coalesce((select p.quota_bytes from public.livera_storage_plans p where p.tier = coalesce((select m.tier from public.livera_memberships m where m.user_id = p_uid), 'free')), 52428800)
       + coalesce((select e.extra_bytes from public.livera_storage_extra e where e.user_id = p_uid and (e.expires_at is null or e.expires_at > now())), 0)
  end;
$$;

create or replace function public.livera_storage_breakdown(p_uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare s record; b bigint; res jsonb := '[]'::jsonb;
begin
  for s in select * from public.livera_storage_sources where active order by key loop
    b := 0;
    begin
      if s.kind = 'json_column' then
        if to_regclass(format('%I.%I', s.schema_name, s.table_name)) is not null then
          execute format('select coalesce(sum(octet_length(t.%I::text)),0) from %I.%I t where (%s) = $1',
                         s.data_col, s.schema_name, s.table_name, s.user_expr) into b using p_uid;
        end if;
      elsif to_regclass('storage.objects') is not null then
        select coalesce(sum(coalesce((o.metadata->>'size')::bigint, 0)), 0) into b
          from storage.objects o where o.bucket_id = s.bucket and o.name like p_uid::text || '/%';
      end if;
    exception when others then b := 0;   -- 한 곳이 실패해도 전체 계산·저장이 멈추지 않게
    end;
    res := res || jsonb_build_array(jsonb_build_object('key', s.key, 'label', s.label, 'bytes', b,
                                                       'pool', case when s.kind = 'json_column' then 'db' else 'file' end));
  end loop;
  return res;
end $$;

create or replace function public.livera_storage_used(p_uid uuid, p_pool text default 'file')
returns bigint language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(sum((x->>'bytes')::bigint), 0)::bigint from jsonb_array_elements(public.livera_storage_breakdown(p_uid)) x
   where x->>'pool' = p_pool;
$$;
revoke all on function public.livera_storage_quota(uuid, text), public.livera_storage_breakdown(uuid), public.livera_storage_used(uuid, text) from public, anon, authenticated;

-- 5) 내 용량 현황(화면용) --------------------------------------------------
create or replace function public.my_storage_status()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid(); t text; br jsonb; dq bigint; fq bigint; du bigint; fu bigint; ds text; fs text;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select coalesce((select m.tier from public.livera_memberships m where m.user_id = uid), 'free') into t;
  br := public.livera_storage_breakdown(uid);
  dq := public.livera_storage_quota(uid, 'db'); fq := public.livera_storage_quota(uid, 'file');
  select coalesce(sum((x->>'bytes')::bigint) filter (where x->>'pool' = 'db'), 0), coalesce(sum((x->>'bytes')::bigint) filter (where x->>'pool' = 'file'), 0) into du, fu from jsonb_array_elements(br) x;
  ds := case when du >= dq then 'full' when du >= dq * 0.8 then 'warn' else 'ok' end;
  fs := case when fu >= fq then 'full' when fu >= fq * 0.8 then 'warn' else 'ok' end;
  return jsonb_build_object('tier', t,
    'tier_label', coalesce((select label from public.livera_storage_plans where tier = t), t),
    'db',   jsonb_build_object('quota', dq, 'used', du, 'pct', case when dq > 0 then round(du * 100.0 / dq, 1) else 100 end, 'state', ds),
    'file', jsonb_build_object('quota', fq, 'used', fu, 'pct', case when fq > 0 then round(fu * 100.0 / fq, 1) else 100 end, 'state', fs),
    'state', case when 'full' in (ds, fs) then 'full' when 'warn' in (ds, fs) then 'warn' else 'ok' end,
    'items', br);
end $$;
revoke all on function public.my_storage_status() from public, anon;
grant execute on function public.my_storage_status() to authenticated;

-- 6) 차단 ------------------------------------------------------------------
-- 6-1) 파일 업로드(Storage): 목록에 있는 버킷에 새 파일을 올릴 때, 이미 기본 용량에 도달했으면 막음
create or replace function public.livera_storage_upload_ok(p_bucket text)
returns boolean language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return true; end if;
  if not exists (select 1 from public.livera_storage_sources s where s.active and s.kind = 'bucket' and s.bucket = p_bucket) then return true; end if;
  return public.livera_storage_used(uid, 'file') < public.livera_storage_quota(uid, 'file');
end $$;
revoke all on function public.livera_storage_upload_ok(text) from public, anon;
grant execute on function public.livera_storage_upload_ok(text) to authenticated;
do $$ begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists livera_quota_insert on storage.objects';
    execute 'create policy livera_quota_insert on storage.objects as restrictive for insert to authenticated with check (public.livera_storage_upload_ok(bucket_id))';
  end if;
end $$;

-- 6-2) 데이터 안에 사진이 들어가는 저장(Pet·Asset): 큰 증가만 기본 용량의 110% 에서 막음
create or replace function public.livera_quota_guard()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare col text := tg_argv[0]; uid uuid := auth.uid(); nw bigint; od bigint := 0; delta bigint;
begin
  if uid is null then return new; end if;                       -- 서버 점검·관리 작업은 통과
  nw := coalesce(octet_length(to_jsonb(new) ->> col), 0);
  if tg_op = 'UPDATE' then od := coalesce(octet_length(to_jsonb(old) ->> col), 0); end if;
  delta := nw - od;
  if delta <= 4096 then return new; end if;                      -- 줄어들거나 작은 글자 수정은 항상 통과
  if public.livera_storage_used(uid, 'db') + delta > public.livera_storage_quota(uid, 'db') * 1.1 then
    raise exception 'quota_exceeded';
  end if;
  return new;
end $$;
revoke all on function public.livera_quota_guard() from public, anon, authenticated;
do $$ declare r record; begin
  for r in select * from (values ('livfolio','account_sync_state','entries'),('moapet','user_state','payload'),('moapet','pet_state','payload')) v(sch,tbl,col) loop
    if to_regclass(format('%I.%I', r.sch, r.tbl)) is not null then
      execute format('drop trigger if exists livera_quota_guard on %I.%I', r.sch, r.tbl);
      execute format('create trigger livera_quota_guard before insert or update on %I.%I for each row execute function public.livera_quota_guard(%L)', r.sch, r.tbl, r.col);
    end if;
  end loop;
end $$;

-- 7) 관리자 ----------------------------------------------------------------
create or replace function public.admin_storage_set_extra(p_user uuid, p_extra_bytes bigint, p_days int default null, p_note text default '', p_extra_db_bytes bigint default 0)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  if p_extra_bytes is null or p_extra_bytes < 0 or p_extra_bytes > 1099511627776 then raise exception 'invalid_bytes'; end if;
  insert into public.livera_storage_extra(user_id, extra_bytes, extra_db_bytes, expires_at, note, updated_at)
  values (p_user, p_extra_bytes, greatest(0, coalesce(p_extra_db_bytes, 0)), case when p_days is null then null else now() + make_interval(days => p_days) end, left(coalesce(p_note, ''), 200), now())
  on conflict (user_id) do update set extra_bytes = excluded.extra_bytes, extra_db_bytes = excluded.extra_db_bytes, expires_at = excluded.expires_at, note = excluded.note, updated_at = now();
  return jsonb_build_object('ok', true, 'file_quota', public.livera_storage_quota(p_user, 'file'), 'db_quota', public.livera_storage_quota(p_user, 'db'));
end $$;

drop function if exists public.admin_storage_top(int);
create or replace function public.admin_storage_top(p_limit int default 30)
returns table(r_user uuid, r_email text, r_tier text, r_db_used bigint, r_db_quota bigint, r_file_used bigint, r_file_quota bigint)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  return query
    select x.id, x.email::text, x.tier, x.du, x.dq, x.fu, x.fq
    from (select a.id, a.email, coalesce(m.tier, 'free') as tier,
                 public.livera_storage_used(a.id, 'db') as du, public.livera_storage_quota(a.id, 'db') as dq,
                 public.livera_storage_used(a.id, 'file') as fu, public.livera_storage_quota(a.id, 'file') as fq
          from (select id, email from auth.users order by last_sign_in_at desc nulls last limit 500) a
          left join public.livera_memberships m on m.user_id = a.id) x
    order by (x.du + x.fu) desc limit greatest(1, least(p_limit, 200));
end $$;
revoke all on function public.admin_storage_set_extra(uuid, bigint, int, text, bigint), public.admin_storage_top(int) from public, anon;
grant execute on function public.admin_storage_set_extra(uuid, bigint, int, text, bigint), public.admin_storage_top(int) to authenticated;

notify pgrst, 'reload schema';

-- ===== 1036-cnc-service =====
-- =====================================================================
-- DATASMITH v2.81.0 — 1036-cnc-service.sql  (DATASMITH C&C 경조사 장부 — C&C 이용에 필요)
-- ■ 하는 일
--   1) 서비스 목록 livera_services 에 'cnc' 추가 → 멤버십 등급별 선택 개수가 서비스 수에 맞춰 자동 계산(1020 방식)
--   2) 이용 권한 표 livera_entitlements 가 'cnc' 키를 허용하도록 제약 확장
--   3) 경조사 기록 표 cnc_entries (본인만 읽기·쓰기 RLS, 입력값 길이·범위 제한, 같은 사람이 5,000건까지)
--   4) 통합 백업 cnc_export / cnc_import (같은 id 는 백업 내용으로 덮어쓰고, 백업에 없는 현재 기록은 지우지 않음)
-- ■ 등급별 선택 개수(자동·표 숫자 없음): 서비스 5개(Business 제외) 기준 Plus 2 · Premium 3 · Elite 4 · Master 전체 5 (이전 1·2·3·4)
-- ■ 건드리지 않는 것: 기존 서비스·데이터·함수. (등급별 선택 개수는 앞으로의 Redeem·변경부터 서비스 수 6개 기준으로 계산됩니다.
--   기존 회원의 등급·만료일·이용 중인 서비스는 바뀌지 않으며, Master·Super 등급은 C&C 도 자동으로 열립니다.)
-- ■ 선행: 1020(livera_services)·1033. ■ 재실행 안전. ■ 되돌리기: sql/1036-cnc-service-rollback.sql
-- ■ 개인정보: 지인 이름·관계·금액 같은 "제3자 정보"가 들어가므로 연락처·계좌번호는 받지 않습니다(화면 안내 + 자동 마스킹).
-- =====================================================================
do $$ begin
  if to_regclass('public.livera_services') is null then raise exception '먼저 1020-membership-scaling.sql 을 실행해 주세요.'; end if;
end $$;

insert into public.livera_services(key, label, sort, counted) values ('cnc', 'DATASMITH C&C', 50, true) on conflict (key) do nothing;

alter table public.livera_entitlements drop constraint if exists livera_entitlements_service_key_check;
alter table public.livera_entitlements drop constraint if exists livera_entitlements_service_chk;
do $$ declare c record; begin
  for c in select conname from pg_constraint where conrelid = 'public.livera_entitlements'::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%service_key%' loop
    execute format('alter table public.livera_entitlements drop constraint %I', c.conname);
  end loop;
end $$;
alter table public.livera_entitlements add constraint livera_entitlements_service_chk
  check (service_key in ('livfolio','moapet','resume','business','workout','cnc')) not valid;

-- 경조사 기록 ------------------------------------------------------------
create table if not exists public.cnc_entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  direction   text not null default 'out' check (direction in ('out','in')),            -- out: 내가 보낸 마음 · in: 내가 받은 마음
  kind        text not null default 'wedding' check (kind in ('wedding','funeral','baby','birthday','housewarm','etc')),
  event_date  date not null check (event_date between date '1990-01-01' and date '2100-12-31'),
  person      text not null check (char_length(btrim(person)) between 1 and 30),
  relation    text not null default 'etc' check (relation in ('family','relative','friend','work','acquaint','etc')),
  amount      bigint not null default 0 check (amount between 0 and 1000000000),
  gift        text not null default 'cash' check (gift in ('cash','gift','wreath','etc')),
  attended    boolean not null default true,
  memo        text check (memo is null or char_length(memo) <= 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists cnc_entries_user_date on public.cnc_entries(user_id, event_date desc);
create index if not exists cnc_entries_user_person on public.cnc_entries(user_id, person);

create or replace function public.cnc_entries_guard() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.person := btrim(new.person); new.updated_at := now();
  if tg_op = 'INSERT' and (select count(*) from public.cnc_entries where user_id = new.user_id) >= 5000 then raise exception 'cnc_limit_reached'; end if;
  return new;
end $$;
drop trigger if exists cnc_entries_guard on public.cnc_entries;
create trigger cnc_entries_guard before insert or update on public.cnc_entries for each row execute function public.cnc_entries_guard();

alter table public.cnc_entries enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cnc_entries' and policyname = 'cnc_entries_own') then
    create policy cnc_entries_own on public.cnc_entries for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;
revoke all on public.cnc_entries from anon;
grant select, insert, update, delete on public.cnc_entries to authenticated;

-- 백업 ------------------------------------------------------------------
create or replace function public.cnc_export() returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object('app','datasmith-cnc','version',1,'exported_at',to_char(now(),'YYYY-MM-DD"T"HH24:MI:SS'),
    'entries', (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.event_date, t.created_at), '[]'::jsonb) from public.cnc_entries t where t.user_id = me));
end $$;

create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.cnc_entries(id,user_id,direction,kind,event_date,person,relation,amount,gift,attended,memo)
    values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), (r->>'event_date')::date, r->>'person',
            coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), r->>'memo')
    on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, event_date=excluded.event_date, person=excluded.person,
      relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, memo=excluded.memo
      where public.cnc_entries.user_id = me;
    n := n + 1;
  end loop;
  return jsonb_build_object('entries', n);
end $$;
grant execute on function public.cnc_export() to authenticated;
grant execute on function public.cnc_import(jsonb) to authenticated;

notify pgrst, 'reload schema';

-- ===== 1038-cnc-contacts =====
-- =====================================================================
-- DATASMITH v2.83.0 — 1038-cnc-contacts.sql  (C&C 주소록: 이름·연락처·계좌 — 선택, 주소록 기능에 필요)
-- ■ 하는 일
--   1) cnc_contacts 표: 지인 이름·전화번호·관계·은행·계좌번호·예금주·메모 (본인만 읽기·쓰기 RLS, 5,000명 한도, 입력 길이 제한)
--   2) 주민등록번호 형태(6자리-성별 1자리+6자리)는 어느 칸에도 저장되지 않도록 서버에서 거절(고유식별정보 보호)
--   3) 통합 백업 cnc_export / cnc_import 에 주소록(contacts)을 함께 담도록 교체(기존 entries 동작은 그대로, 옛 백업 파일도 그대로 복원됨)
-- ■ 건드리지 않는 것: 기존 경조사 기록·다른 서비스·권한. ■ 선행: 1036. ■ 재실행 안전. ■ 되돌리기: sql/1038-cnc-contacts-rollback.sql
-- ■ 개인정보: 이용자가 본인 계정 안에 보관하는 "제3자 연락처·계좌" 입니다. 다른 이용자에게 보이지 않고, 관리자 화면에도 노출되지 않으며,
--   서비스 안에서 문자·전화 발송 등 지인에게 연락하는 기능은 없습니다. 방침·약관에 반영되어 있습니다.
-- =====================================================================
do $$ begin
  if to_regclass('public.cnc_entries') is null then raise exception '먼저 1036-cnc-service.sql 을 실행해 주세요.'; end if;
end $$;

create table if not exists public.cnc_contacts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 30),
  phone       text check (phone is null or char_length(phone) <= 30),
  relation    text not null default 'etc' check (relation in ('family','relative','friend','work','acquaint','etc')),
  bank        text check (bank is null or char_length(bank) <= 20),
  account_no  text check (account_no is null or char_length(account_no) <= 40),
  holder      text check (holder is null or char_length(holder) <= 30),
  memo        text check (memo is null or char_length(memo) <= 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists cnc_contacts_user_name on public.cnc_contacts(user_id, name);

create or replace function public.cnc_contacts_guard() returns trigger language plpgsql security invoker set search_path = public as $$
declare t text;
begin
  new.name := btrim(new.name); new.updated_at := now();
  new.phone := nullif(btrim(coalesce(new.phone, '')), ''); new.bank := nullif(btrim(coalesce(new.bank, '')), '');
  new.account_no := nullif(btrim(coalesce(new.account_no, '')), ''); new.holder := nullif(btrim(coalesce(new.holder, '')), ''); new.memo := nullif(btrim(coalesce(new.memo, '')), '');
  t := concat_ws(' ', new.name, new.phone, new.bank, new.account_no, new.holder, new.memo);
  if t ~ '(^|[^0-9])[0-9]{6}[ -]?[1-8][0-9]{6}([^0-9]|$)' then raise exception 'cnc_rrn_blocked'; end if;
  if tg_op = 'INSERT' and (select count(*) from public.cnc_contacts where user_id = new.user_id) >= 5000 then raise exception 'cnc_contacts_limit'; end if;
  return new;
end $$;
drop trigger if exists cnc_contacts_guard on public.cnc_contacts;
create trigger cnc_contacts_guard before insert or update on public.cnc_contacts for each row execute function public.cnc_contacts_guard();

alter table public.cnc_contacts enable row level security;
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'cnc_contacts' and policyname = 'cnc_contacts_own') then
    create policy cnc_contacts_own on public.cnc_contacts for all using (user_id = auth.uid()) with check (user_id = auth.uid());
  end if;
end $$;
revoke all on public.cnc_contacts from anon;
grant select, insert, update, delete on public.cnc_contacts to authenticated;

-- 백업(주소록 포함) -------------------------------------------------------
create or replace function public.cnc_export() returns jsonb language plpgsql stable security invoker set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_authenticated'; end if;
  return jsonb_build_object('app','datasmith-cnc','version',2,'exported_at',to_char(now(),'YYYY-MM-DD"T"HH24:MI:SS'),
    'entries',  (select coalesce(jsonb_agg(to_jsonb(t) - 'user_id' order by t.event_date, t.created_at), '[]'::jsonb) from public.cnc_entries t where t.user_id = me),
    'contacts', (select coalesce(jsonb_agg(to_jsonb(c) - 'user_id' order by c.name, c.created_at), '[]'::jsonb) from public.cnc_contacts c where c.user_id = me));
end $$;

create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; nc int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.cnc_entries(id,user_id,direction,kind,event_date,person,relation,amount,gift,attended,memo)
    values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), (r->>'event_date')::date, r->>'person',
            coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), r->>'memo')
    on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, event_date=excluded.event_date, person=excluded.person,
      relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, memo=excluded.memo
      where public.cnc_entries.user_id = me;
    n := n + 1;
  end loop;
  for r in select * from jsonb_array_elements(coalesce(p_json->'contacts','[]'::jsonb)) loop
    insert into public.cnc_contacts(id,user_id,name,phone,relation,bank,account_no,holder,memo)
    values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, r->>'name', r->>'phone', coalesce(r->>'relation','etc'), r->>'bank', r->>'account_no', r->>'holder', r->>'memo')
    on conflict (id) do update set name=excluded.name, phone=excluded.phone, relation=excluded.relation, bank=excluded.bank,
      account_no=excluded.account_no, holder=excluded.holder, memo=excluded.memo
      where public.cnc_contacts.user_id = me;
    nc := nc + 1;
  end loop;
  return jsonb_build_object('entries', n, 'contacts', nc);
end $$;
grant execute on function public.cnc_export() to authenticated;
grant execute on function public.cnc_import(jsonb) to authenticated;
notify pgrst, 'reload schema';

-- ===== 1039-cnc-kind-label =====
-- =====================================================================
-- DATASMITH v2.85.0 — 1039-cnc-kind-label.sql  (C&C 「기타」 경조사 직접 입력 이름 — 선택)
-- ■ 하는 일: cnc_entries 에 kind_label(최대 20자) 칸 추가 — 구분이 「기타」일 때 이용자가 적은 이름(예: 상견례·입학식·퇴임식)을 저장.
--   통합 백업(cnc_export/cnc_import)에도 포함. 구분이 기타가 아니면 자동으로 비웁니다.
-- ■ 건드리지 않는 것: 기존 기록(그대로 유지)·다른 표. ■ 선행: 1036(주소록 1038 이 있으면 함께 백업). ■ 재실행 안전. ■ 되돌리기: sql/1039-cnc-kind-label-rollback.sql
-- ■ 이 SQL 이 없어도 직접 입력은 동작합니다(이름이 메모 앞에 「[상견례]」로 저장됨).
-- =====================================================================
do $$ begin
  if to_regclass('public.cnc_entries') is null then raise exception '먼저 1036-cnc-service.sql 을 실행해 주세요.'; end if;
end $$;
alter table public.cnc_entries add column if not exists kind_label text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'cnc_entries_kind_label_chk') then
    alter table public.cnc_entries add constraint cnc_entries_kind_label_chk check (kind_label is null or char_length(kind_label) <= 20);
  end if;
end $$;

create or replace function public.cnc_entries_guard() returns trigger language plpgsql security invoker set search_path = public as $$
begin
  new.person := btrim(new.person); new.updated_at := now();
  new.kind_label := case when new.kind = 'etc' then nullif(btrim(coalesce(new.kind_label, '')), '') else null end;
  if tg_op = 'INSERT' and (select count(*) from public.cnc_entries where user_id = new.user_id) >= 5000 then raise exception 'cnc_limit_reached'; end if;
  return new;
end $$;

create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; nc int := 0; r jsonb;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    insert into public.cnc_entries(id,user_id,direction,kind,kind_label,event_date,person,relation,amount,gift,attended,memo)
    values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), r->>'kind_label', (r->>'event_date')::date, r->>'person',
            coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), r->>'memo')
    on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, kind_label=excluded.kind_label, event_date=excluded.event_date, person=excluded.person,
      relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, memo=excluded.memo
      where public.cnc_entries.user_id = me;
    n := n + 1;
  end loop;
  if to_regclass('public.cnc_contacts') is not null then
    for r in select * from jsonb_array_elements(coalesce(p_json->'contacts','[]'::jsonb)) loop
      insert into public.cnc_contacts(id,user_id,name,phone,relation,bank,account_no,holder,memo)
      values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, r->>'name', r->>'phone', coalesce(r->>'relation','etc'), r->>'bank', r->>'account_no', r->>'holder', r->>'memo')
      on conflict (id) do update set name=excluded.name, phone=excluded.phone, relation=excluded.relation, bank=excluded.bank,
        account_no=excluded.account_no, holder=excluded.holder, memo=excluded.memo
        where public.cnc_contacts.user_id = me;
      nc := nc + 1;
    end loop;
  end if;
  return jsonb_build_object('entries', n, 'contacts', nc);
end $$;
grant execute on function public.cnc_import(jsonb) to authenticated;
notify pgrst, 'reload schema';

-- ===== 1037-service-feedback =====
-- =====================================================================
-- DATASMITH v2.82.0 — 1037-service-feedback.sql  (서비스 평가 · 희망 구독료 설문 — 선택)
-- ■ 하는 일
--   1) ds_feedback 표: 이용자가 남긴 별점(1~5)·유료 전환 시 희망 월 구독료·한 줄 의견 (본인 외에는 최고관리자 집계로만 열람, 표 직접 접근 불가)
--   2) ds_feedback_config: 설문 단계(early 초창기=여러 번 / paid 유료화 후=1번)·간격 설정 1줄
--   3) ds_feedback_my_state(서비스) — 이 이용자에게 지금 설문을 보여도 되는지(불쾌하지 않은 간격) 판단
--   4) ds_feedback_submit — 제출 / 나중에 / 다시 보지 않기 기록 (서비스당 12시간에 1건까지)
--   5) 최고관리자 전용: ds_feedback_summary(집계) · ds_feedback_list(표·CSV용, 이메일 없이 익명 코드) · ds_feedback_set_phase(단계 변경)
-- ■ 건드리지 않는 것: 기존 표·함수·서비스 데이터. ■ 재실행 안전. ■ 되돌리기: sql/1037-service-feedback-rollback.sql
-- ■ 개인정보: 이메일을 저장하지 않고 user_id 만 보관(탈퇴 시 함께 삭제). 의견란에는 연락처·계좌를 적지 말라고 안내하고 숫자 6자리 이상은 서버에서 *** 처리합니다.
-- ■ 요금 안내: 이 설문은 "의견 수집"이며 실제 요금을 약속하지 않습니다(화면에도 표시).
-- =====================================================================
do $$ begin
  if to_regprocedure('public.livera_is_super_admin()') is null then raise exception '먼저 최고관리자 함수(livera_is_super_admin)가 필요합니다.'; end if;
end $$;

create table if not exists public.ds_feedback_config (
  id           int primary key default 1 check (id = 1),
  phase        text not null default 'early' check (phase in ('early','paid')),
  min_seconds  int  not null default 180  check (min_seconds between 30 and 3600),   -- 서비스에 머문 시간(초) 이상
  min_visits   int  not null default 3    check (min_visits between 1 and 50),       -- 방문 횟수 이상
  cooldown_days int not null default 7    check (cooldown_days between 1 and 365),   -- 이전 표시 후 최소 간격(일)
  max_prompts  int  not null default 6    check (max_prompts between 1 and 50),      -- early 단계에서 서비스당 최대 표시 수
  updated_at   timestamptz not null default now()
);
insert into public.ds_feedback_config(id) values (1) on conflict (id) do nothing;
alter table public.ds_feedback_config enable row level security;
revoke all on public.ds_feedback_config from anon, authenticated;

create table if not exists public.ds_feedback (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  service     text not null check (service ~ '^[a-z]{2,20}$'),
  action      text not null check (action in ('submit','later','never')),
  stars       int check (stars between 1 and 5),
  intent      text check (intent in ('yes','maybe','no')),                       -- 유료가 되어도 계속 쓸 의향
  price_band  text check (price_band in ('free','p1','p2','p3','p4','p5','custom')), -- free 무료만 · p1 ~3천 · p2 3~5천 · p3 5천~1만 · p4 1~2만 · p5 2만 초과
  price_krw   int check (price_krw between 0 and 1000000),                      -- 직접 입력한 월 금액(원)
  comment     text check (comment is null or char_length(comment) <= 300),
  phase       text not null default 'early',
  app_version text check (app_version is null or char_length(app_version) <= 20),
  created_at  timestamptz not null default now(),
  check (action <> 'submit' or stars is not null)
);
create index if not exists ds_feedback_user_svc on public.ds_feedback(user_id, service, created_at desc);
create index if not exists ds_feedback_svc_time on public.ds_feedback(service, created_at desc);
alter table public.ds_feedback enable row level security;
revoke all on public.ds_feedback from anon, authenticated;   -- 표 직접 접근 없음 — 아래 함수로만

-- 지금 이 이용자에게 설문을 보여도 되는가 ---------------------------------
create or replace function public.ds_feedback_my_state(p_service text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); c public.ds_feedback_config; shown int; last_at timestamptz; last_sub timestamptz; nv boolean; elig boolean := true;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  select * into c from public.ds_feedback_config where id = 1;
  select count(*)::int, max(created_at), max(created_at) filter (where action = 'submit'), coalesce(bool_or(action = 'never'), false)
    into shown, last_at, last_sub, nv from public.ds_feedback where user_id = me and service = p_service;
  if nv then elig := false;
  elsif c.phase = 'paid' and shown >= 1 then elig := false;                         -- 유료화 후에는 서비스당 딱 1번
  elsif c.phase = 'early' and shown >= c.max_prompts then elig := false;
  elsif last_sub is not null and last_sub > now() - interval '30 days' then elig := false;   -- 제출했다면 30일은 쉼
  elsif last_at is not null and last_at > now() - make_interval(days => c.cooldown_days) then elig := false;
  end if;
  return jsonb_build_object('eligible', elig, 'phase', c.phase, 'min_seconds', c.min_seconds, 'min_visits', c.min_visits, 'shown', shown);
end $$;

-- 기록 -------------------------------------------------------------------
create or replace function public.ds_feedback_submit(p_service text, p_action text, p_stars int default null, p_intent text default null,
  p_price_band text default null, p_price_krw int default null, p_comment text default null, p_version text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); ph text; cm text;
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_service !~ '^[a-z]{2,20}$' then raise exception 'INVALID_SERVICE'; end if;
  if p_action not in ('submit','later','never') then raise exception 'INVALID_ACTION'; end if;
  if p_action = 'submit' and (p_stars is null or p_stars not between 1 and 5) then raise exception 'STARS_REQUIRED'; end if;
  if exists (select 1 from public.ds_feedback where user_id = me and service = p_service and created_at > now() - interval '12 hours') then
    return jsonb_build_object('ok', true, 'skipped', true);
  end if;
  select phase into ph from public.ds_feedback_config where id = 1;
  cm := nullif(btrim(coalesce(p_comment, '')), '');
  if cm is not null then cm := left(regexp_replace(cm, '[0-9][0-9 .-]{4,}[0-9]', '***', 'g'), 300); end if;
  insert into public.ds_feedback(user_id, service, action, stars, intent, price_band, price_krw, comment, phase, app_version)
  values (me, p_service, p_action,
          case when p_action = 'submit' then p_stars end, case when p_action = 'submit' then p_intent end,
          case when p_action = 'submit' then p_price_band end, case when p_action = 'submit' then p_price_krw end,
          case when p_action = 'submit' then cm end, coalesce(ph, 'early'), left(p_version, 20));
  return jsonb_build_object('ok', true);
end $$;

-- 최고관리자: 집계 ---------------------------------------------------------
create or replace function public.ds_feedback_summary() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  select jsonb_build_object(
    'phase', (select phase from public.ds_feedback_config where id = 1),
    'config', (select to_jsonb(c) - 'id' from public.ds_feedback_config c where id = 1),
    'prompts', (select jsonb_build_object('submit', count(*) filter (where action='submit'), 'later', count(*) filter (where action='later'), 'never', count(*) filter (where action='never')) from public.ds_feedback),
    'raters', (select count(distinct user_id) from public.ds_feedback where action='submit'),
    'avg_stars', (select round(avg(stars)::numeric, 2) from public.ds_feedback where action='submit'),
    'stars', (select coalesce(jsonb_object_agg(s::text, n), '{}'::jsonb) from (select g s, (select count(*) from public.ds_feedback f where f.action='submit' and f.stars=g) n from generate_series(1,5) g) x),
    'intent', (select coalesce(jsonb_object_agg(intent, n), '{}'::jsonb) from (select intent, count(*) n from public.ds_feedback where action='submit' and intent is not null group by intent) x),
    'bands', (select coalesce(jsonb_object_agg(price_band, n), '{}'::jsonb) from (select price_band, count(*) n from public.ds_feedback where action='submit' and price_band is not null group by price_band) x),
    'price_median', (select round(percentile_cont(0.5) within group (order by price_krw))::int from public.ds_feedback where action='submit' and price_krw is not null),
    'price_avg', (select round(avg(price_krw))::int from public.ds_feedback where action='submit' and price_krw is not null),
    'by_service', (select coalesce(jsonb_agg(row_to_json(x) order by x.service), '[]'::jsonb) from (
        select service, count(*) filter (where action='submit') as n, round(avg(stars) filter (where action='submit')::numeric, 2) as avg_stars,
               round((percentile_cont(0.5) within group (order by price_krw) filter (where action='submit' and price_krw is not null))::numeric)::int as price_median,
               count(*) filter (where action='later') as later, count(*) filter (where action='never') as never
        from public.ds_feedback group by service) x)
  ) into r;
  return r;
end $$;

-- 최고관리자: 목록(CSV 용) — 이메일 없이 익명 코드만 ------------------------------
create or replace function public.ds_feedback_list(p_limit int default 2000, p_service text default null)
returns table(created_at timestamptz, service text, action text, stars int, intent text, price_band text, price_krw int, comment text, phase text, app_version text, anon text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  return query select f.created_at, f.service, f.action, f.stars, f.intent, f.price_band, f.price_krw, f.comment, f.phase, f.app_version, left(md5(f.user_id::text), 6)
    from public.ds_feedback f where p_service is null or f.service = p_service order by f.created_at desc limit least(greatest(coalesce(p_limit, 2000), 1), 20000);
end $$;

-- 최고관리자: 설문 단계·간격 변경 -------------------------------------------------
create or replace function public.ds_feedback_set_phase(p_phase text, p_min_seconds int default null, p_min_visits int default null, p_cooldown_days int default null, p_max_prompts int default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.livera_is_super_admin() then raise exception 'NO_PERMISSION'; end if;
  if p_phase not in ('early','paid') then raise exception 'INVALID_PHASE'; end if;
  update public.ds_feedback_config set phase = p_phase, min_seconds = coalesce(p_min_seconds, min_seconds), min_visits = coalesce(p_min_visits, min_visits),
    cooldown_days = coalesce(p_cooldown_days, cooldown_days), max_prompts = coalesce(p_max_prompts, max_prompts), updated_at = now() where id = 1;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public.ds_feedback_my_state(text), public.ds_feedback_submit(text,text,int,text,text,int,text,text),
  public.ds_feedback_summary(), public.ds_feedback_list(int,text), public.ds_feedback_set_phase(text,int,int,int,int) from public, anon;
grant execute on function public.ds_feedback_my_state(text), public.ds_feedback_submit(text,text,int,text,text,int,text,text),
  public.ds_feedback_summary(), public.ds_feedback_list(int,text), public.ds_feedback_set_phase(text,int,int,int,int) to authenticated;
notify pgrst, 'reload schema';

-- ===== 1040-complete-backup =====
-- ============================================================
-- [1040] 통합 백업 「빠짐없이」 보강 — 함수 1개 추가 (선택 실행, 데이터·테이블·권한 정책 변경 없음)
--   ds_export_complete() : 내 계정에 연결된 모든 서비스 테이블을 "자동으로 찾아서" 통째로 담습니다.
--   · public / livfolio / moapet / resume_archive 의 모든 테이블을 실행 시점에 조회 →
--     내 id 가 들어 있는 줄을 전부 담음 (나중에 만든 테이블도 자동 포함)
--   · 담지 않는 테이블은 「운영자 설정·타인 정보」뿐이며, 이유와 함께 meta.excluded 에 기록
--   · 내 것인지 연결할 수 없는 테이블은 조용히 빼지 않고 meta.unmapped 에 이름을 남김
--   · Storage 에 올린 파일은 JSON 에 파일 자체를 넣을 수 없어 「파일 목록」(버킷·경로·크기)을 담음
--   · 기존 export_all_my_data / biz_export / wk_export / cnc_export 는 그대로 두고, 이 함수 결과를 같이 담음(중복 허용 = 누락 방지)
--   롤백: 1040-complete-backup-rollback.sql
-- ============================================================
create or replace function public.ds_export_complete()
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare
  me uuid := auth.uid();
  t record; filt text; cols text[]; own text[]; jrows jsonb;
  tabs jsonb := '{}'::jsonb; excl jsonb := '{}'::jsonb; unm jsonb := '[]'::jsonb; warns jsonb := '[]'::jsonb;
  acct jsonb; files jsonb := '[]'::jsonb; key text;
  -- [EXCLUDED] 운영자 설정·타인 정보·시스템 (사용자 개인 기록이 아님)
  ex_names text[] := array[
    'public.site_controls','public.livera_services','public.livera_storage_plans','public.livera_storage_sources',
    'public.ds_dormancy_config','public.ds_feedback_config','public.livera_redeem_codes','public.livera_admin_grants',
    'public.community_audit','public.announcements','public.biz_invite_attempts','public.ds_link_attempts',
    'livfolio.account_deletions','public.livera_admin_audit','public.livera_payment_config','public.livera_plan_prices','public.livera_payment_events','public.livera_client_errors'];
  -- [SPECIAL] 사용자 컬럼이 없어 관계로 연결하는 테이블: 이름 → 조건식 ($1 = 내 id)
  sp jsonb := jsonb_build_object(
    'livfolio.profiles','id = $1', 'moapet.profiles','id = $1',
    'moapet.pet_state','pet_id in (select id from moapet.pets where owner_id = $1 union select pet_id from moapet.pet_members where user_id = $1)',
    'moapet.walk_links','(requester = $1 or addressee = $1)',
    'moapet.walk_messages','(sender = $1 or link_id in (select id from moapet.walk_links where requester = $1 or addressee = $1))',
    'moapet.walk_reports','reporter = $1', 'moapet.walk_parties','leader = $1', 'moapet.walk_party_posts','author = $1',
    'public.wk_reports','reporter = $1', 'public.wk_party_cheers','(from_id = $1 or to_id = $1)',
    'public.ds_links','(user_a = $1 or user_b = $1)');
begin
  if me is null then raise exception 'not_authenticated'; end if;

  begin
    select jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at, 'last_sign_in_at', u.last_sign_in_at,
                              'provider', u.raw_app_meta_data->>'provider')
      into acct from auth.users u where u.id = me;
  exception when others then acct := jsonb_build_object('id', me);
  end;

  for t in
    select n.nspname as sch, c.relname as tbl, c.oid
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname in ('public','livfolio','moapet','resume_archive') and c.relkind in ('r','p')
       and c.relname not like '\_bk\_%' and c.relname not like 'pg\_%'
     order by 1, 2
  loop
    key := t.sch || '.' || t.tbl;
    if key = any(ex_names) then excl := excl || jsonb_build_object(key, '운영자 설정·타인 정보'); continue; end if;
    select coalesce(array_agg(a.attname::text), '{}') into cols from pg_attribute a where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped;
    filt := sp->>key;
    if filt is null then
      own := array(select x from unnest(cols) x where x = any(array['user_id','owner_id','author_id','created_by','host_id','requester_id','member_id','from_user','to_user','target_user','actor_id','uid','profile_user_id']));
      if coalesce(array_length(own,1),0) = 0 then unm := unm || to_jsonb(key); continue; end if;
      filt := array_to_string(array(select format('(%I)::text = $1::text', x) from unnest(own) x), ' or ');
    end if;
    begin
      execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from (select * from %I.%I where %s) t', t.sch, t.tbl, replace(filt, '$1', '$1')) into jrows using me;
      tabs := tabs || jsonb_build_object(key, jrows);
    exception when others then
      warns := warns || jsonb_build_object('table', key, 'note', '조회 실패 — ' || sqlerrm);
    end;
  end loop;

  begin
    execute 'select coalesce(jsonb_agg(jsonb_build_object(''bucket'', bucket_id, ''path'', name, ''size'', (metadata->>''size'')::bigint, ''created_at'', created_at)), ''[]''::jsonb) from storage.objects where owner::text = $1::text' into files using me;
  exception when others then
    begin
      execute 'select coalesce(jsonb_agg(jsonb_build_object(''bucket'', bucket_id, ''path'', name, ''size'', (metadata->>''size'')::bigint, ''created_at'', created_at)), ''[]''::jsonb) from storage.objects where owner_id = $1::text' into files using me::text;
    exception when others then warns := warns || jsonb_build_object('table', 'storage.objects', 'note', '파일 목록 조회 실패 — ' || sqlerrm);
    end;
  end;

  return jsonb_build_object('app','datasmith-complete','version',1,'exported_at', to_char(now(),'YYYY-MM-DD"T"HH24:MI:SS'),
    'account', acct, 'tables', tabs, 'storage_files', files,
    'meta', jsonb_build_object('excluded', excl, 'unmapped', unm, 'warnings', warns,
      'note', '파일(사진 등)은 JSON 에 담기지 않고 목록만 담깁니다. unmapped 는 내 것인지 연결할 수 없어 담지 않은 테이블입니다.'));
end $$;
revoke all on function public.ds_export_complete() from public;
grant execute on function public.ds_export_complete() to authenticated;

-- ===== 1041-cnc-relation-school =====
-- ============================================================
-- [1041] C&C 관계에 「학교」 추가 (선택 · 재실행 안전)
--   · 관계 허용 목록에 'school'(학교: 동창·선후배·선생님 등) 추가 — 장부(cnc_entries)·주소록(cnc_contacts)
--   · 기존 데이터·정책 변경 없음. 이 SQL 을 실행하기 전에는 「학교」를 골라도 「친구」로 저장하고 화면에서 안내합니다.
--   롤백: 1041-cnc-relation-school-rollback.sql (학교로 저장된 줄은 「친구」로 바꾼 뒤 제약을 되돌림)
--   선행: 1036 (주소록 줄은 1038)
-- ============================================================
do $$
declare t text; c record;
begin
  foreach t in array array['cnc_entries','cnc_contacts'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    for c in select conname from pg_constraint
              where conrelid = ('public.' || t)::regclass and contype = 'c' and pg_get_constraintdef(oid) ilike '%relation%' loop
      execute format('alter table public.%I drop constraint %I', t, c.conname);
    end loop;
    execute format('alter table public.%I add constraint %I check (relation in (''family'',''relative'',''friend'',''school'',''work'',''acquaint'',''etc''))', t, t || '_relation_check');
  end loop;
end $$;

-- 화면이 「학교」 저장 가능 여부를 확인하는 용도
create or replace function public.cnc_has_school() returns boolean language sql immutable as $$ select true $$;
grant execute on function public.cnc_has_school() to authenticated;

-- ===== 1042-storage-requests =====
-- =====================================================================
-- DATASMITH v2.94.0 — 1042-storage-requests.sql  (선택 · 추가 용량 신청 + 관리자 사용량 집계·관리)
-- ■ 하는 일
--   1) 이용자가 「내 계정 > 저장 용량」에서 추가 용량(파일 칸)을 신청: request_storage_extra(gb, 메모), 내 신청 내역 my_storage_requests()
--      · 결제 기능은 연결돼 있지 않습니다. 신청 → 최고관리자 승인 → 추가 용량 반영(만료일 선택) 순서입니다. 요금은 이 SQL에 없습니다.
--      · 신청은 한 번에 1건만 대기 가능(중복 방지), 1~100GB.
--   2) ADMIN CONSOLE(최고관리자)
--      · admin_storage_summary(): 전체 이용자 수·등급별 인원·최근 접속 500명 사용량 합계
--      · admin_storage_list(검색어, 개수): 이용자별 사용량·기본/추가 용량·만료일(이메일 검색)
--      · admin_storage_requests(): 대기 중 신청 목록 / admin_storage_resolve(id, 승인여부, 일수, 메모)
-- ■ 건드리지 않는 것: 기존 데이터·함수(1035 의 admin_storage_set_extra 그대로 사용). 새 표 1개·함수 6개만 추가.
-- ■ 선행: 1035. 재실행 안전.  ■ 되돌리기: sql/1042-storage-requests-rollback.sql
-- =====================================================================
-- 이미 예전 버전으로 표가 만들어져 있던 경우(데이터 칸이 0 으로 남음) 바로잡기: 0 인 칸만 기본값으로 채움(직접 고친 값은 건드리지 않음)
update public.livera_storage_plans p set db_quota_bytes = v.d
from (values ('free',31457280::bigint),('plus',104857600),('premium',314572800),('elite',629145600),('business',1073741824),('master',2147483648),('super',5368709120)) v(t,d)
where p.tier = v.t and p.db_quota_bytes = 0;

create table if not exists public.livera_storage_requests (
  id          bigserial primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  add_bytes   bigint not null check (add_bytes > 0 and add_bytes <= 107374182400),
  note        text not null default '',
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note  text not null default '',
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index if not exists livera_storage_requests_one_pending on public.livera_storage_requests(user_id) where status = 'pending';
alter table public.livera_storage_requests enable row level security;
revoke all on public.livera_storage_requests from anon, authenticated;

create or replace function public.request_storage_extra(p_gb int, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if p_gb is null or p_gb < 1 or p_gb > 100 then raise exception 'invalid_size'; end if;
  if exists (select 1 from public.livera_storage_requests where user_id = uid and status = 'pending') then raise exception 'already_pending'; end if;
  insert into public.livera_storage_requests(user_id, add_bytes, note) values (uid, p_gb::bigint * 1073741824, left(coalesce(p_note, ''), 300));
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.my_storage_requests()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'gb', x.add_bytes / 1073741824, 'status', x.status, 'admin_note', x.admin_note, 'created_at', x.created_at) order by x.id desc)
    from (select * from public.livera_storage_requests where user_id = uid order by id desc limit 5) x), '[]'::jsonb);
end $$;

create or replace function public.admin_storage_requests()
returns table(r_id bigint, r_user uuid, r_email text, r_gb bigint, r_note text, r_created timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  return query select q.id, q.user_id, u.email::text, q.add_bytes / 1073741824, q.note, q.created_at
    from public.livera_storage_requests q join auth.users u on u.id = q.user_id where q.status = 'pending' order by q.id;
end $$;

-- 승인하면 그 사람의 파일 칸 추가 용량에 더해집니다(p_days 가 있으면 만료일 설정, 없으면 계속).
create or replace function public.admin_storage_resolve(p_id bigint, p_approve boolean, p_days int default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare q public.livera_storage_requests; cur public.livera_storage_extra;
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  select * into q from public.livera_storage_requests where id = p_id for update;
  if not found or q.status <> 'pending' then raise exception 'not_pending'; end if;
  if p_approve then
    select * into cur from public.livera_storage_extra where user_id = q.user_id;
    perform public.admin_storage_set_extra(q.user_id, coalesce(cur.extra_bytes, 0) + q.add_bytes, p_days, left(coalesce(nullif(p_note, ''), '추가 용량 신청 승인'), 200), coalesce(cur.extra_db_bytes, 0));
  end if;
  update public.livera_storage_requests set status = case when p_approve then 'approved' else 'rejected' end, admin_note = left(coalesce(p_note, ''), 200), resolved_at = now() where id = p_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.admin_storage_list(p_q text default '', p_limit int default 50)
returns table(r_user uuid, r_email text, r_tier text, r_db_used bigint, r_db_quota bigint, r_file_used bigint, r_file_quota bigint, r_extra bigint, r_extra_db bigint, r_expires timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  return query
    select a.id, a.email::text, coalesce(m.tier, 'free'),
           public.livera_storage_used(a.id, 'db'), public.livera_storage_quota(a.id, 'db'),
           public.livera_storage_used(a.id, 'file'), public.livera_storage_quota(a.id, 'file'),
           coalesce(e.extra_bytes, 0), coalesce(e.extra_db_bytes, 0), e.expires_at
    from (select id, email from auth.users
          where coalesce(p_q, '') = '' or email ilike '%' || replace(replace(p_q, '%', ''), '_', '') || '%'
          order by last_sign_in_at desc nulls last limit greatest(1, least(coalesce(p_limit, 50), 200))) a
    left join public.livera_memberships m on m.user_id = a.id
    left join public.livera_storage_extra e on e.user_id = a.id
    order by 4 + 6 desc;
end $$;

create or replace function public.admin_storage_summary()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare r jsonb;
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  with s as (select a.id, coalesce(m.tier, 'free') tier from (select id from auth.users order by last_sign_in_at desc nulls last limit 500) a left join public.livera_memberships m on m.user_id = a.id),
       u as (select s.tier, public.livera_storage_used(s.id, 'db') du, public.livera_storage_used(s.id, 'file') fu, public.livera_storage_quota(s.id, 'db') dq, public.livera_storage_quota(s.id, 'file') fq from s)
  select jsonb_build_object(
    'users_total', (select count(*) from auth.users),
    'sampled', (select count(*) from u),
    'pending', (select count(*) from public.livera_storage_requests where status = 'pending'),
    'db_used', coalesce((select sum(du) from u), 0), 'file_used', coalesce((select sum(fu) from u), 0),
    'db_quota', coalesce((select sum(dq) from u), 0), 'file_quota', coalesce((select sum(fq) from u), 0),
    'by_tier', coalesce((select jsonb_agg(jsonb_build_object('tier', t.tier, 'users', t.n, 'db_used', t.du, 'file_used', t.fu) order by t.n desc) from (select tier, count(*) n, sum(du) du, sum(fu) fu from u group by tier) t), '[]'::jsonb)
  ) into r;
  return r;
end $$;

revoke all on function public.request_storage_extra(int, text), public.my_storage_requests(), public.admin_storage_requests(), public.admin_storage_resolve(bigint, boolean, int, text), public.admin_storage_list(text, int), public.admin_storage_summary() from public, anon;
grant execute on function public.request_storage_extra(int, text), public.my_storage_requests(), public.admin_storage_requests(), public.admin_storage_resolve(bigint, boolean, int, text), public.admin_storage_list(text, int), public.admin_storage_summary() to authenticated;

-- ===== 1043-storage-plan-edit =====
-- =====================================================================
-- DATASMITH v2.95.0 — 1043-storage-plan-edit.sql  (선택 · ADMIN CONSOLE 에서 등급별 기본 용량 직접 수정)
-- ■ 하는 일: admin_storage_plan_set(등급, 파일 칸 bytes, 데이터 칸 bytes) — 최고관리자만. livera_storage_plans 표의 숫자를 화면에서 바꿉니다.
--   (이용자별 추가 용량은 1035 의 admin_storage_set_extra 를 그대로 씁니다.)
-- ■ 건드리지 않는 것: 기존 데이터·함수. 함수 1개 추가.  ■ 선행: 1035.  ■ 재실행 안전.  ■ 되돌리기: sql/1043-storage-plan-edit-rollback.sql
-- =====================================================================
create or replace function public.admin_storage_plan_set(p_tier text, p_file_bytes bigint, p_db_bytes bigint)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.livera_is_super_admin() then raise exception 'forbidden'; end if;
  if p_file_bytes is null or p_db_bytes is null or p_file_bytes < 0 or p_db_bytes < 0 or p_file_bytes > 1099511627776 or p_db_bytes > 1099511627776 then raise exception 'invalid_bytes'; end if;
  update public.livera_storage_plans set quota_bytes = p_file_bytes, db_quota_bytes = p_db_bytes where tier = p_tier;
  if not found then raise exception 'unknown_tier'; end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.admin_storage_plan_set(text, bigint, bigint) from public, anon;
grant execute on function public.admin_storage_plan_set(text, bigint, bigint) to authenticated;

-- ===== 1044-cnc-invited =====
-- =====================================================================
-- DATASMITH v2.96.0 — 1044-cnc-invited.sql  (C/C 「초대 / 미초대」 구분 — 선택)
-- ■ 하는 일: cnc_entries 에 invited(초대 여부, 기본 true) 칸 추가. 미초대(false)는 목록에 「미초대」 라벨로 표시.
--   · 받은 마음: 내가 초대하지 않았는데 보내준 분 / 보낸 마음: 초대받지 않고 마음만 전한 경우
--   통합 백업(cnc_export 는 열 전체를 담아 자동 포함, cnc_import 는 이 SQL 에서 invited 를 받도록 교체).
-- ■ 건드리지 않는 것: 기존 기록(모두 「초대」로 유지)·다른 표. ■ 선행: 1036(1038·1039 가 있으면 그 내용 그대로 이어받음). ■ 재실행 안전.
-- ■ 되돌리기: sql/1044-cnc-invited-rollback.sql (미초대 표시값은 사라집니다)
-- ■ 이 SQL 이 없으면 「미초대」를 골라도 「초대」로 저장되고 화면에 안내가 뜹니다.
-- =====================================================================
do $$ begin
  if to_regclass('public.cnc_entries') is null then raise exception '먼저 1036-cnc-service.sql 을 실행해 주세요.'; end if;
end $$;
alter table public.cnc_entries add column if not exists invited boolean not null default true;

create or replace function public.cnc_import(p_json jsonb) returns jsonb language plpgsql security invoker set search_path = public as $$
declare me uuid := auth.uid(); n int := 0; nc int := 0; r jsonb; has_label boolean := exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'cnc_entries' and column_name = 'kind_label');
begin
  if me is null then raise exception 'not_authenticated'; end if;
  if p_json is null or p_json->>'app' <> 'datasmith-cnc' then raise exception 'INVALID_BACKUP'; end if;
  for r in select * from jsonb_array_elements(coalesce(p_json->'entries','[]'::jsonb)) loop
    if has_label then
      insert into public.cnc_entries(id,user_id,direction,kind,kind_label,event_date,person,relation,amount,gift,attended,invited,memo)
      values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), r->>'kind_label', (r->>'event_date')::date, r->>'person',
              coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), coalesce((r->>'invited')::boolean,true), r->>'memo')
      on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, kind_label=excluded.kind_label, event_date=excluded.event_date, person=excluded.person,
        relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, invited=excluded.invited, memo=excluded.memo
        where public.cnc_entries.user_id = me;
    else
      insert into public.cnc_entries(id,user_id,direction,kind,event_date,person,relation,amount,gift,attended,invited,memo)
      values ((r->>'id')::uuid, me, coalesce(r->>'direction','out'), coalesce(r->>'kind','etc'), (r->>'event_date')::date, r->>'person',
              coalesce(r->>'relation','etc'), coalesce((r->>'amount')::bigint,0), coalesce(r->>'gift','cash'), coalesce((r->>'attended')::boolean,true), coalesce((r->>'invited')::boolean,true), r->>'memo')
      on conflict (id) do update set direction=excluded.direction, kind=excluded.kind, event_date=excluded.event_date, person=excluded.person,
        relation=excluded.relation, amount=excluded.amount, gift=excluded.gift, attended=excluded.attended, invited=excluded.invited, memo=excluded.memo
        where public.cnc_entries.user_id = me;
    end if;
    n := n + 1;
  end loop;
  if to_regclass('public.cnc_contacts') is not null then
    for r in select * from jsonb_array_elements(coalesce(p_json->'contacts','[]'::jsonb)) loop
      insert into public.cnc_contacts(id,user_id,name,phone,relation,bank,account_no,holder,memo)
      values (coalesce((r->>'id')::uuid, gen_random_uuid()), me, r->>'name', r->>'phone', coalesce(r->>'relation','etc'), r->>'bank', r->>'account_no', r->>'holder', r->>'memo')
      on conflict (id) do update set name=excluded.name, phone=excluded.phone, relation=excluded.relation, bank=excluded.bank,
        account_no=excluded.account_no, holder=excluded.holder, memo=excluded.memo
        where public.cnc_contacts.user_id = me;
      nc := nc + 1;
    end loop;
  end if;
  return jsonb_build_object('entries', n, 'contacts', nc);
end $$;
grant execute on function public.cnc_import(jsonb) to authenticated;
notify pgrst, 'reload schema';
