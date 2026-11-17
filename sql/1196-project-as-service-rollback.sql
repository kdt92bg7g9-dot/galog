-- 1196 되돌리기: 잠금을 예전 방식으로, 넣어 준 권한(표식 '1196')과 서비스 목록의 project 를 지움. 이용자 기록은 건드리지 않습니다.
-- 주의: 1196 뒤에 관리자·코드로 따로 준 project 권한(표식 없음)은 남습니다 — 서비스 목록에서 빠지면 쓰이지 않을 뿐입니다.
create or replace function public.ds_proj_allowed()
 returns boolean
 language sql
 stable
 set search_path to 'public'
as $function$
  select exists (select 1 from public.datasmith_services s where s.active and public.has_service_access(s.key));
$function$;
delete from public.datasmith_entitlements where service_key = 'project' and note like '1196%';
delete from public.datasmith_services where key = 'project';
-- 권한 표 점검을 예전(여섯 개)으로 되돌리려면 project 권한이 하나도 없어야 합니다. 남아 있으면 아래 두 줄은 건너뜁니다.
-- alter table public.datasmith_entitlements drop constraint if exists datasmith_entitlements_service_chk;
-- alter table public.datasmith_entitlements add constraint datasmith_entitlements_service_chk check (service_key = any (array['asset','pet','cv','business','workout','envelope'])) not valid;
