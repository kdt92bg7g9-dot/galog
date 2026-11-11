# Lifeties — DATASMITH 와 별개 프로젝트 (2026-11-11 대표 지시)

- 위치: `/lifeties/`(화면), 서버 표 `lifeties_entries` · `lifeties_contacts` · `lifeties_access`(SQL 1105).
- **약관·개인정보 처리방침·brand.html·DS_SERVICES(global-nav.js)·service-tour.js·UPDATES.md 에 넣지 않습니다.** DATASMITH 의 판(OPERATING_RULES 20) 개정 대상도 아닙니다.
- 접속: `lifeties_access` 에 있는 계정만(RLS + 화면 확인). 목록은 최고관리자만 관리 — 관리자 메뉴 「Lifeties 접속 관리」(admin-lifeties.html). 지금은 demo@datasmith.co.kr 만.
- Envelope(`/datasmith-envelope/`)와 데이터를 나누지 않고 별도 표를 써요. 시험용 가짜 기록은 `[데모] 확장 시험` 표식.
- 송금: **화면 시연만**(프런트, 서버 호출 없음, 「시연 화면」 표시). 대표 지시 2026-11-11. 실제 송금·결제는 만들지 않음.
- 아직 안 만든 것(법무·사업자 정리 뒤): 송금·결제, 연락처 자동 연동, 업체 데이터 제공, 제휴·금융 연계, AI 자동 발송.
- 로그인은 DATASMITH 와 같은 계정(login.html)을 써요.
- **새 기능을 넣을 때마다 가짜 데이터도 함께 넣어요**(스테이징 demo@datasmith.co.kr, 메모 「[데모] …」로 시작해 쉽게 지울 수 있게). 대표 지시 2026-11-11.
- 디자인: 남색(#0B1060) 위쪽 띠 + 흰 로고, 얇은 테두리 카드, 아래 탭 5개. 모양은 lifeties/theme.css 에서만 바꿔요.
- 캘린더: 링크(구글·아웃룩)와 .ics 파일로만. 내 캘린더에 직접 써 넣기(구글 로그인 연동)·쓰는 캘린더 자동 감지·카카오 캘린더 연결은 웹에서 불가/별도 심사 필요 → 필요해지면 정리.
- 코드로 둘러보기(로그인 없이): 로그인 전 첫 화면에 코드 입력칸. 맞으면 샘플 기록(100건·연락처 25명)을 메모리에서만 보여 주고 서버 호출·저장 없음(lifeties/demo.js). 코드는 SHA-256 해시로만 저장(CODE_HASH) — 바꾸려면 새 코드의 해시로 교체. 샘플 데이터라 코드가 알려져도 개인 정보는 없음. 정식 공개 전에는 끄거나 코드를 바꿀 것.
