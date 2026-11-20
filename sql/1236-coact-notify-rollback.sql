-- 1236-coact-notify 되돌리기: 예전 공동 보호자 알림(급여 · 물 · 산책 · 배변, 15분)으로 돌리고 장부 공간 알림을 끕니다.
-- 이미 만들어진 알림 줄은 지우지 않습니다(이용자에게 이미 보인 것).
begin;
drop trigger if exists ds_biz_entry_notify on public.biz_entries;
drop function if exists public._ds_biz_entry_notify();
delete from public.datasmith_notif_events where (service = 'pet' and category = '공동 보호자' and event_key in ('coact.feed','coact.med','coact.walk','coact.potty','coact.health','coact.other'))
   or (service = 'asset' and category = '공유 및 협업' and event_key = 'space.add');
insert into public.datasmith_notif_events(service, category, event_key, label) values ('pet', '공동 보호자', 'coact', '함께 돌보는 사람이 올린 기록') on conflict do nothing;

create or replace function datasmith_pet.pet_activity_notify() returns trigger
language plpgsql security definer set search_path to 'public', 'datasmith_pet', 'auth', 'pg_temp' as $function$
declare k text; lab text; dn int; arr jsonb; lastid text; petn text; actor text; r record; eid text; bucket text;
begin
  begin
    if old.payload is not distinct from new.payload then return null; end if;
    for k, lab in select * from (values ('logs','급여 기록'),('walks','산책 기록'),('poops','배변 기록'),('pees','배변 기록'),('waters','물 기록')) v(k, lab) loop
      dn := coalesce(jsonb_array_length(case when jsonb_typeof(new.payload->k) = 'array' then new.payload->k end), 0)
          - coalesce(jsonb_array_length(case when jsonb_typeof(old.payload->k) = 'array' then old.payload->k end), 0);
      if dn >= 1 and dn <= 3 then exit; end if;
      lab := null;
    end loop;
    if lab is null then return null; end if;
    arr := new.payload->k; lastid := arr->(jsonb_array_length(arr) - 1)->>'id';
    if lastid is null then return null; end if;
    select e.value->>'name' into petn from jsonb_array_elements(case when jsonb_typeof(new.payload->'pets') = 'array' then new.payload->'pets' else '[]'::jsonb end) e(value)
      where e.value->>'id' = new.payload->>'activePetId' limit 1;
    select coalesce(nullif(p.display_name, ''), '공동 보호자') into actor from datasmith_pet.profiles p where p.id = new.user_id;
    actor := coalesce(actor, '공동 보호자');
    bucket := to_char(now() at time zone 'Asia/Seoul', 'YYYYMMDDHH24') || (extract(minute from now())::int / 15)::text;
    for r in
      select distinct b.user_id from (select id as pet_id, owner_id as user_id from datasmith_pet.pets union select pet_id, user_id from datasmith_pet.pet_members) a
        join (select id as pet_id, owner_id as user_id from datasmith_pet.pets union select pet_id, user_id from datasmith_pet.pet_members) b on b.pet_id = a.pet_id
       where a.user_id = new.user_id and b.user_id <> new.user_id
    loop
      if exists (select 1 from datasmith_pet.user_state s where s.user_id = r.user_id and s.payload->k @> jsonb_build_array(jsonb_build_object('id', lastid))) then continue; end if;
      if not public.datasmith_notif_channel_ok(r.user_id, 'pet', '공동 보호자', 'pet.coactivity', 'in_app') then continue; end if;
      eid := 'pet:coact:' || new.user_id || ':' || r.user_id || ':' || bucket;
      perform public.datasmith_notif_insert(r.user_id, 'pet', public.ds_ko_name_i(coalesce(petn, '아이')) || ' ' || lab || '이 올라왔습니다',
        actor || '님이 ' || public.ds_ko_name_i(coalesce(petn, '아이')) || '의 ' || lab || '을 남겼습니다.', '/datasmith-pet/', '공동 보호자', eid, new.user_id);
    end loop;
  exception when others then null;
  end;
  return null;
end $function$;
commit;
