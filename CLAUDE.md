# DATASMITH — 작업 전에 반드시 읽기

대표는 개발자가 아니다. 설명은 아주 쉬운 말로, 짧고 일목요연하게. 이 파일과 아래 문서는 대표가 다시 말하지 않아도 매번 지킨다.

1. **OPERATING_RULES.md** 전체 (특히 16 이질감 없는 하나의 DATASMITH, 17 법적 문제 먼저 알리기).
2. **docs/VOCABULARY.md** — 어휘 사전. 화면 글을 바꾸면 `node scripts/check-vocab.js` 통과 필수(배포에서도 자동 점검).
3. **docs/VOICE-GUIDE.md** — 말투(합니다체 — 문장 끝은 「니다」, 느낌표·이모지 없음. 2026-11-12 대표 지시로 해요체에서 변경. 부탁하는 말은 「~십시오」가 아니라 「~시길 바랍니다」). 등급 제도는 「멤버십」이 아니라 「플랜」.

매 업데이트 체크리스트
- **이용자 데이터는 절대 바꾸거나 지우지 않는다**(OPERATING_RULES 18). 저장은 이용자가 그 칸을 직접 바꿨을 때만.
- 같은 탭 4개(대시보드·관리·보고서·설정) + 떠 있는 ＋(「입력」 화면으로 가는 유일한 길, 2026-11-12 대표 지시), 같은 모양, 다른 것은 포인트 색뿐.
- **서비스 순서는 항상 A·P·C·W·E·B**(Asset → Pet → CV → Workout → Envelope → Business, 2026-11-12 대표 지시). 홈·welcome·목록 어디서나 같은 순서.
- 긴 설명 대신 그림·단계·「자세히」(datasmith-help.js). **이용자는 10대부터 60대까지 — 글이 많은 안내는 움직이는 그림(짧은 반복 애니메이션)으로 바꿔 한눈에 알게 한다**(2026-11-12 대표 지시).
- 약관·처리방침 변경은 「판」으로 모아서 개정(OPERATING_RULES 20): 이전 판 보관, 바뀐 점 요약, 이력은 판 단위 한 줄, 다시 동의받기 버전 올리기.
- 개인정보 처리방침·이용약관·brand.html·DS_SERVICES(global-nav.js)·service-tour.js 를 같은 말로 함께 갱신.
- **Lifeties(`/lifeties/`)는 DATASMITH 와 별개 프로젝트**: 약관·처리방침·brand·DS_SERVICES·UPDATES 에 넣지 않는다(docs/LIFETIES.md). **Lifeties 에 새 기능을 넣을 때마다 demo@datasmith.co.kr 계정(스테이징)에 그 기능을 볼 수 있는 가짜 데이터를 함께 넣는다**(표식 「[데모]」, 대표 지시 2026-11-11).
- **분석 로직은 계속 바뀐다 — 이용자 편의를 위해서만**(OPERATING_RULES 23, 2026-11-13 대표 지시): 계산 방식·기준 수치·안내 문구는 상시 갱신한다. 이용자 정보를 쌓아 모델을 학습시키려는 것이 아니다(AI 학습에 쓰지 않음). 규칙을 바꾸면 CHANGELOG 에 이유를 남기고 화면의 기준 설명도 함께 고친다. 저장된 기록은 바꾸지 않는다.
- **새 화면·새 기능의 색은 항상 그 서비스 색으로**(2026-11-13 대표 지시, 대표가 매번 말하지 않아도 지킨다): 색을 직접 적지(#fff, 검정, 회색 고정값) 않고 공통 토큰만 쓴다 — 바탕 `--u-surf`·`--u-bg`, 글자 `--u-ink`·`--u-ink2`·`--u-mid`, 선 `--u-hair`·`--u-hair2`, 서비스 대표색 `--u-acc`·`--u-on`·`--u-soft`·`--u-soft2`(Workout·Envelope·Business 는 `--gold`·`--surf`·`--ink`·`--mid`·`--hair2`). 올리기 전에 밝은 화면과 어두운 화면 둘 다 그림으로 확인한다.
- **새 기능에는 「New」 표시**(2026-11-13 대표 지시, 모든 서비스): 새 카드·단추·영역에 `data-ds-new="올린 날(YYYY-MM-DD)"` 를 붙인다. 7일 뒤 자동으로 사라지므로 따로 지우지 않는다(datasmith-new.js).
- **대시보드 타일 이름은 짧게**(2026-11-13): 대시보드 카드 제목(h2)에 `data-fold-label="짧은 이름"`(6자 안팎, 명사로)을 붙인다. 분석 결과는 새 메뉴·타일로 만들지 말고 대시보드의 한 영역에 보이게 한다.
- **파트너 관리(관리자 화면)**(2026-11-13 대표 지시): 전문가·제휴처·강사처럼 서비스 바깥의 협력자를 심사·관리하는 기능은 서비스마다 새 관리자 메뉴를 만들지 말고 「파트너 관리」(admin-experts.html) 안에 그 서비스 단추 아래로 넣는다. 단추는 여섯 서비스가 모두 있고(A·P·C·W·E·B), 지금 로직은 Workout 만 있다. 대표가 비슷한 요청을 하면 이 항목에 더한다.
- **실제로 있는 이름은 예시에 절대 쓰지 않는다**(2026-11-13 대표 지시 — 두 번 말하게 하지 않는다): 입력칸의 「예: …」, 예시 데이터, 안내 글, 영상·홍보물에 실제 병원·가게·회사·은행·상품·지명·사람 이름을 넣지 않는다. 「○○동물병원」「동네 동물병원」「(예시)」처럼 꾸며 낸 이름만 쓴다. 새 글을 쓸 때마다 스스로 확인하고, 기능 설명에 꼭 필요한 이름(기기·외부 도구 안내 등)은 대표에게 먼저 묻는다.
- 대표 요청이라도 법적으로 문제가 될 수 있으면 반영 전에 먼저 알리고 대안 제시.
- 판을 올릴 때 CHANGELOG.md(내부·비공개)와 UPDATES.md(공개 「업데이트 소식」, 2~3줄 쉬운 말, 내부 정보 금지)에 함께 적기(OPERATING_RULES 21).
- 작업 시작·커밋 직전 `git pull --rebase`, 판 번호는 최신 VERSION 다음으로(OPERATING_RULES 22).
- **배포 아끼기(2026-11-12 대표 승인)**: 올릴 때는 `main`(운영)에만 올린다. 스테이징(`develop`)은 운영에 넣기 전 확인이 꼭 필요할 때만 올린다(한 번 올릴 때마다 자동 배포가 둘 다 돌아 GitHub 월 한도를 넘길 수 있음 — 넘으면 추가 요금). 작은 변경은 모아서 한 번에 올린다.
- `node scripts/check-*.js` 와 `node scripts/security-scan.js` 실행.
- 답변마다: 미뤄 둔 일과 서버·GitHub 에서 발견한 불안정 요소를 쉬운 말로 다시 알려 준다.
- SQL 안내: 파일 링크 + Supabase SQL 편집기 링크 + 순서·필수/선택·되돌리기.
- **대표가 직접 해야 하는 일에는 항상 바로 가는 링크를 건다**(2026-11-12 대표 지시): 어느 화면에서 무엇을 누르는지 순서대로 적고, 그 화면의 주소를 링크로. 자주 쓰는 곳 — GitHub 비밀값 https://github.com/kdt92bg7g9-dot/datasmith/settings/secrets/actions · GitHub 사용량 https://github.com/settings/billing/usage · GitHub 예산 https://github.com/settings/billing/budgets · 배포 기록 https://github.com/kdt92bg7g9-dot/datasmith/actions · Supabase 운영 비밀값 https://supabase.com/dashboard/project/rnyfvhttbqkuaixotloc/functions/secrets · Supabase 스테이징 비밀값 https://supabase.com/dashboard/project/ocxnznvfunoorxyrfjnl/functions/secrets

SQL 실행 (Supabase 연결 사용 — 2026-11-11 대표 지시)
- 대표에게 붙여 넣기를 부탁하지 않고, Supabase 연결(커넥터)로 직접 실행한다. 연결 도구가 안 보이면 대표에게 도구 메뉴에서 Supabase를 켜 달라고 한다.
- 프로젝트: 스테이징 `ocxnznvfunoorxyrfjnl`(datasmith-staging) · 운영 `rnyfvhttbqkuaixotloc`(datasmith).
- 순서: ① 실행 전 상태 확인(필요한 표·함수가 있는지, 이미 적용됐는지) ② 스테이징 실행 → 결과 직접 확인 ③ 운영에서 무엇이 바뀌는지 한 줄로 알리고, 대표가 「실행해」라고 한 뒤에만 운영 실행 → 결과 확인 후 보고.
- 이용자 데이터를 바꾸거나 지우는 SQL은 백업 + 되돌리기 파일이 있을 때만(OPERATING_RULES 18). 파일은 지금처럼 sql/ 에 남기고 GitHub 에도 올린다.
- **웹에서 작동하지 않는 기능은 화면·안내·약관에 절대 보이지 않는다.** 앱 전환은 염두에 두고 개발하되, 앱에서만 되는 것은 `docs/APP-CONVERSION-BACKLOG.md` 에만 적고, 대표가 물어볼 때 정리해서 함께 작업한다.
