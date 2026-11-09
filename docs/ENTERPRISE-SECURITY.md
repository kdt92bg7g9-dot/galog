# 기업 도입 대비 — 보안·권한·마스킹 자체 점검표 (v2.80.2)

> 기업 검토 질문에 바로 답하는 요약본: `ENTERPRISE-REVIEW-KIT.md`

> 이 문서는 **자체 점검**입니다. ISMS-P·ISO 27001 같은 인증을 받았다는 뜻이 아니며, 심사·취약성 점검 통과를 보장하지 않습니다.
> 상태 표기: ✅ 구현됨 · 🟡 일부/조건부 · ❌ 아직 없음 · ❓ 확인 필요. 근거 없이 ✅ 를 쓰지 않습니다.
> 자동 점검: `node scripts/security-scan.js` (비밀 키 노출·RLS·SECURITY DEFINER search_path·새 창 링크·외부 스크립트 점검)

## 1. 먼저 알아야 할 점 — 보안 헤더가 실제로 적용되는가
- 사이트는 **GitHub Pages**로 배포됩니다(.github/workflows/pages.yml). GitHub Pages 는 사용자 지정 HTTP 응답 헤더를 지원하지 않아, 저장소의 `_headers`(Netlify 형식)는 **적용되지 않습니다.** (HTTPS·HSTS 는 GitHub 가 자체 적용)
- 취약성 점검 도구(ZAP·Nessus 등)가 흔히 지적하는 항목: `Content-Security-Policy`, `X-Frame-Options`(클릭재킹), `Permissions-Policy`, `Referrer-Policy`, `X-Content-Type-Options`. 현재 Pages 에서는 대부분 빠진 상태로 보입니다(❓ 실제 응답은 운영 도메인에서 `curl -I` 로 확인 필요).
- **해결 방법(권장): 앞단에 Cloudflare(무료 플랜) 같은 프록시를 두고 「Response Header Transform Rule」로 헤더를 붙입니다.** 도메인(DNS) 설정을 바꾸는 일이라 대표님 결정이 필요하며, 지금은 적용하지 않았습니다.
- 붙일 헤더(예시 — 적용 전 스테이징에서 로그인·결제·지도·사진 업로드 화면을 모두 확인하세요):
  ```
  X-Frame-Options: SAMEORIGIN
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self), geolocation=(self), microphone=()
  Strict-Transport-Security: max-age=31536000; includeSubDomains
  Content-Security-Policy-Report-Only: default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net; font-src 'self' data: https://fonts.gstatic.com https://cdn.jsdelivr.net; img-src 'self' data: blob: https:; connect-src 'self' https://rnyfvhttbqkuaixotloc.supabase.co wss://rnyfvhttbqkuaixotloc.supabase.co; frame-ancestors 'self'; base-uri 'self'; object-src 'none'
  ```
  CSP 는 **Report-Only 로 먼저** 며칠 돌려 위반을 확인한 뒤 강제로 전환합니다(바로 강제하면 화면이 깨질 수 있습니다). 위 목록은 코드에서 확인한 출처 기준이며, 지도·분석 등 다른 출처가 있으면 추가해야 합니다.
- 현재 HTML 안에서 가능한 보완: 관리자 화면(admin-*.html)에는 meta CSP 가 이미 있습니다. 일반 화면에 meta CSP 를 넣는 것은 인라인 스크립트가 많아 효과가 작고 깨질 위험이 있어 하지 않았습니다.

## 2. 점검표
| 영역 | 기업 심사에서 흔한 요구 | 상태 | 현재 근거 / 부족한 점 |
|---|---|---|---|
| 전송 구간 암호화 | HTTPS 강제·HSTS | ✅ | GitHub Pages 가 HTTPS 강제·HSTS 제공(설정: Enforce HTTPS). 앱↔DB 도 HTTPS(Supabase) |
| 저장 데이터 암호화 | DB·파일 암호화 | 🟡 | Supabase(AWS) 기본 저장 암호화에 의존. 앱 차원의 별도 암호화는 없음 |
| 인증 | 안전한 로그인, 비밀번호 정책 | 🟡 | Supabase Auth(이메일·Google). 비밀번호 정책 세부는 Supabase 설정값 확인 필요 ❓ |
| 다중 인증(MFA) | 관리자·중요 계정 MFA | ❌ | 화면 미구현(Supabase 는 TOTP 지원 → 구현 가능, 최고관리자 우선 권장) |
| SSO(SAML/OIDC) | 기업 계정 연동 | ❌ | 미구현. Supabase Pro 이상의 SAML 지원 검토 필요 |
| 접근 통제(RBAC) | 역할별 권한, 최소 권한 | 🟡 | user_roles(admin·super_admin) + 서비스별 접근권(entitlements)·멤버십 등급. Business 의 팀 역할은 별도 확인 필요 ❓. 기업용 「소유자/관리자/편집자/열람자」 체계는 ❌ |
| 데이터 접근 제어 | 행 단위 보안 | ✅ | 새 테이블은 RLS 필수, 직접 접근 차단 후 함수로만 접근(scripts/security-scan.js 가 1000번대 SQL 에서 검사) |
| 감사 로그 | 관리자 행위·접근 기록 | 🟡 | 커뮤니티 조치(community_audit, 1034), Asset(livfolio.audit_logs)·CV(access_logs)에 일부. 회원 권한 변경·코드 발급 등 **관리자 전반의 감사 로그는 ❌** |
| 데이터 마스킹 | 개인정보 가림 | 🟡 | 커뮤니티 입력(전화·주민번호 형식·이메일·카드·계좌·상세주소)은 저장 전 마스킹(1·2단계). **관리자 화면의 이메일 등 표시 마스킹·내보내기 마스킹 옵션은 ❌** |
| 입력 검증·XSS | 출력 이스케이프 | 🟡 | 공개 글 화면은 esc() 처리. 전 화면 전수 점검은 하지 않음 ❓ |
| 열린 리다이렉트 | next 파라미터 검증 | ✅ | login.html 이 `/` 로 시작하는 내부 경로만 허용 |
| 비밀 키 관리 | 코드에 비밀 없음 | ✅ | 공개 키(publishable)만 사용. service 키는 GitHub Secrets 에서만(휴면 계정 작업). scripts/security-scan.js 가 노출을 검사 |
| 공급망 | 외부 스크립트 고정·SRI | 🟡 | CDN 스크립트(supabase-js@2, emailjs@4)가 **주 버전만 고정, SRI 없음**. 정확한 버전 고정+SRI 는 로그인 검증 후 적용 권장 |
| 백업·복구 | 정기 백업, 복구 절차 | 🟡 | 이용자 통합 백업/복원 기능 있음. 서버 DB 백업은 Supabase 플랜 설정에 의존 ❓ |
| 데이터 삭제 | 탈퇴·삭제 요청 처리 | ✅ | 계정 삭제(본인 확인 보강 1032), 휴면 계정 단계적 삭제 정책 |
| 데이터 이동 | 내려받기 | ✅ | 서비스별·통합 백업 내려받기 |
| 개인정보 처리 | 방침·동의·위탁 고지 | 🟡 | 개인정보 처리방침·약관·커뮤니티 정책 게시. 처리 위탁·국외 이전 항목은 법률 검토 권장 |
| 취약점 제보 | 신고 창구 | ✅ | SECURITY.md · /.well-known/security.txt (admin@datasmith.co.kr) |
| 로그·모니터링 | 침해 탐지·알림 | ❌ | 별도 모니터링 없음(Supabase 로그에 의존) |
| 인시던트 대응 | 대응 절차·통지 | ❌ | 문서화된 절차 없음 → 아래 「다음에 할 일」 |
| 서비스 가용성(SLA) | 가동률 약정 | ❌ | 약정 없음(정적 사이트+Supabase 의존) |
| 환경 분리 | 운영/테스트 분리 | 🟡 | 테스트 사이트 빌드 도구·워크플로 준비(docs/ENVIRONMENTS.md). 별도 Supabase 프로젝트 생성은 대표님 준비 필요 |
| 데이터 위치 | 리전 확인 | ❓ | Supabase 프로젝트 리전 확인 후 문서화 필요 |
| 인증·감사 취득 | ISMS-P/ISO 27001/SOC2 | ❌ | 없음. 기술 항목을 갖추는 데까지만 지원 가능 |

## 3. 다음에 할 일 (우선순위)
1. **보안 헤더**: Cloudflare 프록시 + 위 헤더(CSP 는 Report-Only 로 시작). *대표님 결정 필요(DNS 변경)*
2. **최고관리자 MFA**(Supabase TOTP) — 계정 탈취 시 피해가 가장 큰 곳.
3. **관리자 행위 감사 로그 통합**(권한 변경·코드 발급·회원 조회) — SQL 필요(선택 실행, 롤백 포함).
4. **관리자 화면 이메일 마스킹 토글**과 내보내기 마스킹 옵션 — SQL/화면 작업.
5. **기업용 역할 체계**(소유자/관리자/편집자/열람자)와 조직 단위 데이터 분리 — 설계 필요(Business 와 통합 검토).
6. **CDN 스크립트 버전 고정 + SRI** — 로그인·메일 전송을 확인한 뒤 적용.
7. **인시던트 대응 절차·개인정보 유출 통지 절차 문서화**, Supabase 리전·백업 설정 확인.
