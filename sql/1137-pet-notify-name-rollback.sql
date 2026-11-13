-- 1137 되돌리기 — 알림 함수의 이름 넣는 곳을 원래대로 돌리고 도우미 함수를 없앱니다. 이미 받은 알림은 바꾸지 않습니다.
do $do$
declare def text; a text := $a$public.ds_ko_name_i(coalesce(petn, '아이'))$a$; b text := $b$coalesce(petn, '아이')$b$;
begin
  select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
   where ns.nspname = 'datasmith_pet' and p.proname = 'pet_activity_notify';
  if def is not null and position(a in def) > 0 then execute replace(def, a, b); end if;
end $do$;
drop function if exists public.ds_ko_name_i(text);
