-- ============================================================
-- 1081-drop-old-storage-overloads.sql — 저장공간 함수 3개의 옛 버전(인자가 적은 쪽) 삭제
-- 원인: 1035 를 고치기 전 버전이 운영에 먼저 적용되어 옛 함수가 남아, 같은 이름 함수가 2개씩 공존(호출이 모호해져 오류 가능).
--   · datasmith_storage_quota(uuid)  · datasmith_storage_used(uuid)  · admin_storage_set_extra(uuid,bigint,int,text)
-- 조치: 새 버전(인자 추가형)이 있을 때만 옛 버전 삭제. 표·데이터는 건드리지 않음. 다른 객체가 옛 함수에 묶여 있으면 오류로 전체 취소.
-- 새 버전은 추가 인자를 생략하면 기본값(파일 저장소 / DB 추가분 0)으로 동작하므로 기능은 같습니다. 여러 번 실행해도 안전.
-- ============================================================
do $a$
begin
  if to_regprocedure('public.datasmith_storage_quota(uuid,text)') is null
     or to_regprocedure('public.datasmith_storage_used(uuid,text)') is null
     or to_regprocedure('public.admin_storage_set_extra(uuid,bigint,integer,text,bigint)') is null then
    raise exception '새 버전 함수가 없어 중단합니다. 저에게 알려 주세요.';
  end if;
  drop function if exists public.datasmith_storage_quota(uuid);
  drop function if exists public.datasmith_storage_used(uuid);
  drop function if exists public.admin_storage_set_extra(uuid, bigint, integer, text);
end
$a$;
