/* DATASMITH 결제 연결 자리(어댑터) — 결제 대행사가 정해지면 이 파일의 start() 만 채웁니다.
   · 지금은 대행사가 없어서 아무 외부 호출도 하지 않습니다(결제 스위치가 꺼져 있으면 이 파일은 불러오지도 않습니다).
   · start(order): order = { order_id, amount_krw, tier, cycle, provider }. 서버가 만든 주문 번호·금액만 대행사 결제창에 넘깁니다.
   · 결제 완료 처리는 이 파일이 아니라 서버(웹훅 → payment_apply_event)에서만 합니다. 화면의 「성공」 신호는 믿지 않습니다. */
(function () {
  'use strict';
  window.DS_PAY = {
    start: function (order) {
      return Promise.reject(new Error('PROVIDER_NOT_CONFIGURED'));
    }
  };
})();
