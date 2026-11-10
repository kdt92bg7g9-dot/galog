-- SQL 적용 점검 (읽기만 해요 · 아무것도 바꾸지 않아요)
-- 운영·스테이징 Supabase의 SQL Editor에서 각각 실행해, 두 결과를 비교하세요. 「적용됨」이 아닌 줄이 빠진 SQL이에요.
select sql_no, 내용, case when ok then '적용됨' else '빠짐' end as 상태
from (values
  ('1017', 'Workout 기본',            to_regclass('public.wk_sessions') is not null),
  ('1018', 'Workout 커뮤니티',        to_regprocedure('public.wk_feed(integer)') is not null),
  ('1030', 'Workout 함께 운동',       exists (select 1 from pg_proc where proname like 'wk_party%')),
  ('1034', '커뮤니티 신고·제재',      to_regprocedure('public.cm_restricted(uuid)') is not null),
  ('1036', 'Envelope 서비스',              exists (select 1 from pg_proc where proname like 'cnc_%')),
  ('1037', '서비스 평가',             to_regclass('public.ds_feedback') is not null),
  ('1040', '통합 백업(복구 포함)',    to_regprocedure('public.ds_export_complete()') is not null),
  ('1047', '오류 기록',               to_regclass('public.livera_client_errors') is not null),
  ('1048', '내부 저장 이름 변경(datasmith_asset·pet·cv)', to_regnamespace('datasmith_asset') is not null and to_regnamespace('livfolio') is null),
  ('1049', '알림 제목 표기',          exists (select 1 from pg_proc where prosrc like '%DATASMITH %|| lbl || %이용 권한이 추가됐어요%')),
  ('1050', 'Envelope 알림',                to_regprocedure('public.cnc_due_notifications(timestamptz)') is not null),
  ('1052', '샘플 데이터',             to_regprocedure('public._ds_sample_src(text)') is not null),
  ('1053', '실시간 문의',             to_regclass('public.ds_chat_conversations') is not null),
  ('1054', '공용 커뮤니티',           to_regclass('public.community_threads') is not null),
  ('1055', '오류 보고',               to_regclass('public.ds_error_reports') is not null),
  ('1056', '닉네임 정책',             to_regprocedure('public.community_nick_violation(text,uuid)') is not null),
  ('1057', '커뮤니티 글 수정',        to_regprocedure('public.community_thread_edit(uuid,text)') is not null),
  ('1059', 'Free 시작 오류 수정',       coalesce((select prosecdef from pg_proc where proname='start_free_trial' limit 1), false)),
  ('1058', '자주 고른 종목 추천',     to_regprocedure('public.wk_popular_exercises()') is not null),
  ('1060', '사용 목표·리마인드',      to_regprocedure('public.engage_due_notifications(timestamptz)') is not null),
  ('1061', '트래픽 분석',            to_regclass('public.ds_traffic_hourly') is not null),
  ('1062', '신규 가입 알림',          to_regprocedure('public.ds_signup_alert()') is not null),
  ('1065', '가입 즉시 무료 7일 자동',  to_regprocedure('public.livera_grant_free_trial(uuid)') is not null),
  ('1066', '최고관리자 Pet 프로필 조회', to_regprocedure('public.admin_pet_list(text,integer,integer)') is not null),
  ('1067', '성장 분석', to_regprocedure('public.admin_growth_trend()') is not null),
  ('1068', '계정당 재방문·체류 시간', to_regprocedure('public.admin_usage_summary(integer)') is not null),
  ('1069', '이탈 구간 트래킹', to_regprocedure('public.admin_exit_summary(integer,text)') is not null),
  ('1070', '운영 인사이트(저장·오류 알림·알림 시간대)', to_regprocedure('public.admin_event_summary(integer)') is not null),
  ('1071', 'Pet 첫 기록 안내·코스 이미지 계정 저장·공동 보호자 알림', to_regprocedure('public.livera_pet_nudge()') is not null),
  ('1072', '트래픽 기기 필터', to_regprocedure('public.admin_traffic_summary(integer,text,text)') is not null),
  ('1073', 'Pet 가족 연결 점검', to_regprocedure('public.admin_pet_link_audit()') is not null)
) t(sql_no, 내용, ok)
order by sql_no;
