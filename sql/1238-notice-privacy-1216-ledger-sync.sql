-- ============================================================
-- [1238] 처리방침 12월 16일판 보완 공지 한 건 넣기 (2026-11-22 대표 지시 「다른 기기에도 — 개정해야 할 것 같다」)
--   · 장부 설정 「다른 기기에서도 보기」(3-3, 2026년 12월 23일부터, 선택) 30일 전 안내.
--   · 운영자가 쓰는 공지 글 한 건을 새로 넣습니다. 이용자 기록은 건드리지 않습니다. 여러 번 실행해도 한 번만 들어갑니다.
--   · 되돌리기: 1238-notice-privacy-1216-ledger-sync-rollback.sql (켜짐만 끔)
-- ============================================================
insert into public.announcements (title, message, is_active, published_at)
select $t$장부 설정을 다른 기기에서도 볼 수 있게 됩니다(12월 23일부터, 선택) ‖EN‖ See your ledger settings on other devices (from December 23, optional)$t$,
$t$장부의 「내 결제 수단」 · 카드 혜택 정보와 연말정산 참고용 총급여 · 자녀 수는 지금 쓰는 기기에만 저장됩니다.

2026년 12월 23일부터는 원하시는 분만 장부 설정에서 「다른 기기에서도 보기」를 켜고 동의하시면, 이 정보를 내 계정에 저장해 휴대폰 · 컴퓨터 어디서나 같게 보여 드립니다.

- 켜지 않으시면 지금처럼 기기에만 저장되고, 다른 기능을 쓰는 데 제한이 없습니다.
- 본인에게만 보이며, 함께 쓰는 사람 · 운영자에게 보이지 않습니다.
- 카드 번호 · 계좌 번호는 받지 않습니다.
- 「끄기」를 누르시면 계정에 저장된 사본을 바로 지웁니다.

자세한 내용은 개인정보 처리방침 12월 16일판 「3-3」에 적었습니다.

[개인정보 처리방침 12월 16일판 보기](https://datasmith.co.kr/kr/policies/upcoming/privacy-2026-12-16.html)
‖EN‖
Your ledger "My payment methods", card benefit details, and the gross salary and number of children used for the year-end tax estimate are stored only on the device you are using.

From December 23, 2026, if you choose to turn on "See on other devices" in ledger settings and agree, this information will be saved to your account so it looks the same on your phone and computer.

- If you leave it off, it stays on your device as now, and nothing else is limited.
- Only you can see it. People you share with and the operator cannot.
- Card and account numbers are not collected.
- Pressing "Turn off" deletes the copy saved to your account right away.

Details are in section 3-3 of the December 16 edition of the Privacy Policy.

[Read the December 16 edition of the Privacy Policy](https://datasmith.co.kr/en/policies/upcoming/privacy-2026-12-16.html)$t$,
true, now()
where not exists (select 1 from public.announcements where title like '장부 설정을 다른 기기에서도 볼 수 있게 됩니다%');
