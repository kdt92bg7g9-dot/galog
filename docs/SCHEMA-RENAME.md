# 내부 저장 이름 변경 (livfolio·moapet·resume_archive → datasmith_asset·datasmith_pet·datasmith_cv)

## 바뀌는 것 / 안 바뀌는 것
- 바뀜: DB 안의 보관함(스키마) 이름 3개, 함수 본문 속 그 이름, 화면이 데이터를 읽을 때 쓰는 이름(db.schema · Accept/Content-Profile).
- **안 바뀜**: 표·행(데이터), 권한·정책·트리거, 서비스 구분값(`'livfolio'`,`'moapet'` 문자열), **백업 JSON 의 키**, 가입 메타데이터 `app` 값, 브라우저 저장소 키(`moapet.v1` 등). → 예전 백업 파일 복원·기존 계정·알림 기록 모두 그대로 동작.
- 데이터 이동·복사 없음(이름표만 교체). 한 번에 전부 성공하거나 전부 취소(트랜잭션).

## 파일
| 파일 | 역할 |
|---|---|
| `sql/1048-rename-schemas.sql` | 이름 변경 + 함수 본문 자동 치환 + API 공개 스키마 갱신 + 남은 옛 이름 검산(남으면 전체 취소). 두 번 실행해도 안전 |
| `sql/1048-rename-schemas-rollback.sql` | 완전 되돌리기(같은 방식) |
| `scripts/apply-schema-names.js` | 빌드된 사이트에서 화면 쪽 이름만 새 이름으로 치환(원본 소스는 그대로) |
| `scripts/schema-names.staging` / `.production` | `new` 면 새 이름 적용, `old` 면 그대로. 환경별 스위치 |

## 순서 (환경마다 SQL 과 화면 배포를 **같은 시간대에**)
1. (운영만) 먼저 내 계정 ▸ 통합 json 백업 내려받기, Supabase 에서 가능한 백업 확인.
2. SQL Editor 에서 `1048-rename-schemas.sql` 실행 → "완료: 스키마 3개 이름 변경, 함수 N개 갱신" 메시지 확인.
3. 해당 환경의 스위치 파일이 `new` 인 상태로 배포(스테이징은 develop push 시 자동, 운영은 main 배포).
4. 각 서비스 로그인·입력·불러오기·백업 내려받기 확인. 문제 시 `1048-...-rollback.sql` 실행 + 스위치를 `old` 로 되돌려 재배포.
- 스위치가 `new` 인데 DB 가 아직 옛 이름이면(또는 반대) 화면이 데이터를 못 읽습니다. 그래서 SQL 직후에 배포합니다.

## 현재 상태
- 스테이징: `new` (SQL 1048 실행 필요). 운영: `old` (변경 없음).
- 스테이징에서 확인이 끝나면 운영 전환: 운영 SQL 실행 → `scripts/schema-names.production` 을 `new` 로 → main 배포. 안정화 후 소스 파일의 이름도 새 이름으로 영구 변경하고 스위치 제거.

## 시험 기록 (PGlite 모의 DB, 실제 Supabase 아님)
- 전체 설치 순서 실행 후 1048 적용 → 백업(export_all_my_data·ds_export_complete) 결과가 동일(표 이름 표기만 새 이름), 재실행 무해, 롤백 후 원래 결과와 완전히 동일.


## 주의: 이름 변경(1048) 뒤에는 「이름 변경판」 SQL 만 (검증 SQL 이 실제로 발견한 사례)
- 1048 뒤에 옛 이름이 들어 있는 원본 SQL(예: 1040 통합 백업)을 다시 실행하면 함수가 옛 이름을 다시 찾아, **통합 백업에서 Asset·Pet·CV 표가 통째로 빠집니다**(123개 → 71개 표).
- 그래서 1048 이후 DB 에는 `RUN-STAGING-…` 처럼 새 이름으로 바꾼 파일을 씁니다. 안 맞으면 `VERIFY-staging-full.sql` 의 A·G 단계가 FAIL 로 알려 줍니다.
- 이름 변경판 만드는 법: 「옛스키마.개체」 표기와 스키마 목록 필터 `('public','livfolio','moapet','resume_archive')` 를 새 이름으로 치환(1048 의 치환 규칙과 같음).
