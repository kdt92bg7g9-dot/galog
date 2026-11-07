/* DATASMITH Pet · 런타임 설정
   Supabase 프로젝트에 연결되어 있습니다. 스키마는 moapet 전용입니다. */
window.DATASMITH_CONFIG = {
  version: '4.3.0-ui',
  supabaseUrl: 'https://rnyfvhttbqkuaixotloc.supabase.co',
  supabaseAnonKey: 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-',  // public anon key (service_role 키는 절대 넣지 마세요)
};

/* [MP] Supabase REST 는 public 스키마만 기본 조회합니다.
   DATASMITH Pet 테이블은 moapet 스키마에 있으므로 모든 REST 요청에 프로필 헤더를 붙입니다. */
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
        if (!h.has('Accept-Profile')) h.set('Accept-Profile', 'moapet');
        var m = (init.method || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
        if (m !== 'GET' && m !== 'HEAD' && !h.has('Content-Profile')) h.set('Content-Profile', 'moapet');
        init.headers = h;
      }
    } catch (e) {}
    return orig.call(window, input, init);
  };
})();
