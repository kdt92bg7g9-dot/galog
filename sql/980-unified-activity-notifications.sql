-- ═══════════════════════════════════════════════════════════════════
-- 980-unified-activity-notifications.sql  (v2.26.0 — 2026-11-07)
-- 기존 livera_notifications·상단바 벨 패널을 그대로 확장합니다 (별도 시스템 없음).
--  · 신규 테이블: livera_notif_events(이벤트 카탈로그) · livera_notif_prefs(사용자 설정)
--               · livera_push_subs(브라우저 푸시 구독)
--  · 기존 알림 테이블 확장 컬럼: category·event_id·actor_id·emailed_at·pushed_at
--  · 서비스 활동 트리거(livfolio/moapet/resume) + 팀 공지 연동 + 멤버십 상태 연동
--  · 모든 트리거는 예외를 삼켜 핵심 기능(자산 등록 등)을 절대 실패시키지 않습니다.
--  · 재실행 안전: create or replace / if not exists / on conflict do nothing
-- ═══════════════════════════════════════════════════════════════════

-- 1) 기존 알림 테이블 확장 (기존 데이터 무손상) ─────────────────────
alter table public.livera_notifications add column if not exists category text;
alter table public.livera_notifications add column if not exists event_id  text;
alter table public.livera_notifications add column if not exists actor_id  uuid;
alter table public.livera_notifications add column if not exists emailed_at timestamptz;
alter table public.livera_notifications add column if not exists pushed_at  timestamptz;
create unique index if not exists livera_notifications_event_id_uid
  on public.livera_notifications(event_id) where event_id is not null;

-- 2) 이벤트 카탈로그 (설정 화면이 읽어갑니다) ───────────────────────
create table if not exists public.livera_notif_events(
  service   text not null check (service in ('livfolio','moapet','resume','os')),
  category  text not null,
  event_key text not null,
  label     text not null,
  primary key (service, category, event_key));
alter table public.livera_notif_events enable row level security;
drop policy if exists "카탈로그 열람" on public.livera_notif_events;
create policy "카탈로그 열람" on public.livera_notif_events for select to authenticated using (true);

insert into public.livera_notif_events(service,category,event_key,label) values
  ('livfolio','자산 등록 및 수정','asset.create','새로운 자산 등록'),
  ('livfolio','자산 등록 및 수정','asset.update','자산 정보 수정'),
  ('livfolio','자산 삭제 및 처분','asset.delete','자산 삭제'),
  ('livfolio','자산 삭제 및 처분','disposal.new','처분 기록 등록'),
  ('livfolio','자산 삭제 및 처분','disposal.update','처분 정보 변경'),
  ('livfolio','사진 및 증빙','photo.add','자산 사진·증빙 추가'),
  ('livfolio','거래 및 이전','transfer.new','자산 이전 기록'),
  ('livfolio','공유 및 협업','share.add','자산 공유 시작'),
  ('livfolio','공유 및 협업','share.remove','자산 공유 해제'),
  ('livfolio','공유 및 협업','invite.sent','함께 관리 초대 발송'),
  ('livfolio','공유 및 협업','invite.accepted','초대 수락'),
  ('livfolio','공유 및 협업','invite.declined','초대 거절'),
  ('moapet','반려동물 정보','pet.create','반려동물 등록'),
  ('moapet','반려동물 정보','pet.update','반려동물 정보 수정'),
  ('moapet','반려동물 정보','pet.delete','반려동물 삭제'),
  ('moapet','산책 기록','walk.new','산책 기록 등록'),
  ('moapet','산책 기록','walk.update','산책 기록 수정'),
  ('moapet','산책 기록','walk.delete','산책 기록 삭제'),
  ('moapet','급여 기록','feed.new','급여 기록 등록'),
  ('moapet','급여 기록','feed.delete','급여 기록 삭제'),
  ('moapet','건강 및 생활','weight.new','체중 기록 등록'),
  ('moapet','건강 및 생활','vaccine.new','예방접종 기록 등록'),
  ('moapet','건강 및 생활','vaccine.update','예방접종 기록 수정'),
  ('moapet','건강 및 생활','care.new','건강 기록 등록'),
  ('resume','이력서 관리','resume.update','이력서 내용 변경'),
  ('resume','공유 및 열람','access.new','이력서 열람'),
  ('resume','공유 및 열람','code.new','접근 코드 발급'),
  ('resume','추가 정보 요청','req.new','새 정보 요청 도착'),
  ('resume','추가 정보 요청','req.submitted','요청 정보 제출 완료'),
  ('resume','추가 정보 요청','req.updated','정보 요청 수정'),
  ('resume','추가 정보 요청','req.canceled','정보 요청 취소'),
  ('os','계정 및 멤버십','membership.activated','멤버십 활성화'),
  ('os','계정 및 멤버십','membership.renewed','멤버십 연장·갱신'),
  ('os','계정 및 멤버십','membership.expired','멤버십 만료'),
  ('os','계정 및 멤버십','membership.canceled','멤버십 해지'),
  ('os','계정 및 멤버십','expiry.d30','멤버십 만료 30일 전'),
  ('os','계정 및 멤버십','expiry.d14','멤버십 만료 14일 전'),
  ('os','계정 및 멤버십','expiry.d7','멤버십 만료 7일 전'),
  ('os','계정 및 멤버십','expiry.d3','멤버십 만료 3일 전'),
  ('os','계정 및 멤버십','expiry.d1','멤버십 만료 1일 전'),
  ('os','계정 및 멤버십','expiry.d0','멤버십 만료 당일'),
  ('os','DATASMITH팀 공지','team.announced','팀 공지 게시')
on conflict (service,category,event_key) do update set label = excluded.label;

-- 3) 사용자 알림 설정 (계정 귀속 · RLS 본인만 · OFF해도 선택값은 보존) ─
create table if not exists public.livera_notif_prefs(
  user_id        uuid not null references auth.users(id) on delete cascade,
  service        text not null check (service in ('livfolio','moapet','resume','os')),
  category       text not null default '*',
  event_key      text not null default '*',
  in_app_enabled boolean not null default true,
  push_enabled   boolean not null default false,
  email_enabled  boolean not null default false,
  updated_at     timestamptz not null default now(),
  primary key (user_id, service, category, event_key));
alter table public.livera_notif_prefs enable row level security;
drop policy if exists "본인 설정만" on public.livera_notif_prefs;
create policy "본인 설정만" on public.livera_notif_prefs for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3b) 브라우저 푸시 구독 저장소 ─────────────────────────────────────
create table if not exists public.livera_push_subs(
  user_id    uuid not null references auth.users(id) on delete cascade,
  endpoint   text not null,
  p256dh     text,
  auth_key   text,
  created_at timestamptz not null default now(),
  primary key (endpoint));
alter table public.livera_push_subs enable row level security;
drop policy if exists "본인 구독만" on public.livera_push_subs;
create policy "본인 구독만" on public.livera_push_subs for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4) 채널 게이트 — 우선순위: 개별 이벤트 > 카테고리 > 서비스 전체 > 기본값
--    (설정 행이 없으면 in-app=허용, push/email=차단. 상위가 OFF면 하위도 차단)
create or replace function public.livera_notif_channel_ok(
  p_user uuid, p_service text, p_category text, p_event text, p_channel text)
returns boolean language sql stable security definer set search_path = public as $fn$
  select coalesce(
    (select case p_channel when 'in_app' then in_app_enabled when 'push' then push_enabled else email_enabled end
       from public.livera_notif_prefs
      where user_id = p_user and service = p_service and event_key = p_event limit 1),
    (select case p_channel when 'in_app' then in_app_enabled when 'push' then push_enabled else email_enabled end
       from public.livera_notif_prefs
      where user_id = p_user and service = p_service and category = p_category and event_key = '*' limit 1),
    (select case p_channel when 'in_app' then in_app_enabled when 'push' then push_enabled else email_enabled end
       from public.livera_notif_prefs
      where user_id = p_user and service = p_service and category = '*' and event_key = '*' limit 1),
    p_channel = 'in_app')
$fn$;

-- 5) 공통 삽입 헬퍼 — livera_notifications 의 실제 컬럼 이름을 실행 시점에 확인해 적응합니다.
--    (svc/service, body/message, url 유무를 어느 쪽이어도 동작)
create or replace function public.livera_notif_insert(
  p_recipient uuid, p_service text, p_title text, p_body text,
  p_url text, p_category text, p_event_id text, p_actor uuid)
returns void language plpgsql security definer set search_path = public as $fn$declare
  v_svc text; v_body text; v_url text; v_sql text;
begin
  select coalesce(max(column_name) filter (where column_name in ('svc','service')),'svc')
    into v_svc from information_schema.columns
   where table_schema='public' and table_name='livera_notifications';
  select coalesce(max(column_name) filter (where column_name in ('body','message')),'body')
    into v_body from information_schema.columns
   where table_schema='public' and table_name='livera_notifications';
  select max(column_name) filter (where column_name in ('url','link','href'))
    into v_url from information_schema.columns
   where table_schema='public' and table_name='livera_notifications';
  v_sql := 'insert into public.livera_notifications(user_id,'||v_svc||',title,'||v_body||',category,event_id,actor_id'
        || case when v_url is not null then ','||v_url end
        || ') values ($1,$2,$3,$4,$5,$6,$7' || case when v_url is not null then ',$8' end || ')'
        || ' on conflict (event_id) where event_id is not null do nothing';
  if v_url is not null then
    execute v_sql using p_recipient,p_service,p_title,p_body,p_category,p_event_id,p_actor,p_url;
  else
    execute v_sql using p_recipient,p_service,p_title,p_body,p_category,p_event_id,p_actor;
  end if;
end $fn$;

-- 6) 발송 코어 — 본인 활동 자기 알림 금지 · 멱등(event_id) · 실패 무시
create or replace function public.livera_notify(
  p_recipient uuid, p_service text, p_category text, p_event text,
  p_title text, p_body text, p_url text default null, p_entity text default null)
returns void language plpgsql security definer set search_path = public as $fn$declare
  v_eid text := p_service||':'||p_event||':'||coalesce(p_entity, md5(p_title||coalesce(p_body,'')));
begin
  if p_recipient is null or p_recipient = auth.uid() then return; end if;
  if not public.livera_notif_channel_ok(p_recipient,p_service,p_category,p_event,'in_app') then return; end if;
  begin
    perform public.livera_notif_insert(p_recipient,p_service,p_title,p_body,p_url,p_category,v_eid,auth.uid());
  exception when others then return; end;
end $fn$;

-- 7) 서비스 활동 트리거 ─────────────────────────────────────────────
-- (소유자는 각 테이블의 user_id, pet 참조는 moapet.pets.user_id, CV 소유자는 행의 user_id)
create or replace function public.livera_trig_livfolio_assets() returns trigger
language plpgsql security definer set search_path = public as $fn$begin
  begin
    if tg_op='DELETE' then
      perform public.livera_notify(OLD.owner_id,'livfolio','자산 삭제 및 처분','asset.delete','[Asset] 자산이 삭제되었습니다. ('||coalesce(OLD.title,OLD.name,'자산')||')','', null,'op:'||OLD.id::text);
    elsif tg_op='INSERT' then
      perform public.livera_notify(NEW.owner_id,'livfolio','자산 등록 및 수정','asset.create','[Asset] 새로운 자산이 등록되었습니다. ('||coalesce(NEW.title,NEW.name,'자산')||')','', null,'op:'||NEW.id::text);
    else
      perform public.livera_notify(NEW.owner_id,'livfolio','자산 등록 및 수정','asset.update','[Asset] 자산 정보가 수정되었습니다. ('||coalesce(NEW.title,NEW.name,'자산')||')','', null,'op:'||NEW.id::text);
    end if;
  exception when others then return null; end;
  return null;
end $fn$;
drop trigger if exists livera_notif_assets on livfolio.assets;
create trigger livera_notif_assets after insert or update or delete on livfolio.assets
  for each row execute function public.livera_trig_livfolio_assets();

create or replace function public.livera_trig_livfolio_simple() returns trigger
language plpgsql security definer set search_path = public as $fn$declare
  v_rec uuid; v_ent text; v_evt text; v_cat text; v_title text; v_svc text; v_tbl text;
begin
  begin
    v_tbl := tg_table_name;
    if tg_op='DELETE' then v_rec := OLD.owner_id; v_ent := tg_op||':'||OLD.id::text; else v_rec := NEW.owner_id; v_ent := tg_op||':'||NEW.id::text; end if;
    -- 테이블×연산 → 이벤트 매핑
    v_svc := 'livfolio';
    if v_tbl='evidence' then v_evt:='photo.add'; v_cat:='사진 및 증빙'; v_title:='[Asset] 자산 사진·증빙이 추가되었습니다.';
    elsif v_tbl='disposals' then v_evt:=case tg_op when 'INSERT' then 'disposal.new' else 'disposal.update' end; v_cat:='자산 삭제 및 처분'; v_title:='[Asset] 처분 기록이 '||case tg_op when 'INSERT' then '등록' else '변경' end||'되었습니다.';
    elsif v_tbl='asset_transfers' then v_evt:='transfer.new'; v_cat:='거래 및 이전'; v_title:='[Asset] 자산 이전이 기록되었습니다.';
    elsif v_tbl='shared_items' then v_evt:=case tg_op when 'DELETE' then 'share.remove' else 'share.add' end; v_cat:='공유 및 협업'; v_title:='[Asset] 자산 공유가 '||case tg_op when 'DELETE' then '해제' else '시작' end||'되었습니다.';
    elsif v_tbl='household_invites' then v_evt:=case tg_op when 'INSERT' then 'invite.sent' else 'invite.accepted' end; v_cat:='공유 및 협업'; v_title:='[Asset] 함께 관리 초대가 '||case tg_op when 'INSERT' then '발송' else '수락' end||'되었습니다.';
    else return null; end if;
    perform public.livera_notify(v_rec,v_svc,v_cat,v_evt,v_title,'', null, v_tbl||':'||v_ent);
  exception when others then return null; end;
  return null;
end $fn$;
drop trigger if exists livera_notif_evidence on livfolio.evidence;
create trigger livera_notif_evidence after insert on livfolio.evidence for each row execute function public.livera_trig_livfolio_simple();
drop trigger if exists livera_notif_disposals on livfolio.disposals;
create trigger livera_notif_disposals after insert or update on livfolio.disposals for each row execute function public.livera_trig_livfolio_simple();
drop trigger if exists livera_notif_transfers on livfolio.asset_transfers;
create trigger livera_notif_transfers after insert on livfolio.asset_transfers for each row execute function public.livera_trig_livfolio_simple();
drop trigger if exists livera_notif_shared on livfolio.shared_items;
create trigger livera_notif_shared after insert or delete on livfolio.shared_items for each row execute function public.livera_trig_livfolio_simple();
drop trigger if exists livera_notif_invites on livfolio.household_invites;
create trigger livera_notif_invites after insert or update on livfolio.household_invites for each row execute function public.livera_trig_livfolio_simple();

-- moapet: pet 참조 행은 moapet.pets.user_id 로 소유자 조회
create or replace function public.livera_trig_moapet() returns trigger
language plpgsql security definer set search_path = public as $fn$declare
  v_rec uuid; v_ent text; v_evt text; v_cat text; v_title text; v_pet uuid; v_tbl text;
begin
  begin
    v_tbl := tg_table_name;
    if tg_op='DELETE' then v_pet := OLD.pet_id; v_ent := tg_op||':'||OLD.id::text;
    else v_pet := NEW.pet_id; v_ent := tg_op||':'||NEW.id::text; end if;
    if v_tbl='pets' then
      v_rec := case tg_op when 'DELETE' then OLD.owner_id else NEW.owner_id end;
      v_evt := case tg_op when 'INSERT' then 'pet.create' when 'DELETE' then 'pet.delete' else 'pet.update' end;
      v_cat := '반려동물 정보';
      v_title := case tg_op when 'INSERT' then '[Pet] 새로운 반려동물이 등록되었습니다.' when 'DELETE' then '[Pet] 반려동물이 삭제되었습니다.' else '[Pet] 반려동물 정보가 수정되었습니다.' end;
    else
      select user_id into v_rec from moapet.pets where id = v_pet;
      if v_tbl='walks' then v_evt:=case tg_op when 'INSERT' then 'walk.new' when 'DELETE' then 'walk.delete' else 'walk.update' end; v_cat:='산책 기록';
        v_title:=case tg_op when 'INSERT' then '[Pet] 오늘의 산책 기록이 등록되었습니다.' when 'DELETE' then '[Pet] 산책 기록이 삭제되었습니다.' else '[Pet] 산책 기록이 수정되었습니다.' end;
      elsif v_tbl='feed_logs' then v_evt:=case tg_op when 'INSERT' then 'feed.new' else 'feed.delete' end; v_cat:='급여 기록';
        v_title:=case tg_op when 'INSERT' then '[Pet] 급여 기록이 추가되었습니다.' else '[Pet] 급여 기록이 삭제되었습니다.' end;
      elsif v_tbl='weights' then v_evt:='weight.new'; v_cat:='건강 및 생활'; v_title:='[Pet] 체중 기록이 등록되었습니다.';
      elsif v_tbl='vaccinations' then v_evt:=case tg_op when 'INSERT' then 'vaccine.new' else 'vaccine.update' end; v_cat:='건강 및 생활';
        v_title:=case tg_op when 'INSERT' then '[Pet] 예방접종 기록이 등록되었습니다.' else '[Pet] 예방접종 기록이 수정되었습니다.' end;
      elsif v_tbl='care_checks' then v_evt:='care.new'; v_cat:='건강 및 생활'; v_title:='[Pet] 건강 기록이 등록되었습니다.';
      else return null; end if;
    end if;
    perform public.livera_notify(v_rec,'moapet',v_cat,v_evt,v_title,'', null, v_tbl||':'||v_ent);
  exception when others then return null; end;
  return null;
end $fn$;
drop trigger if exists livera_notif_pets on moapet.pets;
create trigger livera_notif_pets after insert or update or delete on moapet.pets for each row execute function public.livera_trig_moapet();
drop trigger if exists livera_notif_walks on moapet.walks;
create trigger livera_notif_walks after insert or update or delete on moapet.walks for each row execute function public.livera_trig_moapet();
drop trigger if exists livera_notif_feeds on moapet.feed_logs;
create trigger livera_notif_feeds after insert or delete on moapet.feed_logs for each row execute function public.livera_trig_moapet();
drop trigger if exists livera_notif_weights on moapet.weights;
create trigger livera_notif_weights after insert on moapet.weights for each row execute function public.livera_trig_moapet();
drop trigger if exists livera_notif_vaccines on moapet.vaccinations;
create trigger livera_notif_vaccines after insert or update on moapet.vaccinations for each row execute function public.livera_trig_moapet();
drop trigger if exists livera_notif_cares on moapet.care_checks;
create trigger livera_notif_cares after insert on moapet.care_checks for each row execute function public.livera_trig_moapet();

-- resume_archive: 행의 user_id 가 곧 이력서 소유자 (열람·코드·정보요청 모두 소유자 관점,
--   정보요청 응답 알림은 상태 전이에서 요청자에게 별도 발송 — 아래 req_* 함수)
create or replace function public.livera_trig_resume() returns trigger
language plpgsql security definer set search_path = public as $fn$declare
  v_rec uuid; v_ent text; v_evt text; v_cat text; v_title text; v_tbl text;
begin
  begin
    v_tbl := tg_table_name;
    if tg_op='DELETE' then v_rec := OLD.owner_id; v_ent := tg_op||':'||coalesce(OLD.id::text,''); else v_rec := NEW.owner_id; v_ent := tg_op||':'||coalesce(NEW.id::text,''); end if;
    if v_tbl='items' or v_tbl='sections' then
      v_evt:='resume.update'; v_cat:='이력서 관리'; v_title:='[CV] 이력서 내용이 변경되었습니다.';
    elsif v_tbl='access_logs' then
      v_evt:='access.new'; v_cat:='공유 및 열람'; v_title:='[CV] 이력서가 열람되었습니다.';
    elsif v_tbl='access_codes' then
      v_evt:='code.new'; v_cat:='공유 및 열람'; v_title:='[CV] 접근 코드가 발급되었습니다.';
    elsif v_tbl='info_requests' then
      if tg_op='INSERT' then v_evt:='req.new'; v_cat:='추가 정보 요청'; v_title:='[CV] 이력서에 대한 추가 정보 요청이 도착했습니다.';
      elsif tg_op='DELETE' then v_evt:='req.canceled'; v_cat:='추가 정보 요청'; v_title:='[CV] 정보 요청이 취소되었습니다.';
      else return null; end if;  -- 상태 변경 알림은 아래 livera_trig_req_status 가 요청자에게 발송
    else return null; end if;
    perform public.livera_notify(v_rec,'resume',v_cat,v_evt,v_title,'', null, v_tbl||':'||v_ent);
  exception when others then return null; end;
  return null;
end $fn$;
drop trigger if exists livera_notif_items on resume_archive.items;
create trigger livera_notif_items after insert or update or delete on resume_archive.items for each row execute function public.livera_trig_resume();
drop trigger if exists livera_notif_sections on resume_archive.sections;
create trigger livera_notif_sections after insert or update or delete on resume_archive.sections for each row execute function public.livera_trig_resume();
drop trigger if exists livera_notif_accesslogs on resume_archive.access_logs;
create trigger livera_notif_accesslogs after insert on resume_archive.access_logs for each row execute function public.livera_trig_resume();
drop trigger if exists livera_notif_accesscodes on resume_archive.access_codes;
create trigger livera_notif_accesscodes after insert on resume_archive.access_codes for each row execute function public.livera_trig_resume();
drop trigger if exists livera_notif_inforeq on resume_archive.info_requests;
create trigger livera_notif_inforeq after insert or delete on resume_archive.info_requests for each row execute function public.livera_trig_resume();

-- 정보 요청 상태 전이: 요청자는 이메일 기반 비회원(requester_email)이라 서비스 내 알림 대상이 아니므로,
-- 소유자에게 상태 전이(제출·해결 등)를 알립니다. 요청자 이메일 발송은 채널 함수의 후속 과제입니다.
create or replace function public.livera_trig_req_status() returns trigger
language plpgsql security definer set search_path = public as $fn$declare
begin
  begin
    if tg_op<>'UPDATE' then return null; end if;
    if coalesce(OLD.status,'') = coalesce(NEW.status,'') then return null; end if;
    if NEW.status in ('submitted','resolved','done','completed') then
      perform public.livera_notify(NEW.owner_id,'resume','추가 정보 요청','req.submitted','[CV] 정보 요청에 응답이 제출되었습니다. ('||NEW.status||')','', null,'req:'||NEW.id::text||':'||NEW.status::text);
    else
      perform public.livera_notify(NEW.owner_id,'resume','추가 정보 요청','req.updated','[CV] 정보 요청 상태가 변경되었습니다. ('||NEW.status||')','', null,'req:'||NEW.id::text||':'||NEW.status::text);
    end if;
  exception when others then return null; end;
  return null;
end $fn$;
drop trigger if exists livera_notif_req_status on resume_archive.info_requests;
create trigger livera_notif_req_status after update on resume_archive.info_requests
  for each row execute function public.livera_trig_req_status();

-- 8) DATASMITH팀 공지 → 알림 연동 (게시=전체, 게시 취소/삭제=미읽음 회수)
create or replace function public.livera_trig_announcements() returns trigger
language plpgsql security definer set search_path = public as $fn$begin
  begin
    if tg_op='DELETE' or (tg_op='UPDATE' and OLD.is_active and not NEW.is_active) then
      delete from public.livera_notifications
       where event_id like 'os:team.announced:ann:'||coalesce(NEW.id,OLD.id)::text||'%' and read_at is null;
      return null;
    end if;
    if tg_op='INSERT' or (tg_op='UPDATE' and not coalesce(OLD.is_active,false) and NEW.is_active) then
      perform public.livera_notif_insert(u.id,'os','DATASMITH 공지 — '||NEW.title,coalesce(NEW.message,''),'/', 'DATASMITH팀 공지','os:team.announced:ann:'||NEW.id::text||':'||md5(NEW.title),null)
      from (select id from auth.users) u
      where public.livera_notif_channel_ok(u.id,'os','DATASMITH팀 공지','team.announced','in_app');
    end if;
  exception when others then return null; end;
  return null;
end $fn$;
drop trigger if exists livera_notif_announcements on public.announcements;
create trigger livera_notif_announcements after insert or update or delete on public.announcements
  for each row execute function public.livera_trig_announcements();

-- 9) 멤버십 상태 변경 연동 (실제 저장된 tier/status/만료일 기준)
--    서비스 이용권(livera_entitlements) 만료 안내는 기존 os_notify_entitlement(930)가 이미 담당 — 중복 방지로 미생성.
create or replace function public.livera_trig_memberships() returns trigger
language plpgsql security definer set search_path = public as $fn$begin
  begin
    if tg_op='UPDATE' then
      if OLD.tier='free' and NEW.tier<>'free' then
        perform public.livera_notify(NEW.user_id,'os','계정 및 멤버십','membership.activated','멤버십이 활성화되었습니다. ('||NEW.tier||')','', null,'memb:'||NEW.user_id||':act:'||NEW.updated_at::text);
      elsif OLD.tier<>'free' and NEW.tier='free' then
        perform public.livera_notify(NEW.user_id,'os','계정 및 멤버십','membership.canceled','멤버십이 해지되었습니다. 이용 가능 범위는 무료 기준으로 변경됩니다.','', null,'memb:'||NEW.user_id||':cancel:'||NEW.updated_at::text);
      elsif OLD.status not in ('canceled','past_due') and NEW.status in ('canceled','past_due') then
        perform public.livera_notify(NEW.user_id,'os','계정 및 멤버십','membership.expired','멤버십이 만료되었습니다. 현재 이용 가능한 기능을 확인해 주세요.','', null,'memb:'||NEW.user_id||':exp:'||coalesce(NEW.current_period_end::text,'na'));
      elsif NEW.current_period_end is distinct from OLD.current_period_end and NEW.current_period_end > now() then
        perform public.livera_notify(NEW.user_id,'os','계정 및 멤버십','membership.renewed','멤버십 연장이 완료되었습니다. 만료일: '||to_char(NEW.current_period_end,'YYYY-MM-DD'),'', null,'memb:'||NEW.user_id||':ren:'||NEW.current_period_end::text);
      end if;
    end if;
  exception when others then return null; end;
  return null;
end $fn$;
drop trigger if exists livera_notif_memberships on public.livera_memberships;
create trigger livera_notif_memberships after update on public.livera_memberships
  for each row execute function public.livera_trig_memberships();

-- 완료. 만료 예정 리마인더(D-30/14/7/3/1/0)는 Netlify 예약 함수(membership-reminders)가
-- 실제 current_period_end 기준으로 하루 1회 멱등 발송합니다.
