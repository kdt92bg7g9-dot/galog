# Everwalk — Pet 안의 산책 공간 (/pet/everwalk/)

- 대표 지시 2026-11-14: 먼저 떠난 반려동물과 무지개 다리 너머 들판을 다시 걷는 공간. 이름 Everwalk, 주소 datasmith.co.kr/pet/everwalk.
- 파일: pet/everwalk/index.html(화면·모양) · app.js(들판·산책·대화·저장·함께 걷기) · pets.js(반려동물 모델·털 무늬 셰이더) · data.js(종류·품종·무늬·대화 문장) · privacy.html(정보 처리 안내).
- 품종을 더하려면 data.js 의 BREEDS 에 「이름|설정」 한 줄. 설정 키 설명은 data.js 맨 위.
- 대화 문장을 더하려면 data.js 의 TALK(주제별) · AMBIENT(혼잣말) · EVENTS(상황 말). 말투는 아이의 말이라 반말이지만 느낌표·이모지는 쓰지 않는다. 화면 안내 글은 합니다체.
- 저장: 처음엔 기기(localStorage `everwalk-profile-v1`)에만. 위쪽 「저장하기」 → DATASMITH 로그인 → `?save=1` 로 돌아와 계정(everwalk_profiles)에 저장. 이용자가 누를 때만 저장한다.
- 함께 걷기: Supabase 실시간 채널 `everwalk-meadow`. presence = 이름·옷 색·아이 모습, broadcast = 위치(6번/초)·말풍선·등불. 저장하지 않는다.
- 관리자: admin-everwalk.html(콘솔 「회원」 → Everwalk 관리). 숨김(함께 걷기에서 안 보이게)·서비스 설정(열기·함께 걷기·첫 화면 안내). 이용자 값은 바꾸지 않는다.
- SQL: 1141(+rollback). 운영 적용 뒤 1040(통합 백업) 다시 실행 — everwalk_settings 를 백업 제외 목록에 넣음.
- 아직 안 된 것: 개인정보 처리방침·이용약관·DS_SERVICES 반영(다음 판), 숨김의 서버 단 차단(지금은 본인 화면이 확인), Pet 서비스 화면 안 진입 버튼.
