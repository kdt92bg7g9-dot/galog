# 새 서비스 추가 체크리스트 (예: Business 를 4번째로 추가한 방식)

서비스를 하나 더 붙일 때 손대는 곳을 한 장으로 정리했습니다. 위에서부터 순서대로 하면 됩니다.

## 1. 서비스 레지스트리 (한 곳)
`global-nav.js` 상단 `window.DS_SERVICES` 에 항목 1개를 추가합니다.
- `key`(화면용 별칭) · `svc`(DB 내부 키) · `prefix`(주소 접두) · `url` · `light`/`dark`(서비스 색)
- `overview`·`purpose`: 서비스 소개 박스(`service-intro.js`)에 그대로 표시됩니다.
- `logo`: `/brand/<logo>-on-dark.svg|png`, `-on-light` 로고 파일 접두.
- `tierOnly`: 전용 등급이 있는 서비스(예: `'business'`)일 때만.
→ 상단 바 로고, 서비스 전환 목록, 드로어, 소개 박스가 이 목록을 따라갑니다.

## 2. 로고·아이콘
- `/brand/` 에 가로 로고(어두운/밝은 배경용), 서비스 폴더에 favicon·apple-touch-icon·icon-192/512·maskable.
- PNG 로고면 `global-nav.js` 의 `DS_LOGO` 안 `PNG` 표에 가로세로 비를 등록합니다(SVG 키트는 `R` 표).

## 3. DB (SQL — 선택 실행, 롤백 필수)
`sql/1010-business-service.sql` 이 기준 예시입니다. 서비스 키가 박혀 있는 곳:
- 제약: `livera_entitlements.service_key`(, 전용 등급이면 `livera_memberships.tier`·`livera_redeem_codes.tier`)
- 함수: `has_service_access`, `my_service_access`, `redeem_code`, `redeem_code_check`, `admin_create_code`, `admin_set_membership`, `site_control_set`
- 일반 서비스(Plus/Premium 선택 대상)로 넣을 때는 `redeem_code`·`admin_set_membership`·`start_free_trial` 의 서비스 목록에도 추가합니다.

## 3-1. 멤버십 등급별 개수 (새 서비스를 넣을 때마다 자동 점검 · 사용자가 따로 요청하지 않아도 반드시)
- `livera_services` 에 행을 넣으면 `tier_slots()` 가 자동으로 Plus=÷3·Premium=÷2·Elite=수−1·Master=전체 로 다시 계산합니다(Business 는 제외).
- 새 서비스 추가 때마다: ① 계산 결과(예: 5개 → Plus 2·Premium 3·Elite 4·Master 5)를 보고서에 적고 ② 기존 회원 권한은 변하지 않음을 확인하고 ③ 프런트 하드코딩(membership-ui.js 기본값, 약관·소개 문구의 개수)이 없는지 점검합니다.


## 3-2. 통합 백업 누락 점검 (대표님 지시 · 새 서비스/새 테이블을 만들 때마다 반드시)

> 「내 계정 > 통합 JSON 백업에 하나도 빠짐없이 들어가야 한다. 하위 항목 데이터 하나라도 누락되면 안 된다.」

- 새 테이블에는 **사용자 id 컬럼**(`user_id`·`owner_id`·`author_id` 등)을 넣는다 → `ds_export_complete()`(SQL 1040)가 자동으로 담는다.
- 사용자 컬럼이 없는 테이블(관계로만 연결)은 1040 의 `SPECIAL`, 사용자 개인 기록이 아닌 운영 설정은 `ex_names`(제외 사유) 에 등록한다.
- `node scripts/check-backup-coverage.js` 가 모든 테이블이 위 셋 중 하나에 들어가는지 검사한다(커밋 전 실행, 실패하면 수정).
- Storage 파일은 JSON 에 담지 못하므로 「파일 목록」으로 담긴다. 새 버킷이 생기면 보고에 적는다.
- 서비스 전용 `*_export` RPC 는 복원(import)용으로 따로 유지하고, 백업 화면(account.html)에서 함께 호출한다.


## 3-3. 서비스 목록을 나열하는 모든 곳에 반영 (대표님 지시 · 새 서비스를 만들 때마다 사용자가 요청하지 않아도 반드시)

> 「로그인창뿐 아니라 welcome 홈페이지부터 빠짐없이 새 서비스 내용을 추가하고, 앞으로 서비스가 생길 때마다 알아서 업데이트.」

- `global-nav.js` 의 `DS_SERVICES` 에 서비스를 넣은 뒤, `node scripts/check-service-coverage.js` 를 실행한다. 로그인창(login.html)·소개(welcome.html)·컨설팅·BI/CI·정책·내 계정·튜토리얼·멤버십·피드백·저장 실패 안내·메뉴 아이콘·관리자 회원 화면 등 「서비스를 나열하는 파일」 17곳(스크립트 FILES 목록)에 새 서비스가 없으면 실패한다.
- 새로 「서비스를 나열하는 화면」을 만들면 스크립트 FILES 목록에 그 파일을 추가한다.
- 홈 소개 영상(intro-media/intro.mp4)은 이미 만들어진 mp4 라서 장면을 바꾸려면 다시 렌더링해야 한다 — 새 서비스를 넣을 때 영상 재제작 필요 여부를 보고에 적는다.
- **서비스별 소개 영상(약 1분·무음·가상 예시 데이터)** — 서비스 진입 창의 「서비스 소개 영상 보기」에서 재생된다. 새 서비스를 넣거나 기능(`DS_SERVICES` 의 `features`·`overview`·`purpose`)을 바꿀 때마다 반드시 갱신한다(대표님 지시 · 요청하지 않아도).
  1. `intro-media/src/svc-data.js` 에 장면 추가·수정(화면은 실제 서비스 구성을 따르고, 이름·금액·기록은 모두 가상 예시).
  2. `node scripts/build-intro-videos.js <key>` 로 해당 서비스만 다시 렌더링 → `intro-media/svc/<key>.mp4·.jpg·manifest.json` 갱신.
  3. `node scripts/check-intro-videos.js` 가 기능 목록 해시가 영상과 맞는지 점검한다(안 맞으면 실패). 영상에 보일 변화가 없는 문구 수정이면 확인 후 `--accept <key>`.
- **인스타그램용 세로 영상(1080×1920·무음)** — `node scripts/build-reels.js <결과 폴더> [서비스…]`. 장면은 서비스 영상과 같은 `svc-data.js` 를 쓰고, 첫 화면 문장은 `intro-media/src/reel-data.js`. 서비스마다 하이라이트 1편 + 기능별 5편, `brand` 는 전체 소개 1편. 결과물은 저장소에 넣지 않고 대표에게 파일로 전달한다. 올릴 글 형식(질문 한 줄 → 본문 → 참고용 안내 → 안내 5줄 → 해시태그 5개)과 광고 표현 기준(다른 회사 이름·「유일·최고·보장」 금지, 계산·건강·번역은 「참고용」, 화면은 「예시」)을 지킨다.
- 새 서비스는 오른쪽 ＋ 기록 버튼(datasmith-fab.js)에 입력 종류 메뉴도 같이 넣는다.

## 4. 화면
- 홈: `datasmith-os.js` — `APPS`, `APPICO`(아이콘), 필터 목록, `SVC_KO`, `TIER_KO`
- 멤버십: `membership-ui.js`(`LABEL`·`CAT`·`PLANS`), `account.html`(`SVC_LABEL`), `login.html`(가입 단계 `NEEDSVC`)
- 관리자: `admin-members.html`(서비스 체크박스·등급), `admin-codes.html`(등급), `admin-site.html`(`ITEMS`)
- 입구 차단: `service-gate.js` 허용 키 목록 + 서비스 페이지 `<script src="/service-gate.js" data-service="<svc>">`
- 서비스 폴더: `/datasmith-<이름>/` (favicon 링크 2개: 어두운/밝은)

## 5. 문서·정책
- `policies/terms.html` 제2조·제6조·제9조, `policies/privacy.html` 적용 대상·서비스별 입력 데이터 표, 개정 이력
- `CHANGELOG.md`, `UPDATES.md`, `VERSION`, `datasmith-version.js`, `sql/README.md`

## 5-1. BI/CI 소개 페이지 (필수 · 항상 최신 유지)
- 새 서비스는 `brand/services.json` 에 한 항목(key·name·initial·color·raw·made·open)을 추가하고 `brand/<key>-on-dark.svg`·`-on-light.svg` 로고를 넣습니다. `/brand.html` 의 「Smith의 작품들」이 이 파일을 읽어 자동으로 그립니다.
- 배포 전 `node scripts/check-brand-services.js` 로 서비스 목록과 맞는지 확인합니다(빠지면 실패).
- 서비스 색을 바꾸면 `datasmith-brand.css`(서비스 색)와 이 파일의 color 를 함께 고칩니다.

## 6. 데이터 보관 규칙(운영 규칙 9)
서비스가 쌓는 데이터는 통합 JSON 백업에 포함하고 복원 시 되살립니다.

## 로그인 화면 서비스 소개 (필수)
- 새 서비스의 `DS_SERVICES` 항목에 `features`(주요 기능 목록)와 `access`/`accessNote`(필요 멤버십)를 반드시 넣습니다. 로그인 화면의 「서비스 둘러보기」가 이 값을 그대로 보여 줍니다.
- 기존 서비스에 기능이 추가·변경되면 같은 배포에서 `features`를 함께 고칩니다(운영 원칙 10).

## 6. 링크 순서 규칙 (항상 동일)
하단·메뉴의 정책 링크는 모든 화면에서 `BI/CI 소개 → 개인정보 처리방침 → 이용약관 → 커뮤니티 정책 → 버전 관리` 순서입니다.
새 화면에 넣을 땐 묶음에 `data-ds-links` 를 붙이고, 릴리스 전 `node scripts/check-footer-links.js` 로 확인합니다.


## 위치 정보를 쓰는 기능이라면
좌표는 기기 안에서만 처리한다. 서버 저장·타인 공개·외부 API 전송이 필요하면 먼저 멈추고 docs/LOCATION-DATA.md 를 읽는다. `node scripts/check-location.js` 가 이를 자동 점검한다.
