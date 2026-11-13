-- 1137 — Pet 공동 보호자 알림: 받침 있는 이름 뒤에 「이」를 붙여 자연스럽게 (2026-11-13 대표 지시)
--  · 선택. 예: 「탄 산책 기록이 올라왔습니다」→「탄이 산책 기록이 올라왔습니다」, 「탄의 산책 기록」→「탄이의 산책 기록」. 받침이 없는 이름(리즈·비키)과 한글이 아닌 이름은 그대로입니다.
--  · 앞으로 만들어지는 알림에만 적용됩니다. 이미 받은 알림의 글은 바꾸지 않습니다.
--  · 알림 함수(pet_activity_notify)의 나머지 내용은 그대로 두고, 이름을 넣는 두 곳만 바꿉니다(이미 바뀌어 있으면 아무것도 하지 않습니다).
--  · 되돌리기: sql/1137-pet-notify-name-rollback.sql
create or replace function public.ds_ko_name_i(p_name text) returns text
language sql immutable set search_path to 'public' as $fn$
  select case
    when p_name is null or p_name = '' then p_name
    when ascii(right(p_name, 1)) between 44032 and 55203 and (ascii(right(p_name, 1)) - 44032) % 28 <> 0 then p_name || '이'
    else p_name end;
$fn$;

do $do$
declare def text; n int; a text := $a$coalesce(petn, '아이')$a$; b text := $b$public.ds_ko_name_i(coalesce(petn, '아이'))$b$;
begin
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
   where ns.nspname = 'datasmith_pet' and p.proname = 'pet_activity_notify';
  if def is null then raise exception 'pet_activity_notify not found'; end if;
  if position(b in def) > 0 then return; end if;
  n := (length(def) - length(replace(def, a, ''))) / length(a);
  if n <> 2 then raise exception 'unexpected pet_activity_notify body (found % places)', n; end if;
  execute replace(def, a, b);
end $do$;
select public.ds_ko_name_i('탄') as a, public.ds_ko_name_i('리즈') as b, public.ds_ko_name_i('Max') as c, public.ds_ko_name_i('아이') as d;
