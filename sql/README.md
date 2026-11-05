# 통합 SQL 실행 가이드

Supabase 대시보드 → rnyfvhttbqkuaixotloc 프로젝트 → SQL Editor 에서:

1. **간단한 방법**: `000-master-all-in-one.sql` 하나를 열어 전체 붙여넣기 → Run (여러 번 실행 안전)
2. **개별 관리 방법**: 아래 순서로 각각 실행
   - `livfolio-schema.sql` — 리브폴리오 (스키마 `livfolio`)
   - `resume-archive-schema.sql` — 리쥬메 아카이브 (스키마 `resume_archive`, 공용 태그 `public.svc_users` 포함)
   - `moapet-schema.sql` — 모아펫 (스키마 `moapet`)
3. **스키마 노출 확인(필수)**: Project Settings → API → Exposed schemas 에
   `public, livfolio, resume_archive, moapet` 이 모두 있는지 확인 (없으면 추가 후 Save).
   master 파일의 ALTER DATABASE 문이 자동으로 넣어주지만, 대시보드에서 확인하는 게 확실합니다.
4. **(선택)** 통합 프로젝트 public 스키마에 예전 livfolio 데이터가 있으면 `900-migrate-existing-public-data.sql` 실행.

각 서비스 코드는 자기 스키마로만 요청합니다(supabase-js `db.schema` 옵션 / REST `Accept-Profile` 헤더).
