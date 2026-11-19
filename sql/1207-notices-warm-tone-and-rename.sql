-- ============================================================
-- [1207] 공지 세 건 — 말투를 부드럽고 따뜻하게, 「장부 · 돌봄」 새 이름 공지 추가 (2026-11-19 대표 지시)
--   · 운영자가 쓰는 공지 글만 고치고 한 건을 새로 넣습니다. 이용자 기록은 건드리지 않습니다.
--   · 여러 번 실행해도 결과가 같습니다.
--   · 되돌리기: 1207-notices-warm-tone-and-rename-rollback.sql
-- ============================================================

-- ① 이력서 · 스포츠 종료 안내
update public.announcements set updated_at = now(), message = $t$아직 다듬어 가는 중인 서비스인데도 관심을 갖고 찾아 주셔서 고맙습니다.

DATASMITH가 가장 잘할 수 있는 일에 더 마음을 쏟고자, 이력서와 스포츠는 2026년 12월 19일까지만 운영하기로 했습니다. 그동안 써 주신 분들께 아쉬운 소식을 전하게 되어 죄송합니다. 너그러이 헤아려 주시면 고맙겠습니다.

- 12월 19일까지는 지금처럼 편하게 쓰실 수 있습니다.
- 이력서나 스포츠를 보고 가입해 주신 분은 기록을 내려받으시거나 탈퇴하실 수 있습니다. 두 가지 모두 내 계정에서 언제든 직접 하실 수 있습니다.
- 기록은 2027년 1월 18일까지 내려받으실 수 있습니다. 그 뒤에는 두 서비스의 기록을 지우게 되어 따로 도와 드리기 어려운 점, 미리 말씀드립니다.
- 장부와 돌봄은 지금처럼 계속 쓰실 수 있습니다.

[기록 내려받기(통합 백업)](https://datasmith.co.kr/kr/account.html#backup-card) · [탈퇴하기](https://datasmith.co.kr/kr/account.html#wd-box)
‖EN‖
Thank you for taking an interest in DATASMITH while it is still being refined.

So that we can put more care into what DATASMITH does best, Resume and Sports will run only until December 19, 2026. We are sorry to bring this news to those who have used them, and we appreciate your understanding.

- You can keep using them as usual until December 19.
- If you signed up for Resume or Sports, you can download your records or delete your account. Both are available anytime in My Account.
- You can download your records until January 18, 2027. After that, the records of these two services are deleted, so we will not be able to help separately. We wanted to let you know in advance.
- Ledger and Care stay available as they are now.

[Download your records (full backup)](https://datasmith.co.kr/en/account.html#backup-card) · [Delete your account](https://datasmith.co.kr/en/account.html#wd-box)$t$
where title like '이력서 · 스포츠가 12월 19일에 종료됩니다%';

-- ② 12월 16일 약관 · 처리방침 안내
update public.announcements set updated_at = now(), message = $t$12월 16일부터 이용약관과 개인정보 처리방침이 조금 달라집니다. 미리 편하게 살펴보실 수 있도록 알려 드립니다.

- 12월 19일 이후에는 로그인 전 공개 화면에 광고가 보일 수 있습니다. 기록 화면에는 광고를 넣지 않으며, 남겨 주신 기록을 광고에 쓰지 않습니다.
- 플랜 등급 · 7일 무료 체험 · 이용 코드는 11월 19일에 종료했습니다. 지금은 가입하신 분이라면 제공 중인 서비스를 쓰실 수 있습니다.
- 앞으로 플랜에 관한 내용을 새로 정하게 되면 미리 알려 드리겠습니다.

12월 16일 이후 처음 들어오실 때 달라진 내용을 다시 보여 드리고 동의를 여쭙겠습니다. 동의하지 않으시면 그 전에 탈퇴하실 수 있고, 탈퇴 전에 기록을 내려받으실 수 있습니다.

[바뀌는 이용약관 미리 보기](https://datasmith.co.kr/kr/policies/upcoming/terms-2026-12-16.html) · [바뀌는 개인정보 처리방침 미리 보기](https://datasmith.co.kr/kr/policies/upcoming/privacy-2026-12-16.html)
‖EN‖
Our Terms of Service and Privacy Policy change a little from December 16. We are letting you know early so you can look through them at your own pace.

- From December 19, ads may appear on public pages viewed before logging in. No ads are placed on your record screens, and the records you keep are not used for advertising.
- Plan tiers, the 7-day free trial and access codes ended on November 19. For now, members can use the services currently offered.
- If we set new terms for plans in the future, we will let you know in advance.

The first time you visit on or after December 16, we will show you what changed and ask for your consent again. If you do not agree, you can delete your account before then, and you can download your records first.

[Preview the updated Terms](https://datasmith.co.kr/en/policies/upcoming/terms-2026-12-16.html) · [Preview the updated Privacy Policy](https://datasmith.co.kr/en/policies/upcoming/privacy-2026-12-16.html)$t$
where title like '이용약관·개인정보 처리방침이 12월 16일에 바뀝니다%';

-- ③ 새 이름 안내(새 공지)
insert into public.announcements (title, message, is_active, published_at)
select $t$가계부는 「장부」로, 반려동물은 「돌봄」으로 이름이 바뀌었습니다 ‖EN‖ The ledger and pet services have new names$t$,
$t$흩어져 있던 기록을 한곳에서 편하게 보실 수 있도록 서비스를 새로 정리했습니다.

- 가계부 · 계획서 · 매출·손익 · 경조사, 네 가지를 하나로 모아 「장부」가 되었습니다. 돈과 살림에 관한 기록을 이제 한 화면에서 보실 수 있습니다.
- 반려동물 서비스는 「돌봄」으로 이름이 바뀌었습니다. 기록과 기능은 그대로입니다.
- 「돌봄」은 앞으로 반려동물뿐 아니라 다른 돌봄 기록으로도 넓혀 갈 수 있습니다. 정해지는 대로 먼저 알려 드리겠습니다.

그동안 남겨 주신 기록은 모두 그대로 있습니다. 늘 고맙습니다.
‖EN‖
We have reorganized the services so you can see records that were scattered in one place.

- Four services — household ledger, plans, sales and profit, and money given and received — are now one: Ledger. Your records about money and the household are on a single screen.
- The pet service is now called Care. Your records and features are the same.
- Care may grow beyond pets to other kinds of care records. We will let you know first when anything is decided.

All the records you have kept are still there. Thank you, as always.$t$,
true, now()
where not exists (select 1 from public.announcements where title like '가계부는 「장부」로, 반려동물은 「돌봄」으로 이름이 바뀌었습니다%');
