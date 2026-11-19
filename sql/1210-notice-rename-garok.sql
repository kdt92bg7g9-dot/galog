-- ============================================================
-- [1210] 「서비스 개편 공지」에 서비스 이름 변경(DATASMITH → 가록) 안내 더하기(2026-11-19 대표 지시)
--   · 제목은 그대로, 글만 바꿉니다. 올린 때(published_at)는 건드리지 않아 이미 닫은 분께 다시 뜨지 않습니다.
--   · 운영자가 쓰는 공지 글만 고칩니다. 이용자 기록은 건드리지 않습니다.
--   · 되돌리기: 1210-notice-rename-garok-rollback.sql (1209 글로)
-- ============================================================
update public.announcements set updated_at = now(),
message = $t$아직 다듬어 가는 중인 서비스인데도 관심을 갖고 찾아와 주셔서 감사합니다.
DATASMITH가 가장 잘할 수 있는 일에 조금 더 집중하고자 서비스를 다시 정리했습니다.
그동안 이용해 주신 분들께 변경되는 내용을 아래와 같이 안내드립니다.

**[종료 안내]**
이력서와 스포츠 서비스는 2026년 12월 19일까지 운영합니다.
그동안 이용해 주신 분들께 이런 소식을 전하게 되어 아쉽고 죄송합니다.
너른 마음으로 이해해 주시면 감사하겠습니다.

- 12월 19일까지는 지금과 동일하게 서비스를 이용하실 수 있습니다.
- 이력서나 스포츠 서비스를 이용하기 위해 가입하신 분들은 필요한 기록을 내려받거나 계정을 탈퇴하실 수 있습니다. 두 가지 모두 내 계정에서 언제든 직접 하실 수 있습니다.
- 기록은 2027년 1월 18일까지 내려받으실 수 있습니다. 이후에는 두 서비스의 기록을 삭제할 예정이므로, 그 뒤에는 별도로 기록을 복구하거나 전달해 드리기 어려운 점 미리 안내드립니다.

[기록 내려받기(통합 백업)](https://datasmith.co.kr/kr/account.html#backup-card) · [탈퇴하기](https://datasmith.co.kr/kr/account.html#wd-box)

**[서비스 통합 안내]**
흩어져 있던 기록을 한곳에서 더 편하게 관리하실 수 있도록 서비스의 이름과 구성을 새롭게 정리했습니다.

- 가계부 · 계획서 · 매출·손익 · 경조사 네 가지 기록을 하나로 모아 **「장부」**로 통합했습니다. 돈과 살림에 관한 기록을 이제 한곳에서 편하게 관리하실 수 있습니다.
- 반려동물 서비스는 **「돌봄」**으로 이름을 바꿨습니다. 기존에 사용하시던 기록과 기능은 그대로 유지됩니다.
- 「돌봄」은 앞으로 반려동물뿐 아니라 다양한 돌봄 기록으로도 범위를 넓혀갈 예정입니다. 구체적인 내용이 정해지면 먼저 안내드리겠습니다.

**[서비스 이름 변경 안내]**
DATASMITH는 이제 **「가록(家.log)」**이라는 새 이름으로 함께합니다.
우리 집의 돈과 곁에 있는 아이의 하루를 함께 기록하는 서비스라는 뜻을 담았습니다.

- 로고와 화면 속 서비스 이름이 바뀌었습니다.
- 계정과 기록은 모두 그대로이며, 따로 하실 일은 없습니다.
- 인터넷 주소는 galog.kr 로 옮길 예정입니다. 옮긴 뒤에도 예전 주소로 들어오시면 새 주소로 이어지도록 준비하고 있습니다.

그동안 남겨 주신 장부와 돌봄의 기록은 모두 그대로 보관되어 있습니다.
새롭게 정리해 나가는 가록을 지켜봐 주셔서, 그리고 지금까지 함께해 주셔서 늘 감사합니다.
보다 편리한 서비스로 보답하겠습니다.
‖EN‖
Thank you for finding your way to DATASMITH while it is still being refined.
We have reorganized the services so we can focus a little more on what DATASMITH does best.
Here is what is changing for those who have been using them.

**[Ending]**
Resume and Sports will run until December 19, 2026.
We are sorry to bring this news to those who have used them.
Thank you for your generous understanding.

- Until December 19, you can use both services exactly as you do now.
- If you signed up to use Resume or Sports, you can download the records you need or delete your account. Both are available anytime in My Account.
- You can download your records until January 18, 2027. After that, the records of these two services are scheduled for deletion, so we will not be able to restore or send them separately. We wanted to let you know in advance.

[Download your records (full backup)](https://datasmith.co.kr/en/account.html#backup-card) · [Delete your account](https://datasmith.co.kr/en/account.html#wd-box)

**[Combined services]**
We have reorganized the names and layout of the services so you can manage records that were scattered in one place, more comfortably.

- Four kinds of records — household ledger, plans, sales and profit, and money given and received — are now combined into **Ledger**. You can manage your records about money and the household in one place.
- The pet service is now called **Care**. The records and features you have been using stay the same.
- Care is planned to grow beyond pets to other kinds of care records. We will let you know first once the details are decided.

**[New name]**
DATASMITH is now **Galog (家.log)**, a place to keep your household's money and your companion's days together.

- The logo and the service name on every screen have changed.
- Your account and records stay the same, and there is nothing you need to do.
- Our web address is moving to galog.kr. We are setting it up so the old address takes you to the new one.

All the records you have kept in Ledger and Care are safely stored as they are.
Thank you for watching Galog take its new shape, and for being with us all this time.
We will repay you with a more convenient service.$t$
where id = '067cc973-13bc-46ad-b957-20c346b492d9';
