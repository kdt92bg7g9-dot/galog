/* 가록 — 통합 백업 파일을 가입 메일로 받기 (2026-11-20)
   · 단추: <button type="button" data-ds-bkmail>…</button> (가까운 [data-ds-bkmsg] 에 결과를 적습니다)
   · 서버 함수 backup-mail 이 로그인 토큰을 확인하고, 계정에 등록된 메일로만 보냅니다(하루 1번). */
(function () {
  'use strict';
  if (window.__DS_BKMAIL__) return; window.__DS_BKMAIL__ = 1;
  var FN = 'https://rnyfvhttbqkuaixotloc.supabase.co/functions/v1/backup-mail', KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  function token() {
    try {
      for (var k = 0; k < localStorage.length; k++) {
        var n = localStorage.key(k) || ''; if (!/^sb-.*-auth-token$/.test(n)) continue;
        var s = JSON.parse(localStorage.getItem(n) || 'null');
        if (s && s.access_token) return s.access_token;
      }
    } catch (e) {}
    return '';
  }
  function say(btn, t, ok) {
    var box = (btn.closest('[data-ds-bkwrap]') || btn.parentNode).querySelector('[data-ds-bkmsg]');
    if (!box) { box = document.createElement('span'); box.setAttribute('data-ds-bkmsg', ''); box.setAttribute('role', 'status'); box.style.cssText = 'display:block;margin-top:6px;font-size:13px;line-height:1.6'; btn.insertAdjacentElement('afterend', box); }
    box.textContent = t; box.style.color = ok ? 'var(--u-ink2,inherit)' : 'var(--u-acc,inherit)';
  }
  async function send(btn) {
    var tk = token();
    if (!tk) { say(btn, '로그인한 뒤에 받으실 수 있습니다.', false); return; }
    if (!confirm('통합 백업 파일을 가입하신 메일 주소로 보냅니다. 하루에 한 번 보낼 수 있습니다. 보내시겠습니까?')) return;
    btn.disabled = true; var old = btn.textContent; btn.textContent = '보내고 있습니다';
    try {
      var r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: 'Bearer ' + tk }, body: '{}' });
      var d = await r.json().catch(function () { return null; });
      if (r.ok && d && d.ok) say(btn, (d.to || '가입하신 메일') + '로 보냈습니다. 몇 분 안에 오지 않으면 스팸함도 확인해 주시길 바랍니다.', true);
      else say(btn, (d && d.error) || '보내지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.', false);
    } catch (e) { say(btn, '서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.', false); }
    btn.disabled = false; btn.textContent = old;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-ds-bkmail]'); if (!b) return;
    e.preventDefault(); send(b);
  });
})();
