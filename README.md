# DATASMITH — DATASMITH Asset · DATASMITH Pet · DATASMITH CV 통합 패키지

> **DATASMITH** — Craft Your Life with Data.
>
> 사람의 삶에는 저마다의 시대가 있습니다.
> 소유한 것, 경험한 것, 사랑하는 존재, 그리고 그 안에서 만들어진 수많은 순간들.
> DATASMITH는 삶의 다양한 순간과 가치를 기록하고 연결해, 한 사람만의 이야기를 하나의 ‘ERA’로 만들어갑니다.

3개의 Supabase 프로젝트로 따로 운영하던 서비스를 **프로젝트 하나(`rnyfvhttbqkuaixotloc`)** 로 통합한 패키지입니다.
DB는 스키마 3개로 분리해 충돌 없이 한 프로젝트에 함께 살고, 첫 화면(포털)에서 서비스를 고르면 각 서비스의 로그인 화면으로 이동합니다.

---

## 1. 폴더 구조

```
├─ index.html            포털 — 서비스 3개 선택 → 각 서비스 로그인 화면으로 이동
├─ datasmith-asset/             DATASMITH Asset 빌드 산출물 (basePath=/datasmith-asset 로 새로 빌드됨)
├─ datasmith-asset-src/         DATASMITH Asset 소스 (스키마·경로 패치 포함, 재빌드용)
├─ moapet/               DATASMITH Pet (정적 사이트, 통합 프로젝트로 연결 완료)
├─ resume/               DATASMITH CV (정적 사이트, 통합 프로젝트 + 스키마 연결 완료)
├─ netlify/functions/    resume 메일 발송 함수 (send-mail)
├─ _redirects / _headers / netlify.toml   통합 사이트 설정
└─ sql/                  통합 DB 설치 스크립트 (아래 표 참고)
```

## 2. SQL 파일 (Supabase SQL Editor 에서 실행)

| 파일 | 내용 | 스키마 |
|---|---|---|
| `sql/000-master-all-in-one.sql` | **이것 하나만 실행하면 끝** (3개 통합본 + 스키마 노출 설정) | 전체 |
| `sql/datasmith-asset-schema.sql` | DATASMITH Asset 전체 — 산재 SQL(v1.1·v1.5·v1.8·v2.1.x·v2.2.x·SQL_12·SQL_13)을 하나로 통합 — transfer·커뮤니티·알림까지 전부 포함 | `livfolio` |
| `sql/datasmith-cv-schema.sql` | 리쥬메 아카이브 전체 + 공용 계정 태그 `public.svc_users` | `resume_archive` |
| `sql/datasmith-pet-schema.sql` | DATASMITH Pet 전체 (기존 moapet 스키마 그대로) | `moapet` |
| `sql/900-migrate-existing-public-data.sql` | (선택) 통합 프로젝트 `public` 에 예전 DATASMITH Asset 데이터가 있을 때 이동 | — |
| `sql/999-membership.sql` | 멤버십 · 서비스 권한(`has_service_access`) · 관리자 기능 | public |
| `sql/920-service-access-rls.sql` | 서비스별 RLS 이중 보호 — 권한 없으면 데이터 접근도 차단 | 전체 |
| `sql/930-os.sql` | DATASMITH OS — 개인화 설정 · 통합 알림 기반 | public |
| `sql/940-favorites-notifications.sql` | v1.9.0 — 알림 중복 방지 · 서비스→OS 알림 푸시 · 백업에 즐겨찾기/알림 포함 | public |

**실행 순서**: `000-master-all-in-one.sql` 하나만 붙여넣고 Run (여러 번 실행해도 안전).
이미 구축된 프로젝트를 v1.9.0 으로 올릴 때는 `sql/940-favorites-notifications.sql` 만 추가 실행하면 됩니다 (999·920·930 은 재실행 불필요).
개별 관리를 원하면 livfolio → resume-archive → moapet 순서로 각각 실행해도 됩니다.

**⚠ 스키마 노출(필수)**: Project Settings → API → **Exposed schemas** 에 다음 4개가 모두 있는지 확인하세요:
`public, livfolio, resume_archive, moapet`
(master 파일의 `ALTER DATABASE … app.settings.db_schema` 문이 자동으로 넣어주지만, 대시보드에서 확인·저장하는 것이 가장 확실합니다. 이걸 빠뜨리면 각 서비스가 `PGRST106` 오류를 냅니다.)

**서비스 간 안전장치(자동 적용됨)**
- 가입 트리거를 서비스별로 분리: `on_auth_user_created_livfolio` / `_ra` / `_moapet` / `_svc` — 서로의 트리거를 지우거나 덮어쓰지 않습니다.
- 각 가입 트리거는 `app` 메타데이터가 자기 서비스일 때만 동작합니다(DATASMITH Pet 가입에 DATASMITH Asset 프로필이 생기는 일 없음).
- `public.svc_users`(계정별 서비스 소속 태그)는 세 서비스 공용이므로 `public` 에 그대로 둡니다 (resume·moapet·livfolio 태그).
- **가입·탈퇴·계정 설정은 전부 통합**: 계정이 하나이므로 어느 서비스에서 가입해도 같은 계정이고(첫 로그인 시 각 서비스가 자기 프로필을 자동 생성), 어느 서비스에서 탈퇴하든 `purge_account_services()` 가 세 서비스의 데이터를 모두 지우고 auth 계정까지 삭제합니다. 이메일·비밀번호 변경은 `auth.users` 레벨이라 한 곳에서 바꾸면 모든 서비스에 즉시 공통 적용됩니다.

## 3. 배포 (Netlify 사이트 1개)

이 폴더 전체를 하나의 Netlify 사이트로 올리면 끝입니다.

- **드래그&드롭**: 이 폴더 내용물을 통째로 Netlify Deploy 화면에 끌어다 놓기 (메일 함수 포함하려면 `netlify/functions` 가 함께 있어야 하므로 Git 연동 또는 CLI 배포 권장)
- **패키지(sso-step5.zip)에는 `datasmith-asset/` 빌드 산출물과 `scripts/` 가 함께 들어 있습니다** — 드래그&드롭 배포에서도 `/datasmith-asset/` 가 바로 열리고, Git 연동 배포에서도 `scripts/build-livfolio.sh` 를 찾아 빌드합니다. (이전 패키지에서 `datasmith-asset/` 가 빠져 `/datasmith-asset/` 404 가 나올 수 있었습니다)
- **Git 연동**: 저장소 루트에 올리면 `netlify.toml` 이 함수 디렉터리를 인식합니다.
- 환경 변수 입력 불필요 — 각 앱에 통합 프로젝트 URL/키가 기본값으로 들어 있습니다.

### 서비스별 로그인 URL (포털에서 자동 이동)

| 서비스 | 로그인 화면 | 방식 |
|---|---|---|
| DATASMITH Asset | `/datasmith-asset/login/` | 이메일 + 비밀번호 (1회용 링크 인증) |
| DATASMITH Pet | `/moapet/` | 이메일 인증 + 계정 코드 |
| 리쥬메 아카이브 | `/resume/#/admin` | 관리자 로그인 (열람자는 코드로 입장) |

## 4. Supabase Auth 설정 (대시보드에서 1회)

Authentication → URL Configuration:
- **Site URL**: 포털 도메인 (예: `https://내사이트.netlify.app`)
- **Redirect URLs** 에 추가:
  - `https://내사이트.netlify.app/datasmith-asset/login/`
  - `https://내사이트.netlify.app/datasmith-asset/reset/`
  - `https://내사이트.netlify.app/datasmith-asset/auth/confirm/`
  - `https://내사이트.netlify.app/resume/`
  - `https://내사이트.netlify.app/moapet/`

## 5. 기존 데이터 이전

- **DATASMITH Pet / 리쥬메 아카이브**: 기존 프로젝트(`vrbgjle…`, `abroxxir…`)의 테이블 데이터를 Table Editor CSV 내보내기 → 통합 프로젝트 해당 스키마 테이블로 가져오기 하면 됩니다.
- **DATASMITH Asset**: 통합 프로젝트 `public` 에 예전 테이블이 이미 있다면 `900-migrate-existing-public-data.sql` 실행 (자동 복사, 안전 가드 포함).
- **계정(auth.users)**: Supabase 는 프로젝트 간 계정 자동 이전을 지원하지 않습니다. 기존 이메일로 재가입하거나, 대량 이관이 필요하면 Supabase 문서의 "Migrate within Self-Hosting / auth users export" 절차를 따르세요.
- 기존 3개 프로젝트는 데이터 확인이 끝날 때까지 **Pause/보존** 후, 이상 없으면 삭제하면 됩니다 — 여기서 유지비가 절약됩니다.

## 6. DATASMITH Asset 재빌드 방법 (소스 수정 시)

```bash
cd livfolio-src
npm install
NEXT_PUBLIC_BASE_PATH=/datasmith-asset npm run build   # out/ 생성
rm -rf ../datasmith-asset && cp -r out ../datasmith-asset     # 통합 사이트로 반영
```

루트 도메인에 단독 배포할 때는 `NEXT_PUBLIC_BASE_PATH` 없이 빌드하면 됩니다.

## 7. 메일 발송 (리쥬메 아카이브)

통합 사이트에서 SMTP 를 새로 설정하는 절차:

1. Netlify 대시보드 → 통합 사이트 → Site configuration → Environment variables → Add variable
   - `SMTP_USER` = `resume.archive.notifications@gmail.com` (발신 전용 계정, 수신자 아님)
   - `SMTP_PASS` = Gmail 앱 비밀번호 (기존 사이트에서 쓰던 16자 값을 그대로 재사용 가능.
     메모해 둔 값이 없으면 myaccount.google.com → 보안 → 2단계 인증 → 앱 비밀번호 에서 새로 발급)
   - 선택: `SMTP_HOST`=smtp.gmail.com, `SMTP_PORT`=465, `MAIL_FROM_NAME`, `ADMIN_NOTIFY_TO`
2. 저장 후 Deploys → Trigger deploy (환경변수는 재배포해야 함수에 반영됩니다)
3. 확인: 브라우저에서 `https://사이트주소/.netlify/functions/send-mail` 접속 →
   `"configured": true` 가 나오면 연결 완료 (발신 주소는 Gmail 정책상 SMTP_USER 로 고정)

---

### 변경 요약 (코드)

| 파일 | 변경 |
|---|---|
| `moapet/js/config.js` | 통합 프로젝트 URL/키로 교체 (스키마 `moapet` 헤더는 기존 유지) |
| `resume/index.html` | URL/키 교체 + `db: { schema: "resume_archive" }` + `/resume/` 하위 경로 대응(열람 링크·슬러그 라우팅) |
| `datasmith-asset-src/lib/supabase/client.ts` | `db: { schema: 'livfolio' }` 추가 |
| `datasmith-asset-src/next.config.*` | `basePath: NEXT_PUBLIC_BASE_PATH` 지원 |
| `datasmith-asset-src/lib/receiptOcr.ts` | 테서랙트 경로에 basePath 적용 |
| `datasmith-asset-src/lib/authNavigation.ts`·`lib/supabase/auth.ts` | 로그인 이동·이메일 리다이렉트 URL에 basePath 적용, 가입 메타데이터에 `app: 'livfolio'` 추가 |
| `sql/*` | 스키마 분리 통합본 신규 작성 (위 표) |

## 8. GitHub 업로드 (경량 버전)

`livera-github.zip` 은 빌드 산출물(`datasmith-asset/`)이 들어 있지 않은 **GitHub 업로드용 경량 패키지**입니다.
압축을 풀어 폴더 내용물을 GitHub 에 올리면(브라우저 드래그&드롭 가능), Netlify 가 푸시 때
`scripts/build-livfolio.sh` 로 livfolio 를 빌드해 `/datasmith-asset/` 에 자동으로 끼웁니다.

- `netlify.toml` 의 `build.command` 가 이미 설정되어 있어 Netlify 화면에서 추가 설정이 없습니다
- `.gitignore` 가 `node_modules`·livfolio 빌드물을 제외해 리포지터리를 가볍게 유지합니다
- 참고: GitHub 브라우저 업로드는 **파일당 25MB** 제한, `git push` 는 파일당 100MB 까지 가능합니다
