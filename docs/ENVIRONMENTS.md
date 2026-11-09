# 환경 분리 — 실서비스(Production) / 테스트(Staging)

> 목적: 데모·시연·시험 입력 때문에 실제 이용자 데이터가 오염되지 않게 하고, 기업 도입 심사에서 "운영과 테스트가 분리되어 있는가"에 바로 답할 수 있게 한다.

## 1. 구조
| 구분 | 사이트 | 데이터 서버(Supabase) | 용도 |
|---|---|---|---|
| 실서비스 | https://datasmith.co.kr (GitHub Pages) | rnyfvhttbqkuaixotloc (기존 그대로) | 실제 이용자 |
| 테스트 | 예) https://staging.datasmith.co.kr | **새 프로젝트(별도)** | 데모·시연·새 기능 시험 |

- 코드는 **하나**입니다. 테스트 사이트는 빌드할 때 서버 주소·공개 키만 테스트용으로 바꿔서 만들고(`scripts/build-staging.js`), 모든 화면에 노란 「TEST 환경」 띠를 띄우고 검색 노출을 막습니다.
- **안전장치:** 빌드 결과물에 실서비스 주소·키가 한 글자라도 남으면 빌드가 실패합니다 → 테스트 사이트가 실 데이터에 닿는 사고 방지.
- 실서비스 배포(`pages.yml`)·실서비스 데이터는 건드리지 않습니다.

## 2. 처음 한 번 준비 (대표님이 하실 일 — 계정·결제 정보가 걸려 있어 제가 대신할 수 없습니다)
1. **새 Supabase 프로젝트 만들기** — 이름 `datasmith-staging`, 리전은 실서비스와 같게. Free 플랜으로 충분(프로젝트 2개까지 무료이나 1주 미사용 시 일시중지 → 데모 전에 깨우기).
2. **SQL 실행** — 새 프로젝트의 SQL Editor 에서 `sql/README.md` 의 순서대로 실행(맨 처음 `000-master-all-in-one.sql`, 이어서 1010번대·1020번대… 필요한 것). 실서비스에서 이미 쓰는 번호는 같은 순서로 하면 됩니다. *어떤 번호까지 적용했는지 알려 주시면 순서표를 만들어 드립니다.*
3. **로그인 설정** — 테스트 프로젝트 Authentication ▸ URL Configuration 에 테스트 사이트 주소(예: https://staging.datasmith.co.kr)를 Site URL / Redirect URLs 에 등록. Google 로그인은 테스트용 설정을 따로(혹은 이메일 로그인만 사용).
4. **GitHub 변수 등록** — 저장소 Settings ▸ Secrets and variables ▸ Actions ▸ **Variables**: `STAGING_SUPABASE_HOST`(예: abcd….supabase.co), `STAGING_SUPABASE_KEY`(테스트 프로젝트의 publishable 키). *service_role 키는 어디에도 넣지 마세요.*
5. **사이트 연결** — Cloudflare Pages(무료)에서 이 저장소의 **`staging-site` 브랜치**를 빌드 없이(Build command 비움, 출력 폴더 `/`) 연결하고, 도메인 `staging.datasmith.co.kr` 를 붙입니다. (Cloudflare Pages 는 `_headers` 를 적용해 보안 헤더도 함께 시연할 수 있습니다.)
6. GitHub ▸ Actions ▸ **Build staging site** ▸ Run workflow. 완료되면 몇 분 뒤 테스트 사이트가 열립니다. 이후 코드가 바뀌면 같은 버튼으로 다시 만듭니다.

## 3. 운영 규칙
- 데모·시연·교육은 **테스트 사이트에서만**. 실제 개인정보는 입력 금지(화면 띠에도 안내).
- 데모용 계정은 `demo+번호@` 같은 전용 이메일로 만들고, 시연이 끝나면 지웁니다. 테스트 DB 는 필요하면 프로젝트를 새로 만들어 초기화해도 무방(실서비스 영향 없음).
- 메일 발송(Edge Function `send-mail`)·결제는 테스트 프로젝트에 **배포하지 않는 한 동작하지 않음** → 테스트 중 실제 이용자에게 메일이 나가지 않습니다(저장 실패 신고 메일도 마찬가지).
- 실서비스 SQL 은 먼저 테스트 프로젝트에서 실행해 확인한 뒤 적용하는 것을 권장합니다(되돌리기 SQL 도 같이 시험).
- 테스트 사이트에는 화면 표시(띠)가 없습니다. 브라우저 탭 제목 앞에 [TEST] 만 붙어 운영과 구분됩니다(검색 노출 차단은 그대로)(시연용 표시이며 실서비스에는 없습니다).

## 4. 솔직한 상태
- 빌드 스크립트는 로컬에서 시험했습니다(109개 파일 치환·잔존 0·거부 동작). **실제 테스트 Supabase 프로젝트와 연결해서 로그인·저장까지 확인한 것은 아닙니다** — 위 준비가 끝나야 가능합니다.
- Google 로그인·메일·결제 같은 외부 연동은 테스트 쪽에 따로 설정하기 전에는 동작하지 않습니다.

## 5. 테스트 프로젝트 SQL 실행 순서 (새 프로젝트용 · 순서표)
> 새 프로젝트는 비어 있으므로 아래 순서대로 실행합니다. **이 순서는 실서비스에 적용한 기록을 근거로 한 것이며, 빈 프로젝트에서 처음부터 끝까지 돌려 본 적은 없습니다.** 오류가 나면 그 줄 번호와 메시지를 알려 주세요 — 테스트 프로젝트라 실서비스에 영향이 없고, 순서표를 고쳐 드립니다(이것이 테스트 환경을 만드는 목적 중 하나입니다).

| 순서 | 파일 | 비고 |
|---|---|---|
| 1 | `999-membership.sql` | 멤버십·권한 기본 (마스터보다 먼저) |
| 2 | `000-master-part1.sql` → `part2` → `part3` (또는 `000-master-all-in-one.sql` 하나) | 기본 구조(930 알림 포함). 이후 Project Settings ▸ API ▸ Exposed schemas 에 `public, livfolio, resume_archive, moapet` 확인 |
| 3 | `920-service-access-rls.sql` | 서비스 이용 권한 RLS |
| 4 | `BUNDLE-A-business.sql` | Business |
| 5 | `BUNDLE-B-workout.sql` → `1026-workout-meals.sql` | Workout |
| 6 | `BUNDLE-C-membership.sql` | 멤버십(1020→1024→1033) |
| 7 | `970`, `971`(최고관리자 지정: 본인 이메일로 수정 후), `973`, `980`~`985`, `987`~`994`, `996` 번호 순 | 관리자 역할·알림·산책 등 |
| 8 | `997`→`998`, `1025`, `1027`~`1032` | 사이트 조건·계정 연결·휴면·삭제 보안 |
| 9 | `BUNDLE-D-1034-1044.sql` | 커뮤니티·저장 용량·C/C·백업 보강 |
| 10 | `1045-admin-audit-mfa.sql` → `1046-payments-skeleton.sql` → `1047-client-errors.sql` | 관리자 감사·MFA / 결제 뼈대(꺼짐) / 화면 오류 기록 |
| 11 | `BUNDLE-D-1034-1044.sql` **한 번 더** | 1040 백업 규칙이 1045~1047 의 새 테이블을 포함하도록 재실행(안전) |
| 12 | `1049-notification-wording.sql` | 알림 문구를 쉬운 말로 · 서비스 이름 표기 통일(데이터 구조 불변, 여러 번 실행 안전). `1048-rename-schemas.sql` 과 순서 무관 |
| 13 | `1050-cnc-reminders.sql` | C/C 경조사 일정(7일·하루 전)·답례 알림 + 알림 종류 'cnc' 등록. 1036·980 이후 순서 무관(1048·1049 와도), 여러 번 실행 안전. 예약 실행기(notify-channels)가 `cnc_due_notifications()` 를 15분마다 호출 |

> v3.00.9: 이 순서를 빈 데이터베이스(PGlite 모의 Supabase)에서 처음부터 끝까지 실행해 **오류 없이 통과**함을 확인했습니다(실제 Supabase 는 아님). 시험 중 발견해 고친 것: 마스터에 알림 테이블(930)이 빠져 있던 것, 빈 DB 에서 실패하던 옛 public 테이블 정책, 최고관리자 계정이 없을 때 중단되던 줄.

- 실행하지 않는 것: `900`(일회성 이행), `1000`~`1002`(진단용).
- 끝나면 `scripts/*` 점검이 아니라, 테스트 사이트에서 가입→각 서비스 입력→내 계정 ▸ 통합 json 내려받기까지 직접 확인합니다.

## 6. 작업 순서 (v3.01.6~)
1. 모든 변경은 먼저 `develop` 브랜치에 올립니다 → **스테이징이 자동으로 다시 만들어집니다**(몇 분).
2. 대표님이 스테이징(https://datasmith-staging.pages.dev)에서 확인·의견 → 수정 반복.
3. 승인되면 `develop` 을 `main` 에 합쳐 실환경에 배포합니다(운영 SQL 도 이때 안내).
- 긴급 장애·오타 등은 대표님 허락을 받고 `main` 에 바로 올릴 수 있으며, 이후 `develop` 에도 합쳐 둡니다.
- 수동 실행: GitHub ▸ Actions ▸ Build staging site ▸ Run workflow.
