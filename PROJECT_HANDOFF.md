# PROJECT_HANDOFF — DATASMITH / 가록

작성일: 2026-11-30
기준 브랜치: `main`
기준 버전: `3.54.93`
기준 커밋: `d10368b6369c857118ac0fd49dc784566e8005cf`

## 1. 프로젝트 개요

- 저장소: `kdt92bg7g9-dot/galog` (비공개)
- 제품: DATASMITH / 가록
- 구조: 정적 웹 서비스와 여러 독립 서비스 화면, Supabase 통합 프로젝트(`rnyfvhttbqkuaixotloc`) 및 스키마 분리 구조.
- README 기준 서비스 구성에는 Asset, Pet, CV가 있고 저장소에는 가계부, 반려동물, 영유아, Workout, Business, Envelope, Workshop 등 관련 화면과 공통 기능이 포함됨.
- 루트의 `CLAUDE.md`, `OPERATING_RULES.md`, `docs/UX-PRINCIPLES.md`, `docs/DESIGN-RULES.md`가 작업 전 필수 기준임.

## 2. 반드시 지킬 작업 규칙

1. 이용자 데이터, Supabase 구조, RLS, RPC, 운영 SQL은 명시적 승인 없이 변경하지 않는다.
2. 기존 기능을 제거하거나 기존 데이터를 수정·삭제하지 않는다.
3. UI는 기능을 삭제하지 않고 보이는 복잡성을 줄인다. 모바일 우선, 320~1920px 반응형, 가로 넘침 금지.
4. 공통 UI/용어/문구는 공통 원본과 문서 기준을 따른다. 화면 문구 변경 시 `node scripts/check-vocab.js` 등 관련 검사 실행.
5. 변경 전 영향 범위를 적고, 변경 후 관련 화면과 흐름을 함께 확인한다.
6. 법률·약관·개인정보·건강·세금 관련 변경은 검토 필요성을 먼저 알리고 임의로 확정하지 않는다.
7. 운영 데이터나 실제 배포를 건드리는 작업은 별도 승인 및 검증 절차를 따른다.
8. 디자인 단계에서 실제 서비스 코드·배포·운영 데이터 변경은 대표가 최종 반영을 명시할 때까지 보류한다.

## 3. 최근 상태

최신 커밋 메시지:
- v3.54.93: 「전체 기능 보기」의 「오늘」에서 가족 홈으로 바로 이동
- 서버에 없는 `ds_set_lang` RPC를 반복 호출하던 문제를 기기에서 7일간 억제
- 최신 커밋 날짜: 2026-11-29

최신 커밋 변경 파일에는 `datasmith-lang.js`, `help/ledger.js`, `scripts/qa-crud/run.py`, `CHANGELOG.md`, `UPDATES.md`, `VERSION` 등이 포함됨.

## 4. 확인된 미완료 / 후속 점검

### P1 — 휴대폰 캘린더 등록 오류 원인 확인
- `docs/ERROR-RESPONSE-LOG.md`에 2026-11-29 아이폰 앱(iOS 18.7)에서 「휴대폰 캘린더에 넣지 못했습니다」가 재발한 기록이 있음.
- v3.54.90에서 권한 / 캘린더 생성 / 일정 등록 단계를 나눠 오류 원인을 더 잘 구분하도록 했으나, 실제 원인은 아직 확정되지 않음.
- 다음 실제 오류 기록에서 어느 단계가 실패했는지 확인해야 함.
- 실제 아이폰 앱에서 재현·확인하기 전 원인을 추정해 고치지 않는다.

### P2 — 도움말의 「오늘」 안내와 새 화면 흐름 정합성
- 최신 커밋 기록은 「오늘」 기능 안내의 how/tour가 새 화면 기준으로 완전히 갱신되지 않았다고 명시함.
- `help/ledger.js`의 `glance` 항목을 확인하고 실제 화면의 진입·위치·복귀 흐름과 맞춘 뒤 `node scripts/check-help.js` 및 관련 tour QA를 실행한다.
- 안내 문구는 실제 기능과 일치해야 하며, 사용자가 누르는 위치와 돌아오는 경로까지 확인한다.

### P2 — QA의 오래된 기대값 정리
- 최신 `docs/ERROR-RESPONSE-LOG.md`에 `qa-crud care_first`의 「살림 · 이번 달 지출 카드」 1개 검사가 예전 화면 구조를 기대해 실패한다고 기록되어 있음.
- 실제 화면 오류인지 시험 코드의 오래된 선택자/기대값인지 분리해 확인한 후, 실제 동작이 정상일 때만 QA를 현재 흐름에 맞춘다.
- 최신 기록에는 전체 qa-crud 묶음에서 이 1개 실패와 함께 동시 실행 시 흔들린 4개 항목이 별도 실행에서는 통과했다고 적혀 있음.

### P3 — 최신 회귀 점검
- `python3 scripts/qa-crud/run.py flow_home`
- `python3 scripts/qa-crud/run.py tour1`
- `node scripts/check-help.js`
- `node scripts/check-vocab.js`
- `node scripts/check-version.js`
- `python3 scripts/qa-speed/run.py --compare`
- `python3 scripts/qa-oneline/run.py` (ledger / pet 분리 실행 권장)
- 전체 QA는 실행 환경과 시간이 허용될 때 실행하고, 실패·미실행을 구분해 기록한다.

## 5. 이번 점검에서 실제 확인한 사항

- GitHub 저장소 접근 성공.
- 기본 브랜치 `main`, 저장소 공개 범위 `private`.
- 연결 권한: `pull=true`, `push=true`, `admin=true`.
- 트리의 파일 수: 2,240개.
- `README.md`, `CLAUDE.md`, `OPERATING_RULES.md`, `VERSION`, `DESIGN-SYSTEM-v3.md`, `docs/UX-PRINCIPLES.md`, `docs/DESIGN-RULES.md`, `docs/ROLE-CTO-CPO.md`, `docs/VOICE-GUIDE.md`, `docs/ERROR-RESPONSE-LOG.md`, `help/ledger.js`, `scripts/qa-crud/run.py`를 읽어 확인함.
- 기존 `PROJECT_HANDOFF.md`는 없었음.
- 이 점검 세션에서는 실제 브라우저/Playwright 테스트와 Supabase 운영 환경 테스트를 실행하지 않았음. 위 테스트 명령은 후속 실행 목록이지, 이번 세션의 통과 결과가 아님.

## 6. 다음 작업 순서

1. `help/ledger.js`의 `glance` how/tour를 실제 최신 화면과 대조한다.
2. `scripts/qa-crud/run.py`의 care_first 실패 위치와 기대값을 찾아 실제 화면 동작과 비교한다.
3. 영향 범위가 문서·시험 코드에 한정되는 수정안을 만든다. 실제 서비스 코드·DB·운영 환경 변경은 별도 승인 없이 하지 않는다.
4. 가능한 테스트를 실행하고 결과를 기록한다.
5. 버전·CHANGELOG·UPDATES 규칙에 따라 필요한 변경 기록을 남긴다. 버전 증가가 필요하면 최신 VERSION과 커밋을 다시 확인한다.

## 7. 세션 재개 원칙

다음 작업자는 먼저 이 문서와 `CLAUDE.md`, `OPERATING_RULES.md`를 읽고, 기준 브랜치가 여전히 최신인지 확인한다. 현재 문서의 버전·커밋보다 저장소가 앞서 있으면 이 문서를 사실로 간주하지 말고 최신 상태를 다시 조사한다.

## 8. 2026-11-30 디자인 재개 메모
- 대표가 제공한 iPhone 화면 2장을 기준으로 대시보드의 가족명/섹션명 중복, 약한 분류 위계, 기록 탭 공간 선택 박스 문제를 확인했다.
- 상세 디자인 명세와 기존 미완료 목록은 `docs/DESIGN-REVIEW-2026-11-30.md`에 기록했다.
- 기본 방향: 가족명은 머리줄에서 한 번만, 섹션명은 기능명 중심, 분류는 아이콘/서비스 색/간격/구분선으로 식별. 기록 탭은 개인 공간 '나'를 기본으로 열고 공간 선택 카드는 제거하되 가족 공간 진입/복귀는 보존.
- 공통 하단 ＋는 새 별도 바를 덧붙이지 않고 기존 하단바의 단일 ＋ 진입점을 모든 서비스에서 재사용하는 방향.
- 기존 미완료: 기록/통계 상단 신호의 관련 기록 필터 및 통계 자동 펼침, 병원 기록 후속 저장 흐름, 기능 열람일 기반 권함과 실제 기록일 기반 권함 분리.
- `galog-shell.js`는 `main`과 다른 작업 브랜치 내용이 남아 있다. 현재 비활성인 새 틀을 임의로 켜지 않는다.
- JavaScript 구문 검사만 확인했으며 브라우저/실기기/회귀 QA는 실행하지 않았다. 이 상태를 완료로 표시하지 않는다.
- 디자인 단계의 코드/배포/운영 변경 금지 규칙을 따른다. 대표가 서비스별 최종 반영을 명시하기 전까지 `main`에 병합하지 않는다.
