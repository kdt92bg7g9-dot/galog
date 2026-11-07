# DATASMITH Design System v3.0.0 — 개편 노트

> DATASMITH Asset · Pet · CV 는 하나의 디자인 시스템을 공유하고,
> 서비스별 Accent Color 와 콘텐츠 경험만 다릅니다.
> PC와 모바일은 각각의 환경에 최적화된 독립적인 UX를 제공합니다.

## 1. 이번에 추가된 파일

| 파일 | 역할 |
|---|---|
| `datasmith-ds.css` | 전 서비스 공통 토큰·컴포넌트·반응형 규칙 (단일 진실 공급원) |
| `datasmith-ds.js` | 통합 드로어 · 모달 시트 · 키보드 대응 · 토스트/확인 대화상자 |
| `datasmith-cv/cv-ds.css` | CV 전용 구조 개편 레이어 (모바일 세로 흐름 · 전체화면 편집) |
| `datasmith-pet/assets/css/ds-pet.css` | Pet 정렬 레이어 (Accent 초록, 구조 공통) |
| `datasmith-asset/assets/asset-ds.css` | Asset 정렬 레이어 (다크 프리미엄 톤 유지) |
| `datasmith-portal.css` | 포털·계정·관리자 화면 정렬 레이어 |

기존 파일은 **삭제·재작성하지 않았습니다.** 모든 개편은 "레이어"로 얹었고,
`<head>` 에 스타일시트 링크 1~2줄과 `<script defer>` 1줄만 추가했습니다.
→ Supabase · Auth · Storage · RLS · RPC · URL · 내부 식별자 · JSON 백업 · 알림 · 권한
   그 어느 것도 건드리지 않았습니다.

## 2. 토큰

- **Neutral**: 웜 뉴트럴 램프 50→950 을 세 서비스가 공유
- **Accent**: Asset `#9F8BE0` (라벤더·다크) / Pet `#17604F` (딥 그린) / CV `#1B3358` (네이비)
- **Surface scheme**: Asset 은 `data-ds-scheme="dark"`, Pet·CV 는 light — 같은 스케일의 두 톤.
  배경/카드/입력창/테두리/텍스트/상태색은 모두 같은 의미 토큰(`--ds-bg`, `--ds-surface`, `--ds-ink` …)을 씁니다.
- **Type scale**: display / page / section / card / body / secondary / caption / label / button — 9단계 고정
- **Spacing**: 4·8·12·16·20·24·32·40·48·64
- **Radius**: 6·9·12·16·20·pill
- **Shadow**: xs / sm / md / lg

## 3. 모바일 UX 원칙 (구현 방식)

1. **세로 흐름이 기본** — 767px 이하에서 `.row--2/.row--3/.grid2/.grid3` 는 강제 1열.
2. **입력창은 항상 100%** — 고정 width 없음, 16px 폰트(iOS 확대 방지), 48px 높이.
3. **긴 입력은 모달이 아니라 전체화면 편집 화면** — `#modal-root .modal__card` 가 100svh 로 전환되고,
   헤더(뒤로) / 본문(스크롤) / 푸터(저장) 가 분리되어 저장 버튼이 화면 밖으로 나가지 않습니다.
4. **목록은 카드로** — `.itemrow` 가 회사명 → 직책 → 기간 → 액션 순의 2행 그리드로 재배치.
5. **키보드 대응** — `visualViewport` 로 키보드 높이를 감지(`--ds-kb`), 포커스된 필드를 중앙으로 스크롤.
6. **좌측 슬라이드 드로어 단일화** — Asset·Pet·CV 모두 `#cb-menu` → `.rail/.side` 슬라이드.
   ESC · 바깥 클릭 · 스와이프 · 포커스 트랩 · 배경 스크롤 잠금 동일 동작.

## 4. 서비스별 처리

### Asset
- 다크 프리미엄 톤 유지, 컨트롤 규격(46/48px)·radius·타이포만 공통화
- 모바일에서 `max-w-*` 고정 폭 해제, 표는 가로 스크롤 허용

### Pet
- Accent 만 딥 그린, 카드 radius·패딩·버튼·입력은 Asset/CV와 동일
- 하단바 은퇴 유지, 상단바 높이 52px 통일

### CV (집중 개편)
- 모든 입력 폼 세로 흐름, 모달은 전체화면 편집 화면으로 전환
- `목록(seccard) → 상세(카드 본문) → 편집(전체화면)` 구조
- 관리 화면 좌측 내비도 동일한 드로어
- 데스크톱은 2열 그리드로 정보 밀도 확보(읽기 폭 760px, 작업 폭 1080px)

## 5. QA

- 브레이크포인트: 320 / 360 / 375 / 390 / 430 / 768 / 1024 / 1280 / 1440 / 1920
- 검사 항목: 가로 스크롤, 콘텐츠 잘림, 버튼/입력창 이탈, 상단바 겹침, 모달 이탈, 터치 44px, 본문 대비
- 자동 확인: `html,body{overflow-x:clip}`, `min-width:0`, `word-break:keep-all`, 16px 입력 폰트

> 주의: 이 패키지는 인증(Supabase)이 필요한 화면이므로, 로그인 후 실제 데이터 화면의
> 최종 육안 검수는 배포 환경에서 한 번 더 확인하는 것을 권장합니다.
