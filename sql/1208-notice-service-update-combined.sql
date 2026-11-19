-- ============================================================
-- [1208] 「서비스 개편 공지」 한 건으로 묶기 — [종료 안내] + [통합 안내] (2026-11-19 대표 지시, 실행 완료)
--   · 종료 안내 공지(1206)의 제목 · 글을 묶은 글로 바꾸고, 새 이름 공지(1207 ③)는 내립니다(지우지 않고 감춤).
--   · 운영자가 쓰는 공지 글만 고칩니다. 이용자 기록은 건드리지 않습니다.
--   · 되돌리기: 1208-notice-service-update-combined-rollback.sql
-- ============================================================
update public.announcements set updated_at = now(), published_at = now(),
title = $t$서비스 개편 공지 ‖EN‖ Service update$t$,
message = $t$아직 다듬어 가는 중인 서비스인데도 관심을 갖고 찾아 주셔서 고맙습니다. DATASMITH가 가장 잘할 수 있는 일에 더 마음을 쏟고자 서비스를 새로 정리했습니다.

[종료 안내]
이력서와 스포츠는 2026년 12월 19일까지만 운영합니다. 그동안 써 주신 분들께 아쉬운 소식을 전하게 되어 죄송합니다. 너그러이 헤아려 주시면 고맙겠습니다.

- 12월 19일까지는 지금처럼 편하게 쓰실 수 있습니다.
- 이력서나 스포츠를 보고 가입해 주신 분은 기록을 내려받으시거나 탈퇴하실 수 있습니다. 두 가지 모두 내 계정에서 언제든 직접 하실 수 있습니다.
- 기록은 2027년 1월 18일까지 내려받으실 수 있습니다. 그 뒤에는 두 서비스의 기록을 지우게 되어 따로 도와 드리기 어려운 점, 미리 말씀드립니다.

[기록 내려받기(통합 백업)](https://datasmith.co.kr/kr/account.html#backup-card) · [탈퇴하기](https://datasmith.co.kr/kr/account.html#wd-box)

[통합 안내]
흩어져 있던 기록을 한곳에서 편하게 보실 수 있도록 이름과 구성을 바꿨습니다.

- 가계부 · 계획서 · 매출·손익 · 경조사, 네 가지를 하나로 모아 「장부」가 되었습니다. 돈과 살림에 관한 기록을 이제 한 화면에서 보실 수 있습니다.
- 반려동물 서비스는 「돌봄」으로 이름이 바뀌었습니다. 기록과 기능은 그대로입니다.
- 「돌봄」은 앞으로 반려동물뿐 아니라 다른 돌봄 기록으로도 넓혀 갈 수 있습니다. 정해지는 대로 먼저 알려 드리겠습니다.

그동안 남겨 주신 장부와 돌봄의 기록은 모두 그대로 있습니다. 늘 고맙습니다.
‖EN‖
Thank you for taking an interest in DATASMITH while it is still being refined. So that we can put more care into what DATASMITH does best, we have reorganized the services.

[Ending]
Resume and Sports will run only until December 19, 2026. We are sorry to bring this news to those who have used them, and we appreciate your understanding.

- You can keep using them as usual until December 19.
- If you signed up for Resume or Sports, you can download your records or delete your account. Both are available anytime in My Account.
- You can download your records until January 18, 2027. After that, the records of these two services are deleted, so we will not be able to help separately. We wanted to let you know in advance.

[Download your records (full backup)](https://datasmith.co.kr/en/account.html#backup-card) · [Delete your account](https://datasmith.co.kr/en/account.html#wd-box)

[Combined]
We changed the names and layout so you can see records that were scattered in one place.

- Four services — household ledger, plans, sales and profit, and money given and received — are now one: Ledger. Your records about money and the household are on a single screen.
- The pet service is now called Care. Your records and features are the same.
- Care may grow beyond pets to other kinds of care records. We will let you know first when anything is decided.

All the records you have kept in Ledger and Care are still there. Thank you, as always.$t$
where title like '이력서 · 스포츠가 12월 19일에 종료됩니다%' or title like '서비스 개편 공지%';

update public.announcements set is_active = false, updated_at = now()
where title like '가계부는 「장부」로, 반려동물은 「돌봄」으로 이름이 바뀌었습니다%';
