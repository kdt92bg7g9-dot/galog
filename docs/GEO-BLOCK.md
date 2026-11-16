# 제재 대상 나라·지역 접속 막기 (2026-11-16)

이용약관 제22조의2 · 영어 약관 2 에 적은 「국제 제재 대상 지역에서는 이용할 수 없음」을 실제로 지키는 장치입니다.

## 막는 곳 — 두 겹

| 겹 | 무엇을 | 어디서 | 상태 |
|---|---|---|---|
| ① 사이트 입구 | 제재 지역 IP 로 들어오면 사이트 전체(한국어판·영어판 모두)를 막고 차단 안내 화면을 보여 줌 | Cloudflare(무료) 규칙 | **대표님 설정 필요(아래)** |
| ② 가입 화면 | 영어판 가입 때 고른 거주 국가가 제재 대상이면 가입을 막음 | `datasmith-lang.js` SANCTION | 켜짐 |

- 목록은 `config/geo-block.json` **한 곳**에만 있습니다. 고치면 ① Cloudflare 규칙은 GitHub Actions 「Geo block」이 자동으로 맞추고, ② 가입 화면·약관과 다르면 `node scripts/check-geo-block.js` 가 배포 전에 알려 줍니다.
- 지금 목록: 쿠바(CU)·이란(IR)·북한(KP), 우크라이나의 크림·세바스토폴·도네츠크·루한스크. 시리아는 미국이 전면 제재를 풀어(2025~2026) 뺐습니다.
- 목록을 바꿀 때: `config/geo-block.json` + 가입 화면 SANCTION + 약관 두 곳(한국어 제22조의2·영어 2)을 함께 고칩니다(점검 스크립트가 다르면 멈춤). 약관이 바뀌므로 「판」 규칙(OPERATING_RULES 20)을 따릅니다.

## 한계 (솔직하게)
- VPN 을 쓰면 피해 갈 수 있습니다. 그래서 약관에 「우회 금지·계정 정지」를 두었습니다. 법적으로는 「금지 조항 + 합리적인 차단 장치」를 갖춘 것이 중요합니다.
- IP 로 본 위치는 틀릴 수 있습니다(잘못 막히면 admin@datasmith.co.kr 로 문의 — 차단 화면에도 안내).
- 데이터 서버(Supabase, `*.supabase.co`)는 Cloudflare 뒤에 있지 않아 이 규칙이 적용되지 않습니다. 화면 없이 서버에 직접 요청하는 경우까지 막으려면 별도 작업이 필요합니다(지금 규모에서는 ①②로 충분하다고 판단).
- 지역(크림 등) 막기는 Cloudflare 플랜에 따라 거절될 수 있습니다. 거절되면 스크립트가 나라만 막는 규칙으로 자동으로 바꾸고 경고를 남깁니다.

## 대표님이 할 일 — Cloudflare 연결 (한 번만, 30분 안팎)

> 도메인 연결을 바꾸는 일이라 **메일(Zoho)이 끊기지 않게** 1~3단계를 꼭 확인하고 4단계로 넘어갑니다. 바꾸는 동안에도 사이트·메일은 보통 계속 됩니다.

1. **가입·사이트 추가** — https://dash.cloudflare.com/sign-up 에서 가입 → 「Add a domain」에 `datasmith.co.kr` 입력 → **Free** 플랜 선택.
2. **DNS 기록 확인** — Cloudflare 가 지금 기록을 자동으로 읽어 옵니다. 지금 도메인 회사(가비아 등) 관리 화면의 DNS 기록과 **하나씩 비교**해 빠진 것을 넣습니다. 특히:
   - `A` 기록 4개(GitHub Pages: 185.199.108.153 · 185.199.109.153 · 185.199.110.153 · 185.199.111.153) → 주황 구름(Proxied) **켬**
   - `www` CNAME(있다면) → 주황 구름 켬
   - **메일 기록 `MX`(Zoho), `TXT`(SPF `v=spf1 …`, DKIM, zoho-verification), `_github-pages-challenge` TXT** → 그대로 두고 회색 구름(DNS only)
   - `staging` 등 다른 기록도 빠짐없이
3. **SSL 설정** — 왼쪽 메뉴 SSL/TLS → Overview → 암호화 모드 **Full** (Flexible 은 무한 이동 오류가 날 수 있음).
4. **네임서버 바꾸기** — Cloudflare 가 알려 주는 네임서버 2개(예: `xxx.ns.cloudflare.com`)를 도메인 회사 관리 화면의 「네임서버 변경」에 넣습니다. 반영까지 몇 분~최대 하루. Cloudflare 화면에 「Active」가 뜨면 끝.
5. **API 토큰 만들기** — https://dash.cloudflare.com/profile/api-tokens → Create Token → Create Custom Token
   - 권한: `Zone` · `Zone WAF` · `Edit`, `Zone` · `Zone` · `Read`
   - Zone Resources: `Include` · `Specific zone` · `datasmith.co.kr`
   - 만든 토큰 값을 복사(한 번만 보임).
6. **Zone ID 복사** — Cloudflare 에서 datasmith.co.kr 를 열면 오른쪽 아래 「API」 칸의 Zone ID.
7. **GitHub 비밀값 2개 넣기** — https://github.com/kdt92bg7g9-dot/datasmith/settings/secrets/actions → New repository secret
   - `CLOUDFLARE_API_TOKEN` = 5번 토큰
   - `CLOUDFLARE_ZONE_ID` = 6번 ID
8. **규칙 켜기** — https://github.com/kdt92bg7g9-dot/datasmith/actions/workflows/geo-block.yml → Run workflow → `apply` → 초록 체크가 뜨면 끝.
9. **개발 창에 「Cloudflare 켰어」라고 알려 주기** — 처리방침에 Cloudflare(위탁·국외 이전)를 넣는 변경을 그때 올립니다(실제로 쓰기 전에는 처리방침에 넣지 않음).

## 확인 방법
- Cloudflare → Security → Events: 막힌 접속 기록(나라·시각)이 보입니다.
- `node scripts/geo-block.js status`(또는 8번 화면에서 `status`): 규칙이 목록과 같은지.

## 함께 풀리는 일 (Cloudflare 를 켜면)
- 보안 헤더(CSP·HSTS) — docs/ENTERPRISE-SECURITY.md 「대표님 결정 필요」 항목
- 접속 속도 제한(무료 규칙) — docs/STORAGE-QUOTA.md
