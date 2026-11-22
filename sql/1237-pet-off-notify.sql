-- 1237 공동 보호자 알림: ① 보는 아이를 바꿀 때 생기는 가짜 알림을 막고 ② 기록한 사람 · 받는 사람이 그 아이 프로필을 꺼 두었으면 보내지 않습니다(2026-11-22 대표 「보일 프로필 끄면 알림도 같이 꺼져야」).
-- 투약 · 그루밍 알림(1223 · 1138)은 이미 꺼 둔 아이를 건너뜁니다. 이 파일은 datasmith_pet.pet_activity_notify 한 함수만 바꿉니다.
-- 이용자 기록 · 알림 줄은 바꾸거나 지우지 않습니다. 되돌리기: 1237-pet-off-notify-rollback.sql(1236 의 함수 그대로).
begin;
create or replace function datasmith_pet.pet_activity_notify() returns trigger
language plpgsql security definer set search_path to 'public', 'datasmith_pet', 'auth', 'pg_temp' as $fn$
declare apid text; apn text; aps text; k text; lab text; ev text; dn int; arr jsonb; lastid text; petn text; actor text; r record; eid text; bucket text;
begin
  begin
    if old.payload is not distinct from new.payload then return null; end if;
    -- 보는 아이를 바꾸면(아이 고르기 · 프로필 끄기) 화면의 기록 묶음이 통째로 바뀌어 새 기록처럼 보입니다 — 그때는 알리지 않습니다(2026-11-22 확인: 아이를 끄는 순간 「비키의 산책 기록」 · 「탄이의 급여 기록」 알림이 잘못 나감)
    if (old.payload->>'activePetId') is distinct from (new.payload->>'activePetId') then return null; end if;
    -- 기록한 사람이 그 아이를 자기 화면에서 꺼 두었으면 알리지 않습니다
    if coalesce((new.payload->'petOff'->>(new.payload->>'activePetId'))::boolean, false) then return null; end if;
    select e.value->>'name' into petn from jsonb_array_elements(case when jsonb_typeof(new.payload->'pets') = 'array' then new.payload->'pets' else '[]'::jsonb end) e(value)
      where e.value->>'id' = new.payload->>'activePetId' limit 1;
    apid := new.payload->>'activePetId';
    select lower(trim(coalesce(e.value->>'name', ''))), coalesce(nullif(e.value->>'species', ''), 'dog') into apn, aps
      from jsonb_array_elements(case when jsonb_typeof(new.payload->'pets') = 'array' then new.payload->'pets' else '[]'::jsonb end) e(value)
     where e.value->>'id' = apid limit 1;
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
        -- 받는 사람이 「화면에 보이는 프로필」에서 이 아이를 껐으면 알림도 보내지 않음(같은 아이: 같은 번호 또는 같은 이름 · 종류 — 기기끼리 합칠 때와 같은 기준)
        continue when exists (select 1 from datasmith_pet.user_state s,
            jsonb_array_elements(case when jsonb_typeof(s.payload->'pets') = 'array' then s.payload->'pets' else '[]'::jsonb end) q(value)
           where s.user_id = r.user_id
             and (q.value->>'id' = apid or (apn <> '' and lower(trim(coalesce(q.value->>'name', ''))) = apn and coalesce(nullif(q.value->>'species', ''), 'dog') = aps))
             and coalesce((s.payload->'petOff'->>(q.value->>'id'))::boolean, false));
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


commit;
