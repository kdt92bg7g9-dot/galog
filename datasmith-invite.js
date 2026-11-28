/* 가족 초대하기(2026-11-27 대표 「링크 생성과 동시에 다른 어플로 공유 — 바로 가입되면 바로 가족 구성원으로 · 메인 화면이랑 설정 연동에도」)
   · 누르면 초대 링크(ds_link_invite_create, sql/1235 — 한 사람 · 30일)를 만들고 곧바로 휴대폰 공유 창(문자 · 메신저)을 엽니다.
   · 받은 분이 그 링크로 가입 · 로그인하면 login.html 이 표를 남기고 내 계정 「함께 쓰기」가 연결을 마칩니다(ds_link_invite_accept).
     연결 뒤에도 무엇을 함께 쓸지는 서로 고릅니다(기록이 저절로 공유되지 않음).
   · 가록은 가입하지 않은 분께 메일을 보내지 않습니다 — 링크는 이용자가 직접 보냅니다.
   쓰는 곳: 가계부 홈(data-famadd) · 내 계정 「함께 쓰기」(#sh-fam). DS_INVITE.go(supabase 클라이언트, 누른 단추) */
(function () {
  'use strict';
  if (window.DS_INVITE) return;
  var TXT = '가록에서 가족으로 함께 기록하고자 초대합니다. 이 링크로 가입하시면 바로 연결됩니다.';
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function css() {
    if (document.getElementById('ds-inv-css')) return;
    var st = document.createElement('style'); st.id = 'ds-inv-css';
    st.textContent = '#ds-inv{position:fixed;inset:0;z-index:2147482000;background:rgba(31,27,22,.42);display:flex;align-items:flex-end;justify-content:center}'
      + '#ds-inv .c{width:100%;max-width:520px;background:var(--u-surf,#FBF8F2);border-radius:26px 26px 0 0;padding:20px 20px calc(20px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;color:var(--u-ink,#1F1B16)}'
      + '#ds-inv .h{display:flex;align-items:center;justify-content:space-between;gap:10px}#ds-inv .h b{font-size:19px}'
      + '#ds-inv .x{width:40px;height:40px;border-radius:50%;border:1px solid var(--u-hair2,#CFC5B3);background:transparent;font-size:18px;cursor:pointer;color:inherit}'
      + '#ds-inv .u{font-size:13.5px;color:var(--u-mid,#6F6A60);background:var(--u-bg,#F3EEE3);border-radius:14px;padding:12px;overflow-wrap:anywhere}'
      + '#ds-inv .r{display:flex;gap:8px}#ds-inv .r button{flex:1;min-height:50px;border-radius:16px;font:inherit;font-weight:800;font-size:16px;cursor:pointer;border:1px solid var(--u-hair2,#CFC5B3);background:transparent;color:inherit}'
      + '#ds-inv .r .p{background:var(--u-acc,#A8432F);border-color:var(--u-acc,#A8432F);color:var(--u-on,#fff)}#ds-inv .s{font-size:13px;color:var(--u-mid,#6F6A60);line-height:1.55}';
    document.head.appendChild(st);
  }
  function note(m) {
    var t = document.getElementById('toast');
    if (t) { t.textContent = m; t.classList.add('on'); clearTimeout(t._dsi); t._dsi = setTimeout(function () { t.classList.remove('on'); }, 3200); return; }
    try { alert(m); } catch (e) {}
  }
  function copy(url) {
    try { navigator.clipboard.writeText(TXT + ' ' + url).then(function () { note('초대 링크를 복사했습니다. 문자나 메신저에 붙여 넣어 보내시길 바랍니다.'); }, function () { note(url); }); } catch (e) { note(url); }
  }
  /* 공유 창이 바로 열리지 않을 때(일부 브라우저는 누른 직후에만 허용): 링크를 보이고 한 번 더 누르게 함 */
  function sheet(url) {
    css(); var old = document.getElementById('ds-inv'); if (old) old.remove();
    var o = document.createElement('div'); o.id = 'ds-inv'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = '<div class="c"><div class="h"><b>가족 초대 링크</b><button type="button" class="x" data-x="1" aria-label="닫기">✕</button></div>'
      + '<div class="u">' + esc(url) + '</div>'
      + '<div class="r">' + (navigator.share ? '<button type="button" class="p" data-sh="1">보내기</button>' : '') + '<button type="button" data-cp="1"' + (navigator.share ? '' : ' class="p"') + '>링크 복사</button></div>'
      + '<span class="s">한 분만 30일 동안 쓸 수 있습니다. 연결한 뒤에도 함께 쓸 서비스는 서로 고릅니다.</span></div>';
    o.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button');
      if (e.target === o || (b && b.hasAttribute('data-x'))) return o.remove();
      if (b && b.hasAttribute('data-cp')) return copy(url);
      if (b && b.hasAttribute('data-sh')) navigator.share({ title: '가록 가족 초대', text: TXT, url: url }).then(function () { o.remove(); }, function () {});
    });
    document.body.appendChild(o);
  }
  var busy = false;
  async function go(client, btn) {
    if (busy) return; if (!client || !client.rpc) return note('잠시 뒤 다시 시도하시길 바랍니다.');
    busy = true; if (btn) btn.setAttribute('aria-busy', 'true');
    var r; try { r = await client.rpc('ds_link_invite_create'); } catch (e) { r = { error: e }; }
    busy = false; if (btn) btn.removeAttribute('aria-busy');
    if (r.error) { var m = String((r.error && r.error.message) || ''); return note(/TOO_MANY/.test(m) ? '오늘 만들 수 있는 초대 링크 수를 넘었습니다. 내일 다시 하시길 바랍니다.' : '초대 링크를 만들지 못했습니다. 잠시 뒤 다시 시도하시길 바랍니다.'); }
    var url = 'https://galog.kr/login.html?mode=up&link=' + encodeURIComponent(r.data);
    try { window.dispatchEvent(new CustomEvent('ds:evt', { detail: { name: 'family_invite' } })); } catch (e) {}
    if (!navigator.share) return sheet(url);
    navigator.share({ title: '가록 가족 초대', text: TXT, url: url }).catch(function (e) { if (!e || e.name !== 'AbortError') sheet(url); });
  }
  window.DS_INVITE = { go: go, sheet: sheet };
})();
