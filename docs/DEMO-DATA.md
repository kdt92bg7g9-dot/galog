# 체험용 가짜 데이터 (테스트·스테이징 전용)

⚠ **실서비스(운영) 프로젝트에서는 실행하지 않습니다.** 맨 위의 `v_confirm` 을 true 로 바꾸기 전에는 실행되지 않도록 막아 두었습니다.

| 파일 | 용도 |
|---|---|
| `sql/demo/DEMO-ALL.sql` | 6개 서비스 가짜 데이터 한 번에 넣기 (스키마 이름 변경 **전**) |
| `sql/demo/DEMO-ALL-RENAMED.sql` | 같은 내용, 스키마 이름 변경(1048) **후** 환경용 |
| `sql/demo/DEMO-CLEANUP.sql` / `-RENAMED.sql` | 가짜 데이터만 골라 지우기 |
| `sql/demo/<서비스>.sql`, `-cleanup.sql` | 서비스별 원본 (통합 파일은 `python3 scripts/build-demo-sql.py` 로 다시 만듭니다) |

사용: 파일 맨 위 `v_email`(스테이징에 가입한 내 이메일)과 `v_confirm`(true)을 고쳐 SQL Editor 에서 실행 → 앱을 새로고침.
특징: 내 계정에 **추가만** 합니다(기존 데이터 삭제·덮어쓰기 없음). 여러 번 실행해도 중복되지 않습니다. 가짜 데이터에는 표식이 있어 정리 파일로 깔끔히 지울 수 있습니다. 위치(GPS) 데이터는 넣지 않습니다.

## 앱 안에서 쓰는 「샘플로 둘러보기」 (SQL 1052)
SQL Editor 없이, 로그인한 본인 계정에서 버튼으로 샘플을 넣고 지웁니다. 운영 환경에서도 쓸 수 있도록 **내 계정(auth.uid())에만**, **표식이 붙은 샘플 행만** 다룹니다.

- 위치: 내 계정(account.html) ▸ 「샘플로 둘러보기」 카드 → 「샘플 넣기」「샘플 지우기」 (누르면 확인 문구, 끝나면 서비스별 건수 표시).
- SQL: `sql/1052-sample-data-rpc.sql` (롤백 `1052-sample-data-rpc-rollback.sql`) — 함수 `ds_sample_seed()`, `ds_sample_clear()` (SECURITY DEFINER, authenticated 만 실행, anon 금지). 반환은 서비스별 건수 JSON.
- 내용: 위 표의 6개 서비스 데이터와 같습니다(약 2,500건: Business 가 대부분). 이 파일은 `python3 scripts/build-demo-sql.py` 가 `sql/demo/*.sql` 원본을 그대로 끼워 만든 것이므로 직접 고치지 말고 원본을 고친 뒤 스크립트를 다시 실행합니다.
- 스키마 이름: 1048 전·후 모두 동작(`datasmith_asset`·`datasmith_pet`·`datasmith_cv` 가 있으면 새 이름, 없으면 `livfolio`·`moapet`·`resume_archive`). 표가 없는 서비스는 건너뜁니다.
- 지울 때 기준(표식): Envelope memo `[데모]` · Workout id `de3000NN…` · CV id `de30de30-…` · Business 사업장 이름 「[데모] 달빛골목 커피」 · Pet id `demo-…`(+계정별 고정 uuid) · Asset id `demo_<계정 앞 12자리>_`(account_sync_state.entries 포함). 내 실제 기록은 수정·삭제하지 않습니다.
- 두 번 넣어도 중복되지 않고, 지운 뒤 다시 넣을 수 있습니다.
- 주의
  - **통합 백업에는 샘플도 포함됩니다.** 지우고 백업하면 깨끗합니다.
  - **Pet 은 앱을 새로고침해야 보입니다.** Pet 앱이 열려 있으면 예전 상태를 다시 저장해 샘플을 덮을 수 있어요(넣을 때·지울 때 모두). 기존 반려동물·기록은 보존하고 `demo-` 항목만 추가/제거합니다.
  - Business 는 이용 권한(코드 활성화 등)이 있어야 화면에서 보입니다(권한은 바꾸지 않음).
  - 샘플에 직접 덧붙인 기록(예: 샘플 운동에 추가한 세트)은 샘플과 함께 지워질 수 있습니다.
  - 지운 뒤에도 비어 있던 프로필·개인 공간 같은 "빈 껍데기" 행은 남을 수 있습니다(실제 기록이 아님).
