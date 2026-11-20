-- ═══════════════════════════════════════════════════════════════════
-- 1236-coact-notify.sql (2026-11-21, 대표 지시 — 음성 대화)
-- 「함께 쓰는 사람이 기록을 남기면 다른 사람에게도 알려 줘 — 밥 · 약 · 여러 기록,
--   장부도 가족 · 사업 장부에 올리면」
--
-- 바뀌는 것(서버):
--  1) 돌봄 반려동물: 원래 있던 「공동 보호자 기록 알림」(datasmith_pet.pet_activity_notify)을 넓힙니다.
--     · 급여 · 물 · 산책 · 배변 외에 투약 · 몸무게 · 병원 · 접종 · 그루밍 · 소변 검사 · 행동 기록도 알림
--     · 알림 글: 「○○님이 △△의 급여 기록을 남겼습니다」
--     · 종류마다 켜고 끄기(내 계정 「알림 받기 설정」 ▸ 돌봄 ▸ 공동 보호자) — 예전 설정(coact · pet.coactivity)을 끈 분은 계속 꺼져 있음
--     · 같은 사람 · 같은 종류는 10분에 한 번만(예전 15분 · 종류 구분 없음)
--     · 누르면 돌봄 반려동물 화면(/pet/)으로 — 예전 /datasmith-pet/ 주소 고침
--  2) 장부 가족 · 가게 공간: 함께 쓰는 사람이 기록을 올리면(biz_entries 새 줄) 공간 주인 · 구성원에게 알림
--     · 알림 글: 「○○님이 우리 가족에 점심 9,000원을 올렸습니다」
--     · 같은 사람 · 같은 공간은 1분에 한 번만(한꺼번에 넣기로 여러 줄을 올려도 알림 하나)
--     · 켜고 끄기: 내 계정 「알림 받기 설정」 ▸ 장부 ▸ 공유 및 협업 ▸ 「가족 · 가게 공간에 함께 쓰는 사람이 올린 기록」
--
-- 이용자 기록은 바꾸거나 지우지 않습니다(알림 줄만 새로 생김). 알림 종류 목록(datasmith_notif_events)의
-- 예전 줄 「함께 돌보는 사람이 올린 기록」(coact)은 종류별 줄로 바꿉니다 — 그 줄을 꺼 두신 분의 설정은 그대로 지켜집니다.
-- 되돌리기: sql/1236-coact-notify-rollback.sql
-- ═══════════════════════════════════════════════════════════════════
begin;

-- 1) 알림 종류 목록(설정 화면이 읽음)
delete from public.datasmith_notif_events where service = 'pet' and category = '공동 보호자' and event_key = 'coact';
insert into public.datasmith_notif_events(service, category, event_key, label) values
  ('pet',   '공동 보호자', 'coact.feed',   '함께 돌보는 사람의 급여 · 물 기록'),
  ('pet',   '공동 보호자', 'coact.med',    '함께 돌보는 사람의 투약 기록'),
  ('pet',   '공동 보호자', 'coact.walk',   '함께 돌보는 사람의 산책 기록'),
  ('pet',   '공동 보호자', 'coact.potty',  '함께 돌보는 사람의 배변 · 소변 검사 기록'),
  ('pet',   '공동 보호자', 'coact.health', '함께 돌보는 사람의 몸무게 · 병원 · 접종 · 그루밍 기록'),
  ('pet',   '공동 보호자', 'coact.other',  '함께 돌보는 사람의 행동 기록'),
  ('asset', '공유 및 협업', 'space.add',   '가족 · 가게 공간에 함께 쓰는 사람이 올린 기록')
on conflict do nothing;

-- 2) 돌봄 반려동물 — 공동 보호자 기록 알림(넓힘)
create or replace function datasmith_pet.pet_activity_notify() returns trigger
language plpgsql security definer set search_path to 'public', 'datasmith_pet', 'auth', 'pg_temp' as $fn$
declare k text; lab text; ev text; dn int; arr jsonb; lastid text; petn text; actor text; r record; eid text; bucket text;
begin
  begin
    if old.payload is not distinct from new.payload then return null; end if;
    select e.value->>'name' into petn from jsonb_array_elements(case when jsonb_typeof(new.payload->'pets') = 'array' then new.payload->'pets' else '[]'::jsonb end) e(value)
      where e.value->>'id' = new.payload->>'activePetId' limit 1;
    petn := public.ds_ko_name_i(coalesce(nullif(trim(petn), ''), '아이'));
    select coalesce(nullif(p.display_name, ''), '공동 보호자') into actor from datasmith_pet.profiles p where p.id = new.user_id;
    actor := left(coalesce(actor, '공동 보호자'), 30);
    bucket := to_char(now() at time zone 'Asia/Seoul', 'YYYYMMDDHH24') || (extract(minute from now())::int / 10)::text;
    for k, lab, ev in select * from (values
        ('logs', '급여 기록', 'coact.feed'), ('waters', '물 기록', 'coact.feed'),
        ('medLogs', '투약 기록', 'coact.med'),
        ('walks', '산책 기록', 'coact.walk'),
        ('poops', '배변 기록', 'coact.potty'), ('pees', '배변 기록', 'coact.potty'), ('utests', '소변 검사 기록', 'coact.potty'),
        ('weights', '몸무게 기록', 'coact.health'), ('visits', '병원 기록', 'coact.health'), ('vax', '접종 기록', 'coact.health'), ('grooms', '그루밍 기록', 'coact.health'),
        ('behaviors', '행동 기록', 'coact.other')) v(k, lab, ev) loop
      dn := coalesce(jsonb_array_length(case when jsonb_typeof(new.payload->k) = 'array' then new.payload->k end), 0)
          - coalesce(jsonb_array_length(case when jsonb_typeof(old.payload->k) = 'array' then old.payload->k end), 0);
      continue when dn < 1 or dn > 3;          -- 처음 불러오기 · 합치기처럼 한꺼번에 늘어난 것은 알리지 않음
      arr := new.payload->k; lastid := arr->(jsonb_array_length(arr) - 1)->>'id';
      continue when lastid is null;
      for r in
        select distinct b.user_id from (select id as pet_id, owner_id as user_id from datasmith_pet.pets union select pet_id, user_id from datasmith_pet.pet_members) a
          join (select id as pet_id, owner_id as user_id from datasmith_pet.pets union select pet_id, user_id from datasmith_pet.pet_members) b on b.pet_id = a.pet_id
         where a.user_id = new.user_id and b.user_id <> new.user_id
      loop
        -- 동기화로 복사된 기록(이미 그 보호자 기록에 있는 것)은 알리지 않음
        continue when exists (select 1 from datasmith_pet.user_state s where s.user_id = r.user_id and s.payload->k @> jsonb_build_array(jsonb_build_object('id', lastid)));
        -- 내가 그 사람에게 「보기」를 막아 두었으면 알리지 않음(sql/1214)
        continue when exists (select 1 from public.ds_share_perms g where g.owner_id = new.user_id and g.member_id = r.user_id and g.svc = 'pet' and g.can_view = false);
        -- 받는 사람의 설정: 종류별 · 예전 한 줄(coact · pet.coactivity) 모두 켜져 있어야 함
        continue when not public.datasmith_notif_channel_ok(r.user_id, 'pet', '공동 보호자', ev, 'in_app');
        continue when not public.datasmith_notif_channel_ok(r.user_id, 'pet', '공동 보호자', 'coact', 'in_app');
        continue when not public.datasmith_notif_channel_ok(r.user_id, 'pet', '공동 보호자', 'pet.coactivity', 'in_app');
        eid := 'pet:coact:' || new.user_id || ':' || r.user_id || ':' || ev || ':' || bucket;
        perform public.datasmith_notif_insert(r.user_id, 'pet', actor || '님이 ' || petn || '의 ' || lab || '을 남겼습니다',
          '함께 돌보는 사람이 남긴 기록입니다. 눌러서 돌봄에서 보실 수 있습니다.', '/pet/', '공동 보호자', eid, new.user_id);
      end loop;
    end loop;
  exception when others then null;
  end;
  return null;
end $fn$;

-- 3) 장부 가족 · 가게 공간 — 함께 쓰는 사람이 올린 기록
create or replace function public._ds_biz_entry_notify() returns trigger
language plpgsql security definer set search_path to 'public', 'pg_temp' as $fn$
declare me uuid; prof record; cat record; who text; what text; amt text; r record; eid text; kindl text;
begin
  begin
    me := coalesce(new.created_by, auth.uid());
    if me is null then return null; end if;
    select id, name, user_id, template_key into prof from public.biz_profiles where id = new.profile_id;
    if prof.id is null then return null; end if;
    select name, kind into cat from public.biz_categories where id = new.category_id;
    who := left(public._ds_disp(me), 30);
    amt := to_char(round(new.amount), 'FM999,999,999,999,990');
    what := left(coalesce(nullif(trim(new.memo), ''), nullif(trim(cat.name), ''), '기록'), 24);
    kindl := case when cat.kind = 'revenue' then case when prof.template_key = 'family' then '수입' else '매출' end else '지출' end;
    for r in
      select distinct u from (select prof.user_id u union select m.user_id from public.biz_members m where m.profile_id = prof.id and m.user_id is not null) z
       where u is not null and u <> me
    loop
      continue when not public.datasmith_notif_channel_ok(r.u, 'asset', '공유 및 협업', 'space.add', 'in_app');
      eid := 'biz:add:' || me || ':' || r.u || ':' || prof.id || ':' || to_char(now() at time zone 'Asia/Seoul', 'YYYYMMDDHH24MI');
      perform public.datasmith_notif_insert(r.u, 'asset',
        who || '님이 ' || left(coalesce(nullif(trim(prof.name), ''), '함께 쓰는 공간'), 20) || '에 ' || what || ' ' || amt || '원을 올렸습니다',
        kindl || ' · ' || coalesce(cat.name, '분류 없음') || ' · ' || to_char(new.entry_date, 'FMMM"월" FMDD"일"'),
        '/ledger/', '공유 및 협업', eid, me);
    end loop;
  exception when others then null;
  end;
  return null;
end $fn$;
drop trigger if exists ds_biz_entry_notify on public.biz_entries;
create trigger ds_biz_entry_notify after insert on public.biz_entries for each row execute function public._ds_biz_entry_notify();

commit;
