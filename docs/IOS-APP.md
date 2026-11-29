# 가록 아이폰 앱 (2026-11-23 대표 「해 보자 · 결제할게」)

## App Store Connect 바로 가는 링크 (앱 번호 6838152404)
- 1.1 버전 화면: https://appstoreconnect.apple.com/apps/6838152404/distribution/ios/version/inflight
- 앱 개인정보 보호: https://appstoreconnect.apple.com/apps/6838152404/distribution/privacy
- 앱 정보(이름 · 부제 · 분류): https://appstoreconnect.apple.com/apps/6838152404/distribution/info
- TestFlight: https://appstoreconnect.apple.com/apps/6838152404/testflight/ios

## 구조
- `native/` — Capacitor 8 앱 껍데기. 화면은 https://galog.kr/kr/ledger/ 를 그대로 열고(`server.url`), 앱에서만 되는 기능을 더한다.
- 앱 번호(번들 ID) `kr.galog.app` — 안드로이드 앱과 같은 이름. 아이폰 전용(아이패드는 호환 모드로만).
- 앱 안에서는 웹이 알 수 있게 User-Agent 끝에 `GalogApp/1` 을 붙인다(`appendUserAgent`). 웹은 이것으로 베타 표시를 감춘다(datasmith-beta.js).
- 인터넷이 끊기면 `native/www/offline.html`(연결되면 저절로 다시 엶).
- 권한 문구(Info.plist): 카메라 · 사진 고르기 · 사진 저장 · 위치(산책) · 마이크 · 음성 인식 · Face ID — 무엇에 쓰는지 구체적으로.
- 만들기: Mac 없이 Codemagic(개인 계정 무료 — 매달 macOS 500분, 카드 없이) — 저장소 맨 위 `codemagic.yaml`. 저절로 돌지 않고 Codemagic 화면에서 눌렀을 때만 만든다. 한 번에 약 10~15분.
- `native/` · `codemagic.yaml` 은 사이트에 올리지 않는다(pages.yml 제외).

## 대표가 할 일 (순서대로)
1. Apple 개발자 등록(조직, 1년 $99): https://developer.apple.com/programs/enroll/ — D-U-N-S 번호 · 회사 이름 · 회사 웹사이트(https://galog.kr) 필요. 승인 메일까지 1~2일(길면 1주).
2. 승인되면 App Store Connect 에서 새 앱 만들기: https://appstoreconnect.apple.com/apps → 「+」 › 새로운 앱 › 플랫폼 iOS · 이름 「가록」 · 기본 언어 한국어 · 번들 ID kr.galog.app · SKU galog-ios.
3. App Store Connect API 키 만들기: https://appstoreconnect.apple.com/access/integrations/api → 「팀 키」 › 「+」 › 이름 codemagic · 권한 App Manager → .p8 파일 내려받기(한 번만 받을 수 있음) · Issuer ID · Key ID 메모.
4. Codemagic 가입(GitHub 로 로그인, 무료): https://codemagic.io/signup → galog 저장소 추가 → Teams › Integrations › App Store Connect 에 3번 키 등록(이름 `galog_asc`).
5. 아이폰에 「TestFlight」 앱 설치 → 만든 시험판을 받아 써 보기.

## 개발이 할 일
- [x] 앱 껍데기 · 권한 문구 · 오프라인 화면 · 앱 안 베타 표시 감춤 · Codemagic 설정(2026-11-23)
- [x] **구글 로그인**(2026-11-23 코드): 앱 안(UA GalogApp)에서는 login.html 이 signInWithOAuth(skipBrowserRedirect, redirectTo /app-auth.html)로 주소만 받아 @capacitor/browser(시스템 브라우저)로 열고, 로그인이 끝나면 app-auth.html 이 결과를 galog://auth#… 로 앱에 넘김 → appUrlOpen 에서 setSession 뒤 원래 가려던 곳으로. Info.plist URL 스킴 galog. **남은 것: Supabase 운영 Authentication › URL Configuration › Redirect URLs 에 https://galog.kr/app-auth.html 추가(대표) · 첫 시험판에서 실제 확인.** app-auth.html 은 로그인 없이 여는 화면(아무것도 저장하지 않음).
- [x] **Apple로 로그인**(심사 4.8, 2026-11-23): Services ID `kr.galog.web` · Supabase 운영 Apple 켬(Client IDs `kr.galog.web,kr.galog.app`). 로그인 · 가입 단추와 내 계정 연동은 **2026-12-16 0시부터 저절로**(login.html `APPLE_FROM` · account.html `APPLE_ON`) — 처리방침 · 약관 12월 16일판에 적고 11-23 보완 공지(sql/1241). 아이폰 앱에서는 그날까지 구글 단추도 감춤(다른 회사 로그인만 있으면 4.8 위반). Supabase 비밀값(JWT)은 6개월마다 새로 — 다음 2027-05 전에.
- [ ] 심사 제출 시점: 12월 16일 전에 내면 앱은 이메일 로그인만(구글 · Apple 없음) — 4.8 해당 없음. 12월 16일 뒤에는 둘 다 보임.
- [ ] **푸시 알림**: APNs 키(등록 뒤) → 기기 토큰 저장 표 · 보내는 서버 함수(새 SQL — 대표 「실행해」 뒤) · 처리방침에 「기기 알림 토큰」 한 줄. 지금 알림함 알림을 휴대폰 알림으로도.
- [ ] **홈 화면 위젯**(WidgetKit): 한 줄 기록 · 오늘 쓴 돈 · 산책 시작.
- [x] **Face ID 잠금**(v3.53.412, 2026-11-23): datasmith-applock.js — 내 계정 「앱 잠금」에서 켬(켤 때 · 끌 때 본인 확인, 휴대폰 암호로도 풀림). 새로 열 때 · 1분 넘게 떠났다 돌아올 때 잠금, 떠나는 순간 화면 가림. 설정은 기기에만. 플러그인은 심사에 낸 빌드에 이미 있어 사이트 배포만으로 켜짐.
- [ ] 다른 서비스 화면 · 바깥 링크는 앱 밖(Safari)으로, 회원 탈퇴가 앱 안에서 끝까지 되는지 확인.
- [ ] 기록 말풍선(@부르기 · 답글)에 신고 · 차단(심사 1.2 대비).
- [ ] 심사관용 시험 계정(2단계 인증 없음, 꾸민 예시 기록) · 심사 메모(사이트와 다른 점).
- [ ] 장터 자료: 아이콘 1024px · 화면 사진(6.9형 · 6.5형) · 설명 · 키워드 · 개인정보 「앱 개인정보 보호」 양식.

## 심사 대비 앱 전용 기능 (v3.53.415, 2026-11-23)
- 앱 아이콘 길게 누르기: 지출 기록 · 한 줄 기록 · 산책 기록 (Info.plist UIApplicationShortcutItems → SceneDelegate GalogLink)
- Siri · 단축어 · Spotlight: 「가록에서 지출 기록」 등 3개 (AppDelegate AppIntents, iOS 16+)
- 휴대폰 알림: 매일 기록 알림 · 반려동물 투약 시각 (@capacitor/local-notifications, 기기 안에서만 예약 — 푸시 키 · 서버 없음)
- 진동 · 공유 창 · 앱 안 브라우저 · 댓글 신고 · 차단 (datasmith-native.js, 장부 댓글)
- 아직 없음: 위젯 · 푸시 알림 · Apple 로그인(12월 16일부터) — 심사 메모 · 소개 글에 쓰지 않는다

## 홈 화면 위젯 (2026-11-23, 1.1 빌드부터)
- 코드: native/ios/App/GalogWidget/(SwiftUI · WidgetKit, iOS 15+) — 작은 위젯(한 줄 기록) · 중간 위젯(지출 기록 · 한 줄 기록 · 산책 기록). 앱 기록을 읽지 않아 App Group · 서버가 필요 없음.
- 누르면 galog://go/expense|oneline|walk → SceneDelegate `GalogLink.url(fromWidget:)` 가 그 화면을 엶(galog://auth 로그인은 그대로 Capacitor 로).
- Xcode 대상은 저장소에서 손으로 붙이지 않고 Codemagic 「위젯 붙이기」 단계가 native/ios/add-widget.rb(xcodeproj)로 붙임. kr.galog.app.widget 프로필이 Codemagic 에 없으면 건너뜀.
- 대표가 할 일: Apple 개발자 › Identifiers 에 kr.galog.app.widget 등록 → Profiles 에 App Store 프로필(같은 배포 인증서) → Codemagic Code signing identities 「Fetch profiles」.
- 다음 판(이번 달 지출 숫자 위젯)은 App Group(group.kr.galog.app) + 웹 → 앱 저장 다리가 필요.

## 위젯 1.1 계획 (2026-11-25 대표 확정 — 프로젝트 문서 widget-plan)
- 1.1 은 서버 저장이 열린 뒤(12월 20일 이후) 낸다. 위젯 4가지(바로 기록 · 잠금 화면 · 오늘 한눈에 · 다가오는 일) × 장부 · 반려동물 · 육아 — 이용자가 「위젯 편집」에서 고름(iOS 17+).
- 디자인: 「家 + 서비스 이름 + 색 점」, 한지 바탕, 서비스 색 칸 + 흰 그림, 첫 단추만 꽉 채움. 숫자 위젯은 처음 숨김.
- 대표 설정 끝(2026-11-25): Identifiers kr.galog.app.widget · App Group group.kr.galog.app 두 번호에 연결 · App Store 프로필 두 개 · Codemagic galog_app_1125 · galog_widget_1125.
- 위젯이 여는 주소(v3.53.466): galog://go/{expense · oneline · income · give · ledger · walk · food · poop · pet · feed · diaper · sleep · baby} + 부모님(v3.53.549 — 1.1 빌드에 넣음) med · bp · clinic · senior.

## 장터 개인정보 신고 (2026-11-26 — 앱 광고 AdMob 반영)
- 애플 「앱 개인정보 보호」 19개: 기존 + 타사 광고(기기 ID · 제품 상호 작용 · 기타 진단 데이터에 용도 추가, 대략적인 위치 · 광고 데이터 · 실적 데이터 새로 — 신원 연결 아니요). 추적 모두 아니요(ATT 없음).
- 구글 「데이터 보안」: 그동안 빠져 있던 이름 · 이메일 · 사용자 ID · 기타 금융 · 건강 · 피트니스 · 인앱 메시지 · 사진 · 파일 · 캘린더 · 기타 사용자 제작 콘텐츠를 「수집(앱 기능)」으로 채움. 광고용 공유는 대략적인 위치 · 비정상 종료 로그 · 진단 · 앱 상호작용 · 기기 ID 다섯 개만. 「광고 포함: 예」 · 「광고 ID: 광고 또는 마케팅」.
- 기능 · 광고 SDK 가 바뀌면 이 두 신고와 처리방침 제9조 · 제10조를 같은 판에서 맞춘다.

## 1.1 장터 글 · 화면 사진 (2026-11-27 — 돌봄 위주로 바뀐 화면 기준)
- 이름 「가록 - 반려동물·육아·부모님 돌봄 기록」 · 부제 「돌보는 가족의 하루를 한곳에」 · 키워드 반려동물,강아지,고양이,산책기록,육아일기,수유기록,기저귀,예비엄마,부모님,복약,혈압,돌봄,가계부,살림,위젯
- **화면 사진 크기: 1206 × 2622(대표가 올리는 칸 「15.5cm 또는 15.9cm 디스플레이」 — 1179 × 2556 도 됨, 앱 미리보기 동영상은 886 × 1920)**. 9장: 오늘(네 칸 메뉴) · 반려동물 · 육아 · 부모님 · 부모님 통계 · 살림 대시보드 · 살림 통계 · 한 줄 기록 · 위젯(살림 · 반려동물 · 육아 · 부모님). 만드는 법: 작업 폴더 store/cap.py(qa-crud 가짜 서버로 찍기) → make.py.
- 쓰지 않는 것(새로 받은 일반 회원이 바로 못 쓰는 것): 가족관(12월 28일 전), Apple 로그인(12월 16일 전), 산책 중 화면을 꺼도 이어지는 코스 기록(walkgps BG_FROM 12월 16일 전), 부모님 · 육아 서버 저장 · 함께 쓰기(12월 20 · 28일 전), 서버 푸시 알림(12월 23일 전), 사업 공간(새 회원에게 숨김), 살림 공간의 사람별 권한(아직 없음). 화면 사진도 새 회원 화면으로(store/cap2 · cap3 은 사업 공간 없이 찍음).
- 앱 아이콘은 빌드 안(native/ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png, 1024px) — App Store Connect 에 따로 올리는 칸이 없고, 바꾸려면 이 파일 · 안드로이드 res/mipmap-* 을 바꾼 뒤 새 빌드.

## 1.3 장터 글 · 심사 메모 초안 (2026-11-29 — 가계부 + 다이어리(반려동물 · 영유아 · 임산부) 기준, 어르신 · 한 줄 기록 · 살림 뺌)
- 이름 「가록 - 가계부 · 반려동물 · 영유아 다이어리」 · 부제 「함께 쓰는 우리 집 다이어리」
- 키워드: 가계부,반려동물,강아지,고양이,산책기록,육아일기,수유기록,기저귀,임산부,임신,영유아,예방접종,지출,할일,위젯,캘린더
- 새 권한: 캘린더(전체 접근 — 전용 「가록」 캘린더를 만들고, 생성 실패 시 기본 캘린더에 가록 일정만 넣고 맞춤. 기본 캘린더의 기존 일정은 읽거나 고치지 않음). 심사 메모에 여는 길(가계부 → 설정 → 휴대폰 캘린더에 넣기)과 위치(반려동물 → 산책)를 적는다.
- 권한 문구 고침: 마이크 · 음성 인식에서 「한 줄 기록」 뺌, 미리 알림 문구 다듬음(Info.plist).
- 화면 사진에서 뺄 것: 부모님 화면 · 부모님 통계 · 한 줄 기록 · 「살림」 이름이 보이는 화면 · 「오늘 · 기록 · + · 일정 · 가족」 하단바.
