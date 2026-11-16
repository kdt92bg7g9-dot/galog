/* 저장 키 이름 정리: 옛 이름(moapet.* · cnc.*)으로 저장된 내 기기 설정·로그인 유지값을 새 이름(pet.* · envelope.*)으로 옮깁니다(값은 그대로, 이미 새 이름이 있으면 건드리지 않음). */
(function () { try { [localStorage, sessionStorage].forEach(function (st) { var ks = [], i, k; for (i = 0; i < st.length; i++) { k = st.key(i); if (/^(moapet|cnc)\./.test(k)) ks.push(k); } ks.forEach(function (o) { var n = o.replace(/^moapet\./, 'pet.').replace(/^cnc\./, 'envelope.'); if (st.getItem(n) === null) st.setItem(n, st.getItem(o)); st.removeItem(o); }); }); } catch (e) {} })();
/* Pet · 런타임 설정
   Supabase 프로젝트에 연결되어 있습니다. 스키마는 datasmith_pet 전용입니다. */
window.DATASMITH_CONFIG = {
  version: '4.3.0-ui',
  supabaseUrl: 'https://ocxnznvfunoorxyrfjnl.supabase.co',
  supabaseAnonKey: 'sb_publishable_OEBxeOKQNSVPp-UZSnmEXQ_xT19C1-9',  // public anon key (service_role 키는 절대 넣지 마시길 바랍니다)
};

/* [MP] Supabase REST 는 public 스키마만 기본 조회합니다.
   Pet 테이블은 datasmith_pet 스키마에 있으므로 모든 REST 요청에 프로필 헤더를 붙입니다. */
(function () {
  if (typeof window === 'undefined' || !window.fetch) return;
  var BASE = (window.DATASMITH_CONFIG.supabaseUrl || '') + '/rest/v1';
  var orig = window.fetch;
  window.fetch = function (input, init) {
    try {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      if (url.indexOf(BASE) === 0) {
        init = init || {};
        var h = new Headers(init.headers || (typeof input !== 'string' && input.headers) || {});
        if (!h.has('Accept-Profile')) h.set('Accept-Profile', 'datasmith_pet');
        var m = (init.method || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
        if (m !== 'GET' && m !== 'HEAD' && !h.has('Content-Profile')) h.set('Content-Profile', 'datasmith_pet');
        init.headers = h;
      }
    } catch (e) {}
    return orig.call(window, input, init);
  };
})();
