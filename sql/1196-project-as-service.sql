-- 1196 계획서(Project)를 일곱 번째 서비스로 (2026-11-17 대표 지시 「계획서도 엄연한 서비스 — 무료 체험에는 포함, 유료 플랜에서는 골라야 씀」)
-- 바뀌는 것
--  ① 서비스 목록(datasmith_services)에 project 추가(고르는 개수에 들어감). 체험·코드·관리자 권한 설정은 이 목록을 보므로 자동으로 계획서가 나옵니다.
--  ② 계획서 잠금(ds_proj_allowed)이 「다른 서비스 가운데 하나라도」가 아니라 「계획서 권한」을 봅니다.
--  ③ 지금 서비스를 쓰고 있는 계정에는 계획서 권한을 같은 기간만큼 넣어 줍니다(쓰던 사람이 불리해지지 않게). 표식: note 가 '1196'으로 시작.
-- 이용자가 적은 기록은 바꾸지 않습니다. 순서: 스테이징 → 확인 → 대표 「실행해」 → 운영. 되돌리기: 1196-project-as-service-rollback.sql
insert into public.datasmith_services (key, label, sort, counted, active)
select 'project', 'DATASMITH Project', 60, true, true
where not exists (select 1 from public.datasmith_services where key = 'project');

-- 권한 표의 서비스 이름 점검에 project 를 더함(예전 점검은 여섯 개만 허용)
alter table public.datasmith_entitlements drop constraint if exists datasmith_entitlements_service_chk;
alter table public.datasmith_entitlements add constraint datasmith_entitlements_service_chk check (service_key = any (array['asset','pet','cv','business','workout','envelope','project'])) not valid;

insert into public.datasmith_entitlements (user_id, service_key, source, expires_at, note)
select e.user_id, 'project',
       (array_agg(e.source order by (e.expires_at is null) desc, e.expires_at desc))[1],
       case when bool_or(e.expires_at is null) then null else max(e.expires_at) end,
       '1196 계획서 서비스 전환: 이용 중인 기간 동안 유지'
from public.datasmith_entitlements e
join public.datasmith_services s on s.key = e.service_key and s.active
where (e.expires_at is null or e.expires_at > now()) and e.service_key <> 'project'
  and not exists (select 1 from public.datasmith_entitlements p where p.user_id = e.user_id and p.service_key = 'project')
group by e.user_id;

create or replace function public.ds_proj_allowed()
 returns boolean
 language sql
 stable
 set search_path to 'public'
as $function$
  select public.has_service_access('project');
$function$;
