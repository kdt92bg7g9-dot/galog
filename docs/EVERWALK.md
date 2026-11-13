# Everwalk — Pet 안의 산책 공간 (/pet/everwalk/)

- 대표 지시 2026-11-14: 먼저 떠난 반려동물과 무지개 다리 너머 들판을 다시 걷는 공간. 이름 Everwalk, 주소 datasmith.co.kr/pet/everwalk.
- 파일: pet/everwalk/index.html(화면·모양) · app.js(들판·산책·대화·저장·함께 걷기) · pets.js(반려동물 모델·털 무늬 셰이더) · data.js(종류·품종·무늬·대화 문장) · privacy.html(정보 처리 안내).
- 품종을 더하려면 data.js 의 BREEDS 에 「이름|설정」 한 줄. 설정 키 설명은 data.js 맨 위.
- 「함께 하기」 놀이 14가지(app.js 의 ACTS·doAct·actThink). 간식 목록은 data.js 의 SNACKS(종류별, 상표 이름 금지), 놀이 말은 EVENTS.
- 대화 문장을 더하려면 data.js 의 TALK(주제별) · AMBIENT(혼잣말) · EVENTS(상황 말). 말투는 아이의 말이라 반말이지만 느낌표·이모지는 쓰지 않는다. 화면 안내 글은 합니다체.
- 저장: 처음엔 기기(localStorage `everwalk-profile-v1`)에만. 위쪽 「저장하기」 → DATASMITH 로그인 → `?save=1` 로 돌아와 계정(everwalk_profiles)에 저장. 이용자가 누를 때만 저장한다.
- 함께 걷기: Supabase 실시간 채널 `everwalk-meadow`. presence = 이름·옷 색·아이 모습, broadcast = 위치(6번/초)·말풍선·등불. 저장하지 않는다.
- 관리자: admin-everwalk.html(콘솔 「회원」 → Everwalk 관리). 숨김(함께 걷기에서 안 보이게)·서비스 설정(열기·함께 걷기·첫 화면 안내). 이용자 값은 바꾸지 않는다.
- SQL: 1141(+rollback) — 스테이징·운영 모두 적용(2026-11-14). 1040(통합 백업)은 다음에 다시 실행할 때 everwalk_settings 제외가 반영됨(지금은 unmapped 로만 표시, 문제 없음).
- 처리방침·약관·DS_SERVICES: 2026년 11월 20일판에 반영(v3.17.1).
- 아직 안 된 것: 숨김의 서버 단 차단(지금은 본인 화면이 확인), Pet 서비스 화면 안 진입 버튼.
- 여러 마리(최대 5): 저장 형식 pet = 첫째 + pet.more[나머지] + pet.cur, photos = 아이 순서대로(없으면 null). 화면은 P.pets / P.cur.
- 프로필 카드: pet.card = { g 성별, b 태어난 날, f 가족이 된 날, r 무지개 다리, ps 성격, lk 좋아하던 것, in 소개 }. 사진은 photos 칸(presence 로는 보내지 않음, 카드 열 때 everwalk_public_photo 로).
- 들판에 늘 보이기: is_public(기본 false). everwalk_public_pets / everwalk_public_photo(anon 가능, 공개+숨김 아님만). SQL 1143.
- 실시간 이벤트: pos(위치·아이들), say(말풍선·등불), talk(모두에게 말하기), pat(쓰다듬기 알림).
- 종류별 놀이 목록: data.js PLAYS · 이름 PLAY_NAME · 동작 app.js PLAYS(…).
- 2단계 인증: Everwalk 는 global-nav.js 를 쓰지 않으므로 app.js 의 ensureMfa() 가 직접 코드를 받는다(서버 관문 1134 가 aal1 요청을 MFA_REQUIRED 로 막음). 새 독립 화면을 만들 때도 같은 처리가 필요하다.
- 관리자 「프로필 관리」 목록에 Everwalk 포함(SQL 1144).
