/**/
(function () { try { [localStorage, sessionStorage].forEach(function (st) { var ks = [], i, k; for (i = 0; i < st.length; i++) { k = st.key(i); if (/^(moapet|cnc)\./.test(k)) ks.push(k); } ks.forEach(function (o) { var n = o.replace(/^moapet\./, 'pet.').replace(/^cnc\./, 'envelope.'); if (st.getItem(n) === null) st.setItem(n, st.getItem(o)); st.removeItem(o); }); }); } catch (e) {} })();
/**/
window.DATASMITH_CONFIG = {
  version: '4.3.0-ui',
  supabaseUrl: 'https://ocxnznvfunoorxyrfjnl.supabase.co',
  supabaseAnonKey: 'sb_publishable_OEBxeOKQNSVPp-UZSnmEXQ_xT19C1-9',  
};

/**/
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
