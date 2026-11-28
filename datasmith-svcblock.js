/* 가록 서비스 이용 제한 확인 — 관리자 「조건 설정 ▸ 서비스 이용 제한」(가계부 · 다이어리)을 서비스 문지기가 없는 화면(가계부 · 육아)에도 적용합니다.
   사용: <script src="/datasmith-svcblock.js" data-service="asset|pet" defer></script>
   · 막혀 있으면 사유와 「홈으로」만 있는 안내를 덮어 보여 줍니다. 기록은 지우지 않습니다.
   · 최고관리자는 막혀 있어도 그대로 들어가 화면을 확인할 수 있습니다.
   · 조회가 실패하면 막지 않습니다(서버 문제로 이용자가 갇히지 않게). */
(function () {
  var tag = document.currentScript, SVC = tag && tag.getAttribute('data-service');
  if (SVC !== 'asset' && SVC !== 'pet') return;
  var URL_ = 'https://rnyfvhttbqkuaixotloc.supabase.co', KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-', n = 0;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function show(reason) {
    if (document.getElementById('ds-svcblock')) return;
    var d = document.createElement('div');
    d.id = 'ds-svcblock'; d.setAttribute('role', 'alertdialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'ds-svcblock-t');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:var(--u-bg,var(--bg));display:flex;align-items:center;justify-content:center;padding:24px';
    d.innerHTML = '<div style="max-width:420px;width:100%;background:var(--u-surf,var(--surf));border:1px solid var(--u-hair,var(--hair));border-radius:18px;padding:24px;display:flex;flex-direction:column;gap:12px;color:var(--u-ink,var(--ink))">'
      + '<b id="ds-svcblock-t" style="font-size:19px">지금은 이용할 수 없는 서비스입니다</b>'
      + '<span style="white-space:pre-wrap;font-size:15px;line-height:1.6;color:var(--u-ink2,var(--ink))">' + esc(reason || '관리팀이 이 서비스 이용을 잠시 제한했습니다.') + '</span>'
      + '<span style="font-size:13.5px;line-height:1.6;color:var(--u-mid,var(--mid))">기록은 그대로 보관됩니다. 자세한 내용은 <a href="mailto:hello@galog.kr" style="color:inherit">hello@galog.kr</a>로 문의해 주시길 바랍니다.</span>'
      + '<a href="/" style="display:flex;align-items:center;justify-content:center;min-height:48px;border-radius:12px;background:var(--u-acc,var(--gold));color:var(--u-on,var(--coal));font-weight:700;text-decoration:none">홈으로</a></div>';
    document.body.appendChild(d);
    document.documentElement.style.overflow = 'hidden';
  }
  function run() {
    if (!window.supabase || !window.supabase.createClient) { if (++n < 60) setTimeout(run, 150); return; }
    var sb = window.__dsBlockSb || (window.__dsBlockSb = window.supabase.createClient(URL_, KEY));
    sb.auth.getSession().then(function (r) {
      if (!(r && r.data && r.data.session)) return null;
      return sb.rpc('site_controls_get');
    }).then(function (sc) {
      var list = sc && !sc.error && Array.isArray(sc.data) ? sc.data : [], hit = null;
      list.forEach(function (x) { if (x && x.key === 'svc:' + SVC && x.blocked) hit = x; });
      if (!hit) return;
      return sb.rpc('datasmith_my_role').then(function (rr) { if (rr && rr.data === 'super_admin') return; show(hit.reason); });
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
