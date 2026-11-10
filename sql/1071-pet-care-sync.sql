-- 1071 Pet 첫 기록 안내 · 산책 코스 이미지 계정 저장 · 공동 보호자 기록 알림 (되돌리기: 1071-pet-care-sync-rollback.sql)
-- A) livera_pet_nudge(): 가입 3일 뒤에도 Pet 기록이 하나도 없는 분께 첫 기록 안내 알림을 딱 1번만(예약 실행은 GitHub Actions 가 호출, 서비스 키 전용).
--    알림 설정에서 「목표·리마인드」를 끄면 보내지 않아요.
-- B) ds_walk_images: 산책 코스 이미지(지도 위 색칠한 코스)를 내 계정에 저장해 다른 기기에서도 보이게 해요. 본인만 읽고 쓸 수 있어요(RLS). 이미지 1장 400KB 이하, 계정당 300장.
-- C) 공동 보호자 기록 알림: 같은 아이를 함께 돌보는 보호자가 급여·산책·배변·물을 새로 기록하면 다른 보호자에게 앱 알림 1건(15분에 한 번). 동기화로 복사된 기록은 알리지 않아요. 알림 설정에서 끌 수 있어요.
-- 다시 실행해도 안전해요.
begin;
do $$ begin
  if to_regclass('moapet.user_state') is null then raise exception '먼저 Pet 표(moapet.user_state)가 필요합니다.'; end if;
  if to_regprocedure('public.livera_notif_insert(uuid,text,text,text,text,text,text,uuid)') is null then raise exception '먼저 sql/980 의 알림 함수가 필요합니다.'; end if;
end $$;

-- A) 첫 기록 안내 ---------------------------------------------------------------
create or replace function public.livera_pet_nudge()
returns int language plpgsql volatile security definer set search_path = public, moapet, auth, pg_temp as $fn$
declare r record; n int := 0; eid text;
begin
  for r in
    select u.id as uid from auth.users u
     where u.created_at <= now() - interval '3 days' and u.created_at >= now() - interval '21 days'
       and exists (select 1 from public.livera_entitlements e where e.user_id = u.id and e.service_key = 'pet')
       and not exists (
         select 1 from moapet.user_state s
          where s.user_id = u.id
            and (coalesce(jsonb_array_length(case when jsonb_typeof(s.payload->'logs') = 'array' then s.payload->'logs' end), 0)
               + coalesce(jsonb_array_length(case when jsonb_typeof(s.payload->'walks') = 'array' then s.payload->'walks' end), 0)
               + coalesce(jsonb_array_length(case when jsonb_typeof(s.payload->'poops') = 'array' then s.payload->'poops' end), 0)
               + coalesce(jsonb_array_length(case when jsonb_typeof(s.payload->'waters') = 'array' then s.payload->'waters' end), 0)) > 0)
     limit 200
  loop
    eid := 'pet:nudge.first:' || r.uid;
    if exists (select 1 from public.livera_notifications x where x.event_id = eid) then continue; end if;
    if not public.livera_notif_channel_ok(r.uid, 'os', '목표·리마인드', 'pet.nudge', 'in_app') then continue; end if;
    perform public.livera_notif_insert(r.uid, 'os', '첫 기록, 가볍게 남겨 볼까요',
      'Pet에서 밥이나 산책을 딱 한 번만 기록해 보세요. 기록이 쌓일수록 알러지·물·산책 분석이 정확해져요.', '/datasmith-pet/', '목표·리마인드', eid, null);
    n := n + 1;
  end loop;
  return n;
end $fn$;
revoke all on function public.livera_pet_nudge() from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function public.livera_pet_nudge() to service_role; end if; end $$;

-- B) 산책 코스 이미지 계정 저장 ------------------------------------------------------
create table if not exists public.ds_walk_images (
  user_id uuid not null references auth.users(id) on delete cascade,
  walk_id text not null check (char_length(walk_id) between 1 and 80),
  img text not null check (img ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$' and char_length(img) < 400000),
  updated_at timestamptz not null default now(),
  primary key (user_id, walk_id)
);
alter table public.ds_walk_images enable row level security;
drop policy if exists ds_walk_images_own on public.ds_walk_images;
create policy ds_walk_images_own on public.ds_walk_images for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create or replace function public.ds_walk_images_cap() returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if (select count(*) from public.ds_walk_images where user_id = new.user_id) >= 300 then
    delete from public.ds_walk_images where (user_id, walk_id) in (select user_id, walk_id from public.ds_walk_images where user_id = new.user_id order by updated_at asc limit 1);
  end if;
  return new;
end $$;
drop trigger if exists trg_ds_walk_images_cap on public.ds_walk_images;
create trigger trg_ds_walk_images_cap before insert on public.ds_walk_images for each row execute function public.ds_walk_images_cap();

-- C) 공동 보호자 기록 알림 -----------------------------------------------------------
create or replace function moapet.pet_activity_notify() returns trigger
language plpgsql security definer set search_path = public, moapet, auth, pg_temp as $fn$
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
    select coalesce(nullif(p.display_name, ''), '공동 보호자') into actor from moapet.profiles p where p.id = new.user_id;
    actor := coalesce(actor, '공동 보호자');
    bucket := to_char(now() at time zone 'Asia/Seoul', 'YYYYMMDDHH24') || (extract(minute from now())::int / 15)::text;
    for r in
      select distinct b.user_id from (select id as pet_id, owner_id as user_id from moapet.pets union select pet_id, user_id from moapet.pet_members) a
        join (select id as pet_id, owner_id as user_id from moapet.pets union select pet_id, user_id from moapet.pet_members) b on b.pet_id = a.pet_id
       where a.user_id = new.user_id and b.user_id <> new.user_id
    loop
      -- 동기화로 복사된 기록(이미 다른 보호자 기록에 있는 것)은 알리지 않음
      if exists (select 1 from moapet.user_state s where s.user_id = r.user_id and s.payload->k @> jsonb_build_array(jsonb_build_object('id', lastid))) then continue; end if;
      if not public.livera_notif_channel_ok(r.user_id, 'moapet', '공동 보호자', 'pet.coactivity', 'in_app') then continue; end if;
      eid := 'pet:coact:' || new.user_id || ':' || r.user_id || ':' || bucket;
      perform public.livera_notif_insert(r.user_id, 'moapet', coalesce(petn, '아이') || ' ' || lab || '이 올라왔어요',
        actor || '님이 ' || coalesce(petn, '아이') || '의 ' || lab || '을 남겼어요.', '/datasmith-pet/', '공동 보호자', eid, new.user_id);
    end loop;
  exception when others then null;
  end;
  return null;
end $fn$;
drop trigger if exists trg_pet_activity_notify on moapet.user_state;
create trigger trg_pet_activity_notify after update on moapet.user_state for each row when (old.payload is distinct from new.payload) execute function moapet.pet_activity_notify();
commit;
