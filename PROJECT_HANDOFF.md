# PROJECT_HANDOFF — DATASMITH / 가록

작성일: 2026-11-30
기준 브랜치: `codex/finish-backlog-final-2026-11-30` (검토용, main 미병합)
기준 버전: `3.54.96` (검토 브랜치)
작업 기준 커밋(핸드오프 갱신 직전): `f023da7286a2d2d6527707d6ae001244ef3828a8`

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

### P1 — 휴대폰 캘린더 등록 오류: 기본 캘린더 대체 경로 추가, 실기기 확인 대기
- 2026-11-29 iPhone 앱(iOS 18.7)에서 전용 「가록」 캘린더 생성 실패가 반복 기록됨.
- v3.54.96에서 전용 캘린더 생성과 저장 위치 시도를 먼저 하고, 모두 실패하면 `getDefaultCalendar()`로 시스템 기본 캘린더만 선택(기본값이 없으면 임의의 첫 캘린더를 고르지 않음)하도록 수정.
- 기본 캘린더 모드에서는 앱이 저장한 이벤트 ID만 수정·삭제하며 기존 이벤트나 캘린더 자체는 삭제하지 않음. 화면과 끄기 선택지도 모드에 맞춰 표시.
- `native/ios/App/App/Info.plist`, Android 권한 설명, 현재/예정 개인정보 처리방침, 영문 도움말 및 정책 대응표도 동작에 맞게 초안 갱신.
- 실제 iPhone 앱에서 전용 생성 실패 후 기본 캘린더에 일정 생성·수정·삭제 및 재실행 동기화를 검증해야 함. 앱 바이너리 재빌드·배포 전 개인정보 처리방침 문구 검토도 필요.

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
- 기존 핸드오프 내용을 유지하면서 2026-11-30 작업 상태를 아래 8절에 추가함.
- 이번 세션에서는 수정 대상 JavaScript 11개 파일의 파서 구문 검사를 실행해 통과함. 실제 iPhone 브라우저/Playwright, 전체 QA, Supabase 운영 환경 테스트는 실행하지 않았음. 위 테스트 명령은 후속 실행 목록이며 통과 결과로 간주하지 않음.

## 6. 다음 작업 순서

1. `help/ledger.js`의 `glance` how/tour를 실제 최신 화면과 대조한다.
2. `scripts/qa-crud/run.py`의 care_first 실패 위치와 기대값을 찾아 실제 화면 동작과 비교한다.
3. 영향 범위가 문서·시험 코드에 한정되는 수정안을 만든다. 실제 서비스 코드·DB·운영 환경 변경은 별도 승인 없이 하지 않는다.
4. 가능한 테스트를 실행하고 결과를 기록한다.
5. 버전·CHANGELOG·UPDATES 규칙에 따라 필요한 변경 기록을 남긴다. 버전 증가가 필요하면 최신 VERSION과 커밋을 다시 확인한다.

## 7. 세션 재개 원칙

다음 작업자는 먼저 이 문서와 `CLAUDE.md`, `OPERATING_RULES.md`를 읽고, 기준 브랜치가 여전히 최신인지 확인한다. 현재 문서의 버전·커밋보다 저장소가 앞서 있으면 이 문서를 사실로 간주하지 말고 최신 상태를 다시 조사한다.


## 8. 2026-11-30 미뤄 둔 항목 — 검토 브랜치 v3.54.95

검토 브랜치: codex/finish-backlog-final-2026-11-30

### 반영한 코드 초안

1. **공통 하단 ＋**
   - 로그인 홈은 서비스 선택 메뉴, 계정 화면은 동일한 서비스 선택 메뉴를 열도록 준비.
   - 가계부·펫케어·육아 화면은 기존 입력 동작을 재사용하고, 나머지 서비스 페이지는 공통 FAB 컨트롤러를 통해 입력 탭·빠른 입력 버튼을 찾도록 구성.
   - 아이폰 safe-area, 고정 위치, 스크롤 하단 여백을 고려. 기존 대시보드와 탭 배열은 변경하지 않음.
   - 가계부의 칸 댓글 모드는 공통 ＋ 메뉴에서 열도록 연결. 펫케어·육아는 기존 댓글 기능을 재사용.
2. **기록·통계 탭**
   - 관련 신호 한 줄에서 연결된 근거 기록만 보는 창을 열고, 통계 탭에서는 같은 신호의 분석 카드를 찾아 펼치도록 연결.
3. **병원 기록 후 이어서 남기기**
   - 병원 기록 저장 후 가계부·캘린더·투약·몸무게·계획 중 선택한 항목을 하나씩 확인하고 저장하는 후속 창을 추가. 각 항목은 저장 버튼을 눌러야 추가되며, 실패 재시도와 되돌리기를 제공.
4. **오래 안 쓴 기능**
   - 실제 기능을 연 날짜를 사용 추적 기준으로 사용. 기존 저장값은 새 추적 버전으로 분리해 오늘부터 계산하며, 첫 하루 동안 추천을 막던 대기 조건은 제거.
5. **대시보드**
   - 사용자가 요청한 대로 기존 모양을 유지. 큰 단추 네 개의 재배치나 전체 틀 교체는 하지 않음.

### 변경 파일

- galog-shell.js
- datasmith-fab.js
- datasmith-os.js
- datasmith-surface.js
- datasmith-chain.js
- pet/js/chain.js
- help/pet.js, help/baby.js, help/ledger.js
- ledger/parts/03-common.js
- VERSION, CHANGELOG.md, UPDATES.md
- global-nav.js의 공통 FAB 컨트롤러 캐시 키를 갱신해 변경된 datasmith-fab.js가 로드되도록 함.

### 검증 및 제한

- PR: [#18 — v3.54.95 공통 하단 ＋와 미뤄 둔 기록 흐름 마무리](https://github.com/kdt92bg7g9-dot/galog/pull/18), 검토 중 · main 미병합.
- Cloudflare Pages PR 미리보기 빌드: 성공. 미리보기 주소: https://codex-finish-backlog-final-2.datasmith-staging.pages.dev
- Supabase Preview: 저장소 통합 설정에서 새 미리보기 브랜치 생성이 꺼져 있어 건너뜀.
- Cloudflare Workers 별도 미리보기: 인증 오류로 실패. Pages 미리보기 성공과는 별도 체크.
- JavaScript 파서 구문 검사: 12개 파일 통과(하단 ＋, 후속 저장 창, 도움말, 도움말 검사기 포함).
- 코드 수준 확인: 병원 저장 후 PetChain.go 연결, 가계부 #fab 입력 진입, 펫케어 quick-menu, 영유아 data-q=more 진입을 확인.
- 실제 iPhone Safari/앱에서 하단 ＋ 표시·탭 동작, 댓글 권한별 노출, 분석 카드 이동, 병원 저장 후 세 입력 창 순차 실행은 아직 직접 검증하지 않음.
- GitHub Pages 배포 워크플로는 main push 때만 실행되므로, 이 검토 브랜치에서는 운영 배포가 발생하지 않음.
- Supabase SQL·RLS·RPC·운영 데이터 변경 없음.
- 프로젝트 운영 규칙에 따라 대표가 「이제 최종 반영해줘」라고 명시하기 전에는 main 병합·운영 배포를 하지 않는다.

### 다음 실행 순서

1. PR #18의 코드 차이와 정적 점검 결과 확인(생성 완료).
2. 실제 iPhone에서 홈·계정·가계부·펫케어·육아·이력서·스포츠 페이지를 열어 ＋ 위치와 기록 진입을 확인(미실행).
3. 기록/통계 신호가 있는 테스트 데이터로 관련 기록 창과 분석 카드 펼침을 확인.
4. 병원 기록을 저장하고 가계부·캘린더·몸무게 입력 창이 선택 순서대로 열리는지 확인.
5. node scripts/check-version.js, node scripts/check-updates.js, node scripts/check-help.js, node scripts/check-surface.js, node scripts/check-vocab.js, node scripts/check-ledger.js, node scripts/build-ledger.js --check 및 관련 QA를 실행.
6. 대표의 최종 반영 승인 후에만 main 병합·운영 배포.


## 9. 2026-11-30 휴대폰 캘린더 대체 저장 경로 — v3.54.96

- PR #18 브랜치에 `datasmith-devcal.js` 기본 캘린더 fallback 추가.
- `ledger/index.html`의 캐시 키 갱신.
- 기본 캘린더 사용 상태를 카드에 표시하고, 대체 모드에서 「가록이 추가한 일정 지우고 끄기」는 저장한 이벤트 ID만 삭제.
- 기존 앱 저장값에는 `owned` 값이 없으므로, 기존 버전에서 만든 전용 캘린더는 계속 소유 캘린더로 처리.
- iOS 권한 문구·Android manifest 설명·도움말 영어 번역·정책 대응 문서 갱신.
- qa-crud devcal 시험에 전용 캘린더 생성 실패 → 기본 캘린더 대체, 기존 이벤트 보존, 가록 추가 이벤트만 삭제, 대체 캘린더도 없을 때 실패 안내 시나리오를 추가. PR CI에서 `python -m py_compile scripts/qa-crud/run.py` 통과 및 `python scripts/qa-crud/run.py devcal` 실행 결과 12개 통과 · 0개 실패(커밋 f3e2ac4).
- Cloudflare Pages 미리보기: 최신 커밋 d39da14 배포 성공 — https://b3efc077.datasmith-staging.pages.dev (브랜치 주소 https://codex-finish-backlog-final-2.datasmith-staging.pages.dev).
- Workers 별도 미리보기는 Cloudflare 인증 오류로 실패, Supabase Preview는 GitHub 브랜치가 Supabase Branch에 연결되지 않아 건너뜀.
- iOS 네이티브 새 빌드와 실제 iPhone 테스트는 아직 미실행. Supabase 운영 SQL·스키마·RLS·RPC 변경 없음.
- 현재/예정 개인정보 처리방침 초안은 대체 캘린더 동작을 설명하도록 수정했으며, 시행·배포 전 대표 검토 필요.
