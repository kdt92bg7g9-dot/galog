/* Everwalk care records — sign-in check, open-beta access, then start the app. */
(function () {
  var SB_URL = '__SBURL__', SB_KEY = '__SBKEY__', LIST = window.EW_CARE_SCRIPTS || [];
  window.EW_CARE = 1;
  var CUR = { US: 'USD', CA: 'CAD', AU: 'AUD', NZ: 'NZD', JP: 'JPY', SG: 'SGD', HK: 'HKD', TW: 'TWD', IN: 'INR', PH: 'PHP', MY: 'MYR', TH: 'THB', ID: 'IDR', VN: 'VND', MX: 'MXN', BR: 'BRL', AR: 'ARS', CL: 'CLP', CO: 'COP', ZA: 'ZAR', AE: 'AED', SA: 'SAR', IL: 'ILS', TR: 'TRY', KR: 'KRW', CN: 'CNY' };
  function reveal() { try { document.documentElement.classList.remove('ds-boot'); } catch (e) { } }
  function panel(h, p, btn, fn, link) {
    reveal();
    var d = document.createElement('div'); d.id = 'ew-gate';
    d.innerHTML = '<div class="ew-gate-in"><div class="ew-gate-k">Everwalk · Care</div><h1></h1><p></p><div class="ew-gate-b"></div></div>';
    d.querySelector('h1').textContent = h; d.querySelector('p').textContent = p;
    var b = d.querySelector('.ew-gate-b');
    if (btn) { var x = document.createElement('button'); x.type = 'button'; x.textContent = btn; x.onclick = fn; b.appendChild(x); }
    var a = document.createElement('a'); a.href = (link && link[1]) || '/'; a.textContent = (link && link[0]) || 'Back to Everwalk'; b.appendChild(a);
    document.body.appendChild(d); document.body.classList.add('ew-gated');
  }
  function load(i) {
    if (i >= LIST.length) return;
    var s = document.createElement('script'); s.src = LIST[i]; s.async = false;
    s.onload = s.onerror = function () { load(i + 1); };
    document.body.appendChild(s);
  }
  function bar(sb) {
    var m = document.getElementById('cb-menu'); if (m) m.onclick = function () { document.dispatchEvent(new CustomEvent('datasmith:drawer-toggle')); };
    var o = document.getElementById('ew-out'); if (o) o.onclick = function () {
      o.disabled = true;
      Promise.resolve().then(function () { try { return window.Auth && window.Auth.signOut && window.Auth.signOut(); } catch (e) { } })
        .then(function () { return sb.auth.signOut(); }).catch(function () { }).then(function () { location.replace('/'); });
    };
  }
  function retry() { location.reload(); }
  if (!(window.supabase && window.supabase.createClient)) { panel('We could not reach the server', 'Your connection may be unstable. Please try again in a moment.', 'Try again', retry); return; }
  var sb = window.__dsGateSb = window.supabase.createClient(SB_URL, SB_KEY);
  bar(sb);
  sb.auth.getSession().then(function (r) {
    var ses = r && r.data && r.data.session;
    if (!ses) { location.replace('/login.html?v=__V__&next=' + encodeURIComponent('/care/')); return; }
    var md = (ses.user && ses.user.user_metadata) || {};
    window.EW_REGION = md.region || ''; window.EW_CUR = CUR[md.region] || 'USD';
    return sb.rpc('everwalk_care_join').then(function (q) {
      if (q.error && (q.error.code === 'PGRST202' || q.error.code === '42883')) { panel('Care records are not open yet', 'We are getting care records ready. Please check back soon.'); return; }
      if (q.error && /MFA_REQUIRED/.test(q.error.message || '')) { var mf = 0; try { mf = +sessionStorage.getItem('ew-care-mfa') || 0; sessionStorage.setItem('ew-care-mfa', String(Date.now())); } catch (e) { mf = 1; }
        if (!mf || Date.now() - mf > 60000) { location.replace('/login.html?v=__V__&next=' + encodeURIComponent('/care/')); return; }
        panel('Two-step verification needed', 'This account uses two-step verification. Please sign in again and enter your code.', null, null, ['Go to sign-in', '/login.html?v=__V__&next=' + encodeURIComponent('/care/')]); return; }
      if (q.error) { panel('We could not reach the server', 'Your connection may be unstable, or the server is not answering right now. Please try again in a moment.', 'Try again', retry); return; }
      var d = q.data || {};
      if (d.ok) { if (window.EW_LINK) window.EW_LINK(ses.user, md, function () { load(0); }); else load(0); return; }
      if (d.reason === 'login') { location.replace('/login.html?v=__V__&next=' + encodeURIComponent('/care/')); return; }
      if (d.reason === 'consent') { var once = 0; try { once = +sessionStorage.getItem('ew-care-consent') || 0; sessionStorage.setItem('ew-care-consent', String(Date.now())); } catch (e) { once = 1; }
        if (!once || Date.now() - once > 60000) { location.replace('/login.html?v=__V__&next=' + encodeURIComponent('/care/')); return; }
        panel('One more step', 'Care records are for accounts that have agreed to the Everwalk Terms and Privacy Policy. Please sign in again to finish that step.', null, null, ['Go to sign-in', '/login.html?v=__V__&next=' + encodeURIComponent('/care/')]); return; }
      panel('Care records are not open yet', 'We are getting care records ready. Please check back soon.');
    });
  }).catch(function () { panel('We could not reach the server', 'Please try again in a moment.', 'Try again', retry); });
})();
