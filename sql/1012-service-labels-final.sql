-- ============================================================
-- [1012] 서비스 표시명 최종 정리 — 이용 권한 알림 문구 (선택 SQL · 재실행 안전)
--   실행 위치: Supabase SQL Editor (전체 실행)  ·  실행 순서: 1010 이후(언제든 가능)
--   필요 여부: 선택 — 실행하지 않아도 화면에서는 과거 명칭이 자동으로 현재 명칭으로 표시됩니다.
--              실행하면 앞으로 새로 만들어지는 알림 문구 자체가 처음부터 올바르게 저장됩니다.
--
--   변경 내용: 함수 1개(os_notify_entitlement)의 "표시 문자열"만 교체
--     livfolio→DATASMITH Asset · moapet→DATASMITH Pet · resume→DATASMITH CV · business→DATASMITH Business
--   · 테이블·컬럼·RLS·기존 알림 데이터·서비스 내부 키는 변경 없음
--   · 롤백: 1012-service-labels-final-rollback.sql (973 의 이전 문구로 되돌림)
-- ============================================================
create or replace function public.os_notify_entitlement() returns trigger
language plpgsql security definer set search_path = public as $$
declare lbl text;
begin
  select case new.service_key when 'livfolio' then 'DATASMITH Asset' when 'moapet' then 'DATASMITH Pet'
         when 'resume' then 'DATASMITH CV' when 'business' then 'DATASMITH Business' else new.service_key end into lbl;
  insert into public.livera_notifications(user_id, svc, notification_type, title, body, href, important, dedupe_key)
  values (new.user_id, new.service_key, 'entitlement',
    lbl || ' 이용 권한이 추가되었습니다.',
    case new.source when 'free7' then '7일 무료 체험이 시작되었습니다.'
                    when 'admin' then '운영자가 이용 권한을 부여했습니다.'
                    else '이용 권한이 활성화되었습니다.' end
    || case when new.expires_at is null then '' else ' · 만료: ' || to_char(new.expires_at, 'YYYY-MM-DD HH24:MI') end,
    '/', new.source = 'admin',
    'svc:' || new.user_id || ':' || new.service_key || ':' || coalesce(new.source, 'x'))
  on conflict do nothing;
  return new;
end $$;
