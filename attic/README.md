# 다락 (attic/) — 지금은 쓰지 않지만 나중에 꺼내 볼 것

집(家)의 다락처럼, 지금 서비스하지 않는 기능을 한곳에 모아 둡니다. 2026-11-20 대표 지시 「분산되면 나중에 찾기 어렵다 — 추후에 쓸 만한 개발한 기능은 다 한곳에」.

- 이 폴더는 **배포하지 않습니다**(.github/workflows/pages.yml 의 `--exclude='/attic'`). 사이트에 보이지 않고 저장소에만 있습니다.
- 여기에 넣어도 **이용자 기록은 지우지 않습니다**. 서버 표 · 함수는 그대로 두고, 화면 · 코드만 옮깁니다.
- 새로 넣을 때는 이 파일 맨 아래 「목록」에 한 줄을 더합니다: 이름 · 넣은 날 · 무엇인지 · 다시 꺼내는 법.

## 목록

### 1. Everwalk — `everwalk/` (2026-11-20)
반려동물을 떠나보낸 보호자를 위한 별도 서비스. everwalk.app 주소는 반납했고, 가입자는 0명.

| 폴더 · 파일 | 무엇 |
|---|---|
| `meadow-src/` | Rainbow Meadow(3D 들판) 원본 — 예전 `pet/everwalk/` |
| `build-tools/` | everwalk.app 을 만드는 도구 — 예전 `scripts/everwalk/`. Tailstar(2D 달리기 게임) 원본 `tailstar.kr.html`, 첫 화면 `branch.html`, Everwalk Care 를 만들던 `care_build.py` · `care/` 포함 |
| `site-2026-11-20/` | 주소를 반납하기 전 마지막으로 올라가 있던 everwalk.app 완성본 그대로(Everwalk Care · 들판 · Tailstar 모두). 그냥 열어 보려면 이 폴더에서 `python3 -m http.server` |
| `admin-everwalk.html` | 관리자 「everwalk.app 관리」 화면(트래픽 · 가입 · 평가) — 예전 저장소 맨 위 |
| `pet-everwalk-move.js` | Everwalk 계정이 가록 돌봄에 들어올 때 「정보를 불러오시겠습니까?」를 묻던 안내 — 예전 `pet/js/` |

남아 있는 것(옮기지 않음): 서버의 everwalk_* 표 · 함수(기록 보관), 공개 저장소 kdt92bg7g9-dot/everwalk(완성본만, 지금은 들판 · Tailstar 판), 처리방침 3-1 의 Everwalk 한 줄.

다시 꺼내는 법:
1. `meadow-src/` → `pet/everwalk/`, `build-tools/` → `scripts/everwalk/`, `pet-everwalk-move.js` → `pet/js/everwalk-move.js` 로 되돌리고 pet/index.html 에 그 스크립트 줄을 다시 넣음(맨 위 `return;` 줄은 지움).
2. 새 주소를 정한 뒤 `build-tools/build.py` 의 주소 · 주소 잠금 허용 목록을 바꾸고, Everwalk Care 까지 열려면 `CARE = True`.
3. `scripts/everwalk` 에서 `npm install` → `python3 scripts/everwalk/build.py <everwalk 저장소 경로>`.
4. 가입을 다시 받기 전에 Everwalk 전용 약관 · 처리방침부터(가록 약관에는 Everwalk 를 적지 않기로 함).

### 2. 옛 가계부 · 계획서 · 매출·손익 · 경조사 화면 — `old-screens/` (2026-11-20)
2026-11-19 에 장부(/ledger/) 하나로 묶은 뒤 주소로만 열리던 옛 화면 넷. 2026-11-20 대표 지시 「확인하고 닫아」로 닫았습니다. 닫기 전 확인: 지난 7일 방문 0회, 이 화면에만 있던 기록 종류는 모두 0줄(나머지 기록은 장부가 그대로 보여 줌).

| 폴더 · 파일 | 무엇 |
|---|---|
| `old-screens/business/` | 매출·손익 화면(예전 `/business/`) — 공통 모양 `app.css` 는 다른 화면이 함께 써서 맨 위 `datasmith-classic.css` 로 옮김 |
| `old-screens/envelope/` | 경조사 화면(예전 `/envelope/`) — 장부의 「주고받은 돈」이 이어받음 |
| `old-screens/project/` | 계획서 화면(예전 `/project/`) — 장부의 「계획」이 이어받음 |
| `old-screens/i18n/` | 네 화면의 영어 번역표 |
| 옛 가계부(`/asset/`) | 따로 빌드하던 화면이라 원본은 `datasmith-asset-src/` 에 그대로 둠(같은 폴더에 서버 함수 원본이 있어 옮기지 않음). 배포에서 빌드 단계만 뺐습니다. 영수증 글자 읽기 엔진은 `vendor/ocr/` 로 옮김 |

옛 주소(즐겨찾기 · 지난 알림 링크)는 맨 위 404(scripts/i18n/root-404.html `closedTo`)가 장부로 보냅니다. 가족 초대 링크(`/asset/settings/?invite=`)는 장부의 「초대 받기」 창으로, 옛 한 줄 기록 주소는 장부 입력 창으로 이어집니다.

다시 꺼내는 법: 폴더를 저장소 맨 위로 되돌리고(`git mv attic/old-screens/business business` 등), 번역표를 `i18n/en/` 으로, root-404 의 `closedTo` 에서 그 이름을 빼고, `scripts/check-insight-coverage.js` 목록에 다시 넣음. 옛 가계부는 `.github/workflows/pages.yml` 에 `bash scripts/build-datasmith-asset.sh` 단계를 되살림.

### 참고 — 저장소 제자리에 「닫음」으로 둔 화면 (옮기지 않음)
아래는 다른 코드 · 점검 도구가 주소를 함께 쓰고 있어 파일을 그대로 두고 맨 위 「닫음」 한 줄로만 막아 두었습니다. 다시 열 때는 그 한 줄과 `datasmith-closed.js` 의 CLOSED 목록만 되돌립니다. 저장된 기록은 2027-01-19 까지 보관합니다(그날 삭제는 대표 「실행해」 뒤에만).

| 화면 | 위치 | 닫은 날 |
|---|---|---|
| 공방(크레딧 · 상점 · 칭호 · 기록 챌린지) | `workshop/` | 2026-11-19 |
| 커뮤니티 | `community/` | 2026-11-19 |
| 메모지 | `diary/` | 2026-11-19 |
| 버전 관리 | `version.html` | 2026-11-19 |
| 이력서 · 스포츠 | `cv/` · `workout/` | 2026-12-19 저절로 닫힘 예정 |

### 3. 튜토리얼(사용법 안내) — `tutorial/` (2026-11-20)
대표 결정 「튜토리얼을 없애는 대신에 처음 들어온 사람들한테 저 i 버튼에 대한 설명만 간단하게」. 기능 옆 ⓘ 도움말(help/)이 대신합니다.

| 파일 | 무엇 |
|---|---|
| `datasmith-guide.js` | 장부 · 돌봄 「처음 쓰는 법 · 더 잘 쓰는 법 · 깊게 쓰는 법」 단계 안내(내 계정 창 「사용법」) — 예전 저장소 맨 위 |
| `tutorial.js` | 예전 홈 튜토리얼(이미 어느 화면에서도 부르지 않던 것) |
| `check-guide.js` | 위 안내가 가리키는 단추를 점검하던 도구 — 예전 `scripts/` |

남아 있는 것: 이용자 기기의 「봤음」 표시(localStorage ds.guide.* · ds.tour.v1) — 지우지 않음.

다시 꺼내는 법: 세 파일을 제자리로 되돌리고, ledger/index.html · pet/index.html 에 `<script src="/datasmith-guide.js" defer></script>` 를 다시 넣고, help/ctx.js 의 `setTimeout(intro, 1500)` 한 줄을 지움.

| attic/help-clips | 기능 가이드 녹화 도구(record.py · mock.js · rest.py) | 2026-11-23 대표 「홈 화면 추가 애니메이션처럼」으로 녹화 그림(help/clips 131개)을 내리고 how 로 그리는 그림으로 바꿈. 시험 화면(mock · rest)은 화면 점검에 다시 쓸 수 있음 |
| home-redirect/index.html | 2026-11-28 | 예전 /kr/home/ → 「오늘」 보내기 한 장. 살림(오늘) 화면 주소를 /kr/home/ 으로 바꾸면서(rename-services MAP ledger → home) 내림 |
