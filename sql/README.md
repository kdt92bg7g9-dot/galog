# 통합 SQL 실행 가이드

Supabase 대시보드 → rnyfvhttbqkuaixotloc 프로젝트 → SQL Editor 에서:

1. **이 파일 하나만 실행**: `000-master-all-in-one.sql` 전체 붙여넣기 → Run
   - livfolio / resume_archive / moapet 스키마 + 공용 public.svc_users
     + 멤버십·서비스 접근(999) + 서비스별 RLS(920) + 함께 쓰기(950) 전부 포함.
   - 여러 번 실행해도 안전(멱등): 테이블·인덱스·컬럼은 `if not exists`,
     함수는 `create or replace`, 정책·트리거는 `drop ... if exists` 후 생성.
2. **스키마 노출 확인(필수)**: Project Settings → API → Exposed schemas 에
   `public, livfolio, resume_archive, moapet` 이 모두 있는지 확인 (없으면 추가 후 Save).
   master 파일의 ALTER DATABASE 문이 자동으로 넣어주지만, 대시보드에서 확인하는 게 확실합니다.
3. **주의**: `900-migrate-existing-public-data.sql` 은 일회성 데이터 이행 파일입니다 —
   이미 이행을 마친 프로젝트에서 다시 실행하면 livfolio 데이터를 구(public) 스냅샷으로
   되돌리므로 절대 다시 실행하지 마세요. 나머지 개별 번호 파일(920/950/999)은
   변경 이력 참고용이고 master 에 통합되어 있으므로 따로 실행하지 않습니다.

각 서비스 코드는 자기 스키마로만 요청합니다(supabase-js `db.schema` 옵션 / REST `Accept-Profile` 헤더).

## SQL Editor로 실행할 때 (스니펫 저장 크기 제한 회피)
마스터 하나가 너무 커서 Supabase SQL Editor에서 "Failed to rename snippet: request entity too large"가 뜨면, 아래 3분할 파일을 part1 → part2 → part3 순서로 각각 새 쿼리 탭에 붙여넣어 실행합니다. 세 파일을 이어 붙이면 마스터와 정확히 같습니다(재조립 검증 완료).
- 000-master-part1.sql (1/3)
- 000-master-part2.sql (2/3)
- 000-master-part3.sql (3/3)
psql로 실행할 때는 이 파일들을 쓰지 말고 000-master-all-in-one.sql 하나만 쓰면 됩니다.


## 997·998 — 홈페이지 조건 설정 (선택)
- `997-site-controls.sql`: 서비스 이용 차단·신규 가입 차단 설정 저장(테이블 1개+함수 2개). 롤백 `997-site-controls-rollback.sql`
- `998-signup-guard.sql`: (선택, 997 선행) 화면을 거치지 않는 가입도 서버에서 차단. 롤백 `998-signup-guard-rollback.sql`


## 1000 — 가입 중 Redeem Code 사전 확인 (선택)
- `1000-redeem-code-check.sql`: 가입 화면에서 코드 유효성·등급 일치만 확인(코드 소진 없음). 롤백 `1000-redeem-code-check-rollback.sql`

- 1002-clear-reentry-lock.sql — (선택) 특정 이메일 1개의 탈퇴 후 7일 재가입 제한만 해제(백업 후). 롤백: 1002-clear-reentry-lock-rollback.sql

- 1010-business-service.sql — (Business 가입·코드 발급에 필수) 4번째 서비스 DATASMITH Business와 별도 등급 추가. 롤백: 1010-business-service-rollback.sql

## 1011 · 1012 (DATASMITH Business 2단계)

| 파일 | 필요 여부 | 내용 | 롤백 |
|---|---|---|---|
| 1011-business-core.sql | Business 화면 사용 시 필요 (1010 다음) | biz_profiles·biz_categories·biz_entries 3개 테이블(RLS), biz_monthly_summary·biz_export·biz_import | 1011-business-core-rollback.sql (Business 데이터 삭제됨 — 먼저 백업) |
| 1012-service-labels-final.sql | 선택 | 이용 권한 알림 문구 서비스명(Asset/Pet/CV/Business) | 1012-service-labels-final-rollback.sql |

## 1013 (DATASMITH Business 3단계 — 재고)

| 파일 | 필요 여부 | 내용 | 롤백 |
|---|---|---|---|
| 1013-business-inventory.sql | 재고 탭 사용 시 필요 (1011 다음) | biz_items·biz_stock_moves 테이블(RLS), biz_export·biz_import 재고 포함으로 교체 | 1013-business-inventory-rollback.sql (재고 데이터 삭제됨 — 먼저 백업) |

## 1014 (DATASMITH Business 4단계 — 고정비·자산(감가상각)·세금 계산 저장)

| 파일 | 필요 여부 | 내용 | 롤백 |
|---|---|---|---|
| 1014-business-ops.sql | 「고정비」「자산」「세금 계산 저장」 사용 시 필요 (1013 다음) | biz_fixed_costs·biz_assets·biz_tax_calcs 테이블(RLS), biz_export·biz_import(version 3) 교체 | 1014-business-ops-rollback.sql (저장된 고정비·자산·세금 계산 삭제됨 — 먼저 백업) |

## 1015 (DATASMITH Business 5단계 — 멤버 공유·권한)

| 파일 | 필요 여부 | 내용 | 롤백 |
|---|---|---|---|
| 1015-business-members.sql | 「멤버 공유·권한」 사용 시 필요 (1014 다음) | biz_members·biz_invites·biz_invite_attempts 테이블, 권한 판정 함수(biz_can 등), 초대 코드 발급·수락 함수, 기존 biz_* 테이블 RLS를 멤버 권한 기준으로 교체 | 1015-business-members-rollback.sql (멤버 연결·초대 코드 삭제, 기존 RLS 복원 — 사업장 데이터는 유지) |

## 1016 (DATASMITH Business 6단계 — 거래처 · 미수금/미지급금 · 월 목표)

| 파일 | 필요 여부 | 내용 | 롤백 |
|---|---|---|---|
| 1016-business-bills.sql | 「거래처·미수/미지급」「월 목표」 사용 시 필요 (1015 다음) | biz_partners·biz_bills·biz_goals 테이블(RLS, 멤버 권한 ar·goal 연동), biz_clean_perms·biz_export·biz_import(version 4) 교체 | 1016-business-bills-rollback.sql (거래처·미수/미지급·목표 데이터 삭제됨 — 먼저 백업) |


## 1017 — Workout 1단계 (선택 · Workout 이용에 필요)
- 파일: sql/1017-workout-core.sql · 되돌리기: sql/1017-workout-core-rollback.sql
- 새 표 4개(wk_sessions·wk_sets·wk_custom_exercises·wk_plans) + 함수 2개(wk_export·wk_import). 기존 표·함수는 변경하지 않습니다.
- 모든 표 RLS(본인 데이터만). 실행하지 않으면 Workout 은 「저장소 준비 중」 안내만 표시됩니다.
- 되돌리면 저장된 운동 기록이 삭제됩니다(복원 불가) — 먼저 앱의 「백업」으로 내려받으세요.


## 1018 — Workout 2단계: 커뮤니티 · 전문가 인증 (선택 · 1017 적용 후)
- 파일: sql/1018-workout-community.sql · 되돌리기: sql/1018-workout-community-rollback.sql
- 내용: 표 6개(커뮤니티 설정·좋아요·조언·신고·전문가·인증 신청), 비공개 저장소 `wk-proofs`(증빙 파일, 5MB), 함수 약 17개. 기존 표·함수는 wk_sessions 에 `is_public` 열 1개만 추가
- 공개 정보에는 이메일·실명이 없고 닉네임만 나옵니다. 표 직접 접근은 막고 함수로만 읽고 씁니다
- 순서: 1017 → 1018. 다시 실행해도 안전합니다(중복 생성 없음)

## 1019 — Workout 2-2단계: 실시간 랭킹 · 타이틀 (선택 · 1018 적용 후)
- 파일: sql/1019-workout-ranking.sql · 되돌리기: sql/1019-workout-ranking-rollback.sql
- 내용: 표 1개(타이틀), 함수 4개(랭킹·타이틀 부여·대표 선택), 피드 함수에 타이틀 표시 추가, 커뮤니티 설정에 대표 타이틀 열 1개. 기존 데이터 삭제 없음
- 순서: 1017 → 1018 → 1019. 1019 적용 후에는 1018을 다시 실행하지 마세요(피드의 타이틀 표시가 사라짐)

## 1020 — 멤버십 서비스 수 비례 + Master 등급 + Workout 멤버십 적용 (선택 · 새 멤버십 구성에 필요)
- 파일: sql/1020-membership-scaling.sql · 되돌리기: sql/1020-membership-scaling-rollback.sql
- 순서: 1010 이후 아무 때나 실행(Workout 기능 자체는 1017→1018→1019). 실행 전에는 기존 동작(Workout은 모든 회원에게 열림, Plus 1·Premium 2·Elite 전체)이 유지됩니다.
- 내용: 서비스 목록 표(livera_services) 도입. 서비스 수 N(Business 제외)에 비례해 Plus=max(1,round(N/3)), Premium=max(2,round(N/2)), Elite=max(3,N−1), Master=N(전체). 새 서비스는 목록에 한 줄만 추가하면 등급 구성이 자동 조정됩니다. Master는 Redeem Code로만 부여.
- 주의: 기존 Elite 회원은 현재 서비스 전체 권한이 이용권으로 옮겨져 유지됩니다(백필).
- 되돌리기: Master 회원이 있으면 거부됩니다. 실행 후 sql/1010-business-service.sql 을 다시 실행해 함수를 복원하세요.


## 1021 — Workout 신체 정보 · 인바디 · 칼로리 (선택 · 1017 적용 후, 새 기능에만 필요)
- 파일: sql/1021-workout-body.sql · 되돌리기: sql/1021-workout-body-rollback.sql
- 내용: 표 2개(wk_profile 성별·키·몸무게·출생연도+동의 시각, wk_body_logs 인바디 날짜별 JSON), wk_sets 에 세트 진행 시간(active_sec) 칸 1개 추가. 모두 본인만 조회(RLS), 커뮤니티에 공개되지 않음
- 실행 전에는 설정의 신체·인바디 영역이 「준비 중」으로 보이고 나머지는 그대로입니다. 되돌리면 신체·인바디 데이터가 삭제됩니다(먼저 백업)

## 1022 — Workout 기록 방식 · 구간 기록 · 보고서 항목 (선택 · 1017 적용 후, 공유는 1018 이후)
- 파일: sql/1022-workout-flows.sql · 되돌리기: sql/1022-workout-flows-rollback.sql
- 내용: 표 4개(wk_flows 내 기록 방식, wk_laps 구간 기록, wk_session_metrics 운동 1회 요약값, wk_flow_reports 신고), wk_plans.report_defs 칸 1개, 함수 4개(공유·목록·불러오기·신고). 공유는 방식의 이름·구간 구성만 닉네임과 함께 보이고 운동 기록은 공유되지 않음
- 순서: 1017 → 1018 → 1019 → (1020) → 1021 → 1022. 1019 적용 후에는 1018을 다시 실행하지 마세요
- 되돌리면 기록 방식·구간 기록이 삭제됩니다(먼저 백업)

## 1023 — Workout 종목 직접 추가 (선택 · 1017/1022 적용 후, 「+ 종목 추가」에만 필요)
- 파일: sql/1023-workout-custom-sports.sql · 되돌리기: sql/1023-workout-custom-sports-rollback.sql
- 내용: 새 표 없음. wk_sessions·wk_flows 의 「종목」 칸 허용 값을 기본 7종 → 한글·영문·숫자 12자 이내 이름으로 넓힘. 기존 기록은 그대로
- 되돌리면 직접 추가한 종목의 기록은 「기타」로 바뀝니다(삭제되지 않음)


## 1024 — Free 7일 전체 서비스 이용 (선택 · 1020 적용 후)
- 파일: sql/1024-free-all-services.sql · 되돌리기: sql/1024-free-all-services-rollback.sql
- 하는 일: 무료 이용 시작 시 Business 를 제외한 모든 서비스를 7일 동안 열어 줍니다(서비스가 늘어도 자동 포함). 이미 무료 이용을 쓴 계정·유료 회원은 바뀌지 않습니다.

## 한 번에 실행하는 묶음 (BUNDLE) — 「데이터 저장소를 준비하고 있습니다」 해결용
- `BUNDLE-A-business.sql` : 1010→1016(Business 전부). Business 화면이 「데이터 저장소를 준비하고 있습니다」일 때 이것 하나만 실행.
- `BUNDLE-B-workout.sql` : 1017→1019 + 1021→1023(Workout 저장소·몸 분석·흐름·직접 만든 종목). Workout이 「저장소를 준비하는 중」일 때 실행. 멤버십 개편(1020)·Free 7일(1024)은 포함하지 않으며 필요하면 따로 실행합니다.
- 두 묶음 모두 순서대로 두 번 실행해도 오류가 없음을 시험했습니다(PGlite). 개별 SQL을 고치면 `python3 scripts/build-sql-bundles.py` 로 다시 생성합니다.
- 실행 링크: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/BUNDLE-A-business.sql · https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/BUNDLE-B-workout.sql (SQL Editor: https://supabase.com/dashboard/project/rnyfvhttbqkuaixotloc/sql/new)

## 1026 Workout 식단 기록 (선택)
- 필요: 식단 기록·AI 불러오기·분석 사용 시(1017 이후). 새 표 wk_meals 1개만 추가, RLS 본인만. 롤백: 1026-workout-meals-rollback.sql(식단 기록 삭제)
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1026-workout-meals.sql

## 1027 통합 함께 쓰기 2단계 — Asset·Pet 연결 (선택)
- 필요: 1025 실행 후. 내 계정의 Asset·Pet 공유 스위치가 실제 권한(Asset 가정 연결, Pet 공동 보호자)을 바꾸게 함. 1025에서 빠졌을 수 있는 Asset 이관도 보정. 기존 데이터 삭제 없음. 롤백: 1027-account-links-services-rollback.sql
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1027-account-links-services.sql

## 1028 통합 함께 쓰기 3단계(Business) (선택)
- 필요: 1015(또는 BUNDLE-A) → 1025 → 1027 실행 후. 내 계정에서 Business 공유 on/off와 메뉴별 권한(없음/보기/편집)을 설정하면 상대가 내 모든 사업장의 멤버로 자동 반영(새 사업장 포함). 기존 멤버·권한은 그대로 유지·복사. 롤백: 1028-account-links-business-rollback.sql
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1028-account-links-business.sql

## 1029 연결 요청 가입 확인 (선택)
- 필요: 1025 후. 요청 시 가입된 계정인지 확인하고, 미가입이면 요청이 만들어지지 않음(실패 시도도 하루 30회 한도 포함). 롤백: 1029-account-link-verify-rollback.sql
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1029-account-link-verify.sql

## 1030 Workout 함께 운동(파티) (선택)
- 필요: 1017 · 1025 · 1027 후. 새 표 3개(파티·참여자·응원), 함수로만 접근. 서로 Workout 공유를 켠 연결 사용자끼리만. 롤백: 1030-workout-party-rollback.sql(파티 기록 삭제)
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1030-workout-party.sql

## 1031 휴면 계정 관리 (선택)
- 새 표 3개(설정·계정 상태·안내 메일), 기본값 꺼짐(켜기 전에는 아무 계정도 바뀌지 않음). 롤백: 1031-dormant-accounts-rollback.sql
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1031-dormant-accounts.sql

## 1032 보안 보강 — 계정 삭제 함수 본인 확인 (권장 · 가능한 한 빨리)
- 삭제 함수 2개(purge_account_services·hard_delete_auth_user)에 「본인 또는 서버 키만」 확인 추가, 회원 상세 조회(admin_member_detail)에 관리자 확인 추가. 재실행 안전. 오래된 스키마 파일을 다시 실행했다면 1032를 다시 실행하세요.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1032-secure-account-delete-rpc.sql

## 1033 Super 등급(관리자 전용, 선택)
- 필요: 1020 후. 가입 화면·Redeem Code에는 나오지 않고 「회원 권한 관리」에서만 지정하는 비공개 등급. 모든 서비스(Business 포함, 앞으로 추가될 서비스도 자동)를 이용. 롤백: 1033-membership-super-rollback.sql (Super 회원은 Master로 변경)
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1033-membership-super.sql

## 주의: 1010 / BUNDLE-A 를 다시 실행하면
- 1010 안의 멤버십 함수(has_service_access·redeem_code·admin_set_membership 등)가 옛 버전으로 덮어써져, Master 저장 시 INVALID_TIER·Workout 이용 불가가 생깁니다.
- 복구: `BUNDLE-C-membership.sql` 한 파일 실행(1020 → 1024 → 1033). 재실행 안전.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/BUNDLE-C-membership.sql

## 1034 커뮤니티 정책 시행 2단계 — 서버 검사·신고·제재·이의 제기 (선택)
- 욕설·비방 서버 차단과 개인정보 마스킹(우회 방지), 산책 파티 신고, 경고·글쓰기 제한·이용 정지, 14일 이의 제기, 관리 이력. 재실행 안전. 선행: 992·993(Workout 조언 검사는 1018이 있을 때만 적용).
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1034-community-moderation.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1034-community-moderation-rollback.sql

## 1035 이용자별 저장 용량 — 기준표·사용량·초과 시 업로드 차단 (선택)
- 설명: docs/STORAGE-QUOTA.md
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1035-storage-quota.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1035-storage-quota-rollback.sql
- 선행: 1020(멤버십)·최고관리자 함수. 실행 전에는 아무 변화 없음(화면 카드는 숨김).

## 1036 DATASMITH Envelope 경조사 장부 — Envelope 이용에 필요 (선택이지만 Envelope 사용 시 필수)
- 서비스 목록에 'cnc' 추가 · 권한 제약 확장 · 경조사 기록 표(본인만 접근, 5,000건 한도) · 통합 백업(cnc_export/cnc_import).
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1036-cnc-service.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1036-cnc-service-rollback.sql
- 선행: 1020(멤버십). 실행 전에는 Envelope 가 "이용 권한 없음"으로 보입니다(기존 서비스는 영향 없음).

## 1037 서비스 평가·희망 구독료 설문 (선택)
- 별점·유료 전환 의향·희망 월 구독료·의견 수집, 최고관리자 집계/CSV(ADMIN CONSOLE → 서비스 평가 집계). 이메일 저장 없음(익명 코드). 이 SQL 이 없으면 평가 카드는 표시되지 않습니다.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1037-service-feedback.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1037-service-feedback-rollback.sql
- 선행: 최고관리자 함수(livera_is_super_admin).

## 1038 Envelope 주소록 — 연락처·계좌번호 보관 (선택, 주소록 기능에 필요)
- 본인만 접근(RLS) · 5,000명 한도 · 주민등록번호 형태 서버 차단 · 통합 백업(cnc_export/cnc_import)에 주소록 포함. 이 SQL 이 없으면 「주소록」 탭은 "준비 중" 으로 표시되고 장부는 그대로 동작합니다.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1038-cnc-contacts.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1038-cnc-contacts-rollback.sql
- 선행: 1036.

## 1039 Envelope 「기타」 경조사 직접 입력 이름 (선택)
- 구분이 「기타」일 때 이용자가 적은 이름(상견례·입학식 등)을 전용 칸에 저장, 백업 포함. 이 SQL 이 없어도 직접 입력은 되고 이름이 메모 앞 「[이름]」으로 저장됩니다.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1039-cnc-kind-label.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1039-cnc-kind-label-rollback.sql
- 선행: 1036.

## 1040 통합 백업 「빠짐없이」 보강 (권장 — 백업 누락 방지)
- 계정에 연결된 모든 테이블을 실행 시점에 자동으로 찾아 통합 백업 JSON 의 `complete` 항목에 담음(Workout 동료·파티·보고서, Pet 산책 친구·파티, 계정 연결, 알림 설정 등 기존 백업에 없던 것 포함) + Storage 파일 목록. 이 SQL 이 없으면 기존 백업만 만들어지고 「전체 보강 백업」 안내가 남음.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1040-complete-backup.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1040-complete-backup-rollback.sql
- 선행: 없음 (함수 1개 추가, 데이터 변경 없음).

## 1041 Envelope 관계에 「학교」 추가 (선택)
- 관계 목록에 「학교」(동창·선후배·선생님) 추가. 이 SQL 을 실행하기 전에는 「학교」를 골라도 「친구」로 저장되고 화면에서 안내합니다(데이터는 안전).
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1041-cnc-relation-school.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1041-cnc-relation-school-rollback.sql
- 선행: 1036 (주소록은 1038).

## 1042 추가 용량 신청 + 관리자 저장 용량 관리 (선택)
- 내 계정의 「추가 용량 신청」 버튼과 ADMIN CONSOLE 「저장 용량 관리」(사용량 집계·신청 승인·직접 부여)에 필요. 이 SQL 전에는 신청 칸이 숨겨지고, 관리자 화면은 「SQL 1042 를 먼저 실행하세요」라고 안내합니다. 결제는 연결돼 있지 않습니다.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1042-storage-requests.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1042-storage-requests-rollback.sql
- 선행: 1035 (1035 도 이번에 수정됨: 용량표의 「기록 데이터」 0 값 보정).

## 1043 등급별 기본 용량 직접 수정 (선택)
- ADMIN CONSOLE 「저장 용량 관리」에서 등급별 기본 용량 숫자를 직접 고치려면 필요. 이 SQL 전에는 저장 시 「SQL 1043 을 먼저 실행하세요」라고 안내합니다. 이용자별 총 용량 설정은 1035 만 있으면 됩니다.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1043-storage-plan-edit.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1043-storage-plan-edit-rollback.sql
- 선행: 1035.

## 1044 Envelope 「초대 / 미초대」 구분 (선택)
- 기록에 초대 여부(기본: 초대)를 저장. 미초대는 목록에 「미초대」 라벨로 표시. 이 SQL 전에는 「미초대」를 골라도 「초대」로 저장되고 화면에 안내가 뜹니다(데이터는 안전).
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1044-cnc-invited.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1044-cnc-invited-rollback.sql (미초대 표시값은 사라짐)
- 선행: 1036 (1038·1039 가 있으면 함께 유지).

## 1045 관리자 감사 로그 + 이메일 가림 + 최고관리자 2단계 인증 (권장)
- 관리자 조회·변경 기록(수정·삭제 불가, 최고관리자만 열람), 회원 검색 이메일 가림(원본 보기는 기록), 최고관리자 TOTP 2단계 인증(등록한 뒤부터 적용).
- 관리자 판별 함수(livera_is_admin / livera_is_super_admin)를 권한표(user_roles) 기준으로 다시 정의합니다.
- 실행 후: 내 계정 ▸ 「최고관리자 2단계 인증」에서 인증 앱을 등록하세요(등록 전에는 지금과 동일하게 동작). 롤백 `1045-admin-audit-mfa-rollback.sql`

## 1046 결제 기능 뼈대 (선택 · 기본값 꺼짐)
- 가격표·주문·결제 사건 기록·결제 완료 시 등급 부여·관리자 결제 스위치. 스위치가 꺼져 있으면 이용자 화면에는 아무것도 보이지 않습니다. 외부 호출 없음(결제 대행사 미정). 자세한 켜는 순서: `docs/PAYMENTS.md`. 롤백 `1046-payments-skeleton-rollback.sql`(주문 기록이 있으면 중단)

## 1047 오류 알림 기록 (권장)
- 이용자 화면의 자바스크립트 오류를 익명으로 기록(30일 후 자동 삭제), ADMIN CONSOLE ▸ 오류·상태에서 확인. 롤백 `1047-client-errors-rollback.sql`


## 1053 (실시간 채팅 문의)

| 파일 | 필요 여부 | 내용 | 롤백 |
|---|---|---|---|
| 1053-live-chat.sql | 실시간 문의(오른쪽 아래 말풍선) 사용 시 필요 | ds_chat_conversations·ds_chat_messages 표(RLS: 본인·최고관리자만 열람), ds_chat_start/send/read/close, 최고관리자용 ds_chat_admin_list·ds_chat_stats, 알림 종류(os/실시간 문의) 추가, Realtime 발행 등록 | 1053-live-chat-rollback.sql (모든 대화 삭제 — 먼저 관리자 화면에서 CSV 받기) |

- **1056-community-nick-policy.sql** — 커뮤니티 닉네임 정책: 욕설·부적절 표현 차단, 공식 표현(DATASMITH·관리·운영 등)은 최고관리자만. 필요: 1034, 1054, 1018. 되돌리기: 1056-community-nick-policy-rollback.sql

- **1064-feedback-reset.sql** — (선택) 서비스 평가 집계 초기화. 백업 후 비움, 「다시 보지 않기」 선택은 유지. 되돌리기: 1064-feedback-reset-rollback.sql


## 1085 체험 종료 설문 → 플랜 추천 → Redeem Code 자동 발급 (기능 사용 시 필수)
- 7일 무료 체험이 끝난 Free 이용자 안내 · 설문 저장 · 체험 중 쓴 서비스로 등급 추천 · 1회용 코드 자동 발급(계정당 1번) · 관리자 집계/설정. 새 표 2개(ds_trial_config · ds_trial_survey)와 함수만 추가, 기존 데이터·함수 변경 없음, 재실행 안전.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1085-trial-end-redeem.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1085-trial-end-redeem-rollback.sql (발급된 코드는 유지)
- 선행: 999 · 1020 · 1060 · 1068 · 1074 · 1077. 실행 전에는 화면에 아무것도 표시되지 않습니다.
- v3.9.1 보강(같은 파일 다시 실행): 자동 발급 Premium 까지 · 코드를 발급 계정에 묶음(bound_user) · 같은 이메일 반복 발급 방지 장부(해시, 2년) · 체험 중 기록 필요 · 코드 숨김 바로 적용(ds_trial_apply) · 만료 코드 1회 연장 · 하루 발급 알림/자동 멈춤. 기존 v3.9.0 위에 다시 실행해도 안전.

## 1086 부정 이용 감시 · 계정 이용 제한 · 이용 시간 부풀리기 방지 (권장, 1085 다음에 실행)
- 같은 IP 에서 여러 계정이 자동 발급·설문을 몰아 하거나 너무 빠르게 요청하면 IP 차단 + 계정 이용 제한 + 미사용 자동 코드 회수 + 최고관리자 알림. 제한 계정은 어떤 코드도 적용 불가. 화면 이용 시간(ds_dwell_add)을 서버 시계 기준으로 바꿔 부풀리기 차단, 크레딧 지급일 판정(ds_credit_day_ok)에 제한·실제 사용 조건 추가. 원래 함수는 보관해 되돌리기 가능.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1086-abuse-guard.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1086-abuse-guard-rollback.sql (1085 를 되돌릴 땐 이것 먼저)
- 선행: 1085 · 1068 · (있으면) 1084.

## 1087 공격용 코드 입력 경고 · 3번이면 자동 이용 제한 (권장, 1086 다음에 실행)
- 화면이 스크립트·SQL 공격·시스템 명령·자동화 요청 코드가 든 글의 저장을 막을 때 경고 1회 기록(원문 미저장), 90일 안 3번이면 자동 이용 제한 + 최고관리자 알림. 관리자 화면 「부정 이용 감시」에 최근 경고 목록.
- https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1087-input-strikes.sql
- 되돌리기: https://github.com/kdt92bg7g9-dot/datasmith/blob/main/sql/1087-input-strikes-rollback.sql
- 선행: 1086. 실행 전에도 화면의 저장 막기·사유 안내는 동작(경고 횟수 기록·자동 제한만 안 됨).

- **1113-home-calendar.sql** — 홈 캘린더 「내 일정」「메모」·서비스별 표시 설정 표. 본인 행만(RLS). 되돌리기: 1113-home-calendar-rollback.sql
