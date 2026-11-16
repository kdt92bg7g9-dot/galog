/* DATASMITH 언어 전환 KR / EN (2026-11-16)
 *  - 지금 화면이 어느 언어판인지(window.DS_LANG = 'kr' | 'en') 알려 줍니다. 원본(주소에 /kr·/en 없음)은 'kr'.
 *  - [data-ds-lang-to="kr|en"] 를 누르면 같은 화면의 다른 언어판으로 갑니다(주소 뒤 ?…·#… 유지).
 *  - KR/EN 을 직접 누른 경우만 기기에 기억(ds-lang-pick). 그 전에는 브라우저 언어를 따릅니다(2026-11-16 대표 지시).
 * 이용자 데이터와 무관합니다. */
(function () {
  if (window.DS_LANG_READY) return; window.DS_LANG_READY = 1;
  var m = location.pathname.match(/^\/(kr|en)(?=\/|$)/);
  var cur = m ? m[1] : (document.documentElement.getAttribute('data-ds-lang') || 'kr');
  window.DS_LANG = cur;
  window.DS_switchLang = function (to) {
    if (to !== 'kr' && to !== 'en') return;
    try { localStorage.setItem('ds-lang-pick', to); localStorage.setItem('ds-lang-last', to); } catch (e) {}
    if (to === cur) return;
    var rest = location.pathname.replace(/^\/(kr|en)(?=\/|$)/, '') || '/';
    location.href = '/' + to + rest + location.search + location.hash;
  };
  function mark() {
    var a = document.querySelectorAll('[data-ds-lang-to]');
    for (var i = 0; i < a.length; i++) {
      var on = a[i].getAttribute('data-ds-lang-to') === cur;
      a[i].classList.toggle('on', on);
      if (on) a[i].setAttribute('aria-current', 'true'); else a[i].removeAttribute('aria-current');
    }
  }
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('[data-ds-lang-to]');
    if (!a) return;
    e.preventDefault();
    window.DS_switchLang(a.getAttribute('data-ds-lang-to'));
  });
  /* 로그인한 계정에 언어 기억(서버 알림·메일을 이 언어로 보내기 위해, sql/1179). 기기마다 한 번만, 바뀌었을 때만. */
  function syncLang(tries) {
    var sb = window.__dsGateSb;
    if (!sb || !sb.auth) { if ((tries || 0) < 20) setTimeout(function () { syncLang((tries || 0) + 1); }, 500); return; }
    sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session; if (!s) return;
      var key = 'ds-lang-synced:' + s.user.id;
      try { if (localStorage.getItem(key) === cur) return; } catch (e) {}
      var meta = (s.user.user_metadata || {}).lang;
      var p1 = meta === cur ? Promise.resolve() : sb.auth.updateUser({ data: { lang: cur } });
      Promise.resolve(p1).then(function () { return sb.rpc('ds_set_lang', { p_lang: cur }); })
        .then(function (x) { if (x && !x.error) { try { localStorage.setItem(key, cur); } catch (e) {} } }, function () {});
    }, function () {});
  }
  syncLang(0);

  /* 영어판 법적 안전장치 (2026-11-16 대표 결정, docs/LEGAL-GLOBAL.md)
     ① 유럽(EU·EEA)·영국·스위스 거주자는 아직 가입을 받지 않음 — 이용자가 직접 고른 거주 국가로만 판단(위치 조회 없음).
        대리인(GDPR 제27조·UK GDPR) 지정 후에 연다: BLOCK 목록에서 빼면 됨.
     ③ 국제 제재 대상 나라(SANCTION)도 가입을 받지 않음(2026-11-16, 이용약관 제22조의2 · config/geo-block.json 과 같은 목록 — scripts/check-geo-block.js 가 맞는지 점검).
        사이트 전체 IP 차단은 Cloudflare 규칙(docs/GEO-BLOCK.md)이 맡고, 여기는 가입 화면의 두 번째 안전장치.
     ② 영어판에서는 광고(마케팅) 메일 동의 칸을 숨기고 늘 「동의 안 함」 — 미국 CAN-SPAM 우편 주소 정한 뒤에 켠다. */
  if (cur === 'en') {
    var BLOCK = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO GB CH'.split(' ');
    var SANCTION = 'CU IR KP'.split(' ');
    /* ④ 1차 오픈 나라만 가입(2026-11-16 대표 결정: 호주·싱가포르 + 한국에 사는 외국인). 2차(말레이시아·캐나다 등)는 여기에 더하면 열림.
       영어 약관 2 에 같은 나라를 적어 두었고 scripts/check-geo-block.js 가 맞는지 점검. 이미 가입한 계정은 그대로. */
    var ALLOW = 'AU SG KR'.split(' ');
    var CODES = 'AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HK HU IS IN ID IR IQ IE IL IT JM JP JO KZ KE KI KP KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT PR QA RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA KR SS ES LK SD SR SE CH SY TW TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VA VE VN YE ZM ZW'.split(' ');
    var dn = null; try { dn = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
    function cname(c) { try { return dn ? dn.of(c) : c; } catch (e) { return c; } }
    function region() { var el = document.getElementById('ds-region'); return el ? el.value : ''; }
    function mountRegion() {
      var all = document.getElementById('cs-all');
      if (!all || document.getElementById('ds-region')) return;
      var lab = all.closest('label') || all;
      var w = document.createElement('div');
      w.style.cssText = 'margin:0 0 12px';
      var opts = CODES.map(function (c) { return [c, cname(c)]; }).sort(function (a, b) { return a[1].localeCompare(b[1]); })
        .map(function (x) { return '<option value="' + x[0] + '">' + x[1] + '</option>'; }).join('');
      w.innerHTML = '<label for="ds-region" style="display:block;font-size:13px;font-weight:600;margin:0 0 6px">Country or region where you live <em style="font-style:normal;opacity:.7">(required)</em></label>'
        + '<select id="ds-region" required style="width:100%;min-height:46px;padding:0 12px;border-radius:12px;font:inherit;font-size:14px;box-sizing:border-box"><option value="">Choose…</option>' + opts + '</select>'
        + '<p id="ds-region-msg" role="status" style="margin:8px 0 0;font-size:12.5px;line-height:1.6;display:none"></p>';
      var yNow = new Date().getFullYear(), yo = '';
      for (var y = yNow; y >= yNow - 100; y--) yo += '<option value="' + y + '">' + y + '</option>';
      w.innerHTML += '<label for="ds-byear" style="display:block;font-size:13px;font-weight:600;margin:12px 0 6px">Year of birth <em style="font-style:normal;opacity:.7">(required)</em></label>'
        + '<select id="ds-byear" required style="width:100%;min-height:46px;padding:0 12px;border-radius:12px;font:inherit;font-size:14px;box-sizing:border-box"><option value="">Choose…</option>' + yo + '</select>';
      lab.parentNode.insertBefore(w, lab);
      w.querySelector('#ds-byear').addEventListener('change', function () { ageSet(); check(false); });
      try { var saved = localStorage.getItem('ds-region'); if (saved) w.querySelector('select').value = saved; } catch (e) {}
      w.querySelector('select').addEventListener('change', function () { try { localStorage.setItem('ds-region', this.value); } catch (e) {} check(false); });
    }
    /* 나이: 태어난 해를 중립적으로 묻고(미국 FTC 권고), 16세 미만으로 보이면 이 기기에서 30일 동안 가입을 막음 */
    function ageBlocked() { try { return +(localStorage.getItem('ds-age-block') || 0) > Date.now(); } catch (e) { return false; } }
    function ageOk() { var el = document.getElementById('ds-byear'); if (!el || !el.value) return null; return (new Date().getFullYear() - (+el.value)) > 16; }
    function ageSet() {
      var ok = ageOk(), cb = document.getElementById('cs-age');
      if (ok === false) { try { localStorage.setItem('ds-age-block', String(Date.now() + 30 * 864e5)); } catch (e) {} }
      if (cb) { cb.checked = ok === true && !ageBlocked(); try { cb.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {} }
    }
    function check(show) {
      var m = document.getElementById('ds-region-msg'), r = region();
      var ag = ageOk();
      if (ageBlocked() || ag === false) { if (m) { m.textContent = 'Sorry, you must be at least 16 years old to use DATASMITH.'; m.style.display = 'block'; } return false; }
      if (r && ag === null && show) { if (m) { m.textContent = 'Choose your year of birth.'; m.style.display = 'block'; } return false; }
      var bad = !r ? 'Choose the country or region where you live.' : (SANCTION.indexOf(r) >= 0 ? 'DATASMITH isn’t available in this country or region because of international sanctions.' : BLOCK.indexOf(r) >= 0 ? 'DATASMITH isn’t available to residents of the EU, EEA, UK or Switzerland yet. We’re working on it and will open sign-ups there as soon as we can.' : ALLOW.indexOf(r) < 0 ? 'During the open beta, sign-ups are open to people who live in Australia, Singapore or South Korea. We plan to open more countries and will add yours as soon as we can.' : '');
      if (m) { m.textContent = bad; m.style.display = bad && (show || r) ? 'block' : 'none'; }
      return !bad;
    }
    function noMkt() {
      ['cs-mkt', 'cs2-mkt', 'mkt-on'].forEach(function (id) { var el = document.getElementById(id); if (el) el.checked = false; });
    }
    var st = document.createElement('style');
    st.textContent = 'label:has(#cs-age),label:has(#cs-mkt),label:has(#cs-mkt)+p.mk,label:has(#cs2-mkt),#mkt-card{display:none!important}';
    document.head.appendChild(st);
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest && e.target.closest('#up-btn,[data-sso][data-m="up"],#cs2-ok,#cs-all,#cs2-all');
      if (!t) return;
      if (t.id === 'cs-all' || t.id === 'cs2-all') { setTimeout(noMkt, 0); return; }
      noMkt();
      if ((t.id === 'up-btn' || t.getAttribute('data-m') === 'up') && document.getElementById('cs-all') && !check(true)) {
        e.preventDefault(); e.stopImmediatePropagation();
        var sel = document.getElementById('ds-region'); if (sel) sel.focus();
      }
    }, true);
    var tries = 0, iv = setInterval(function () { mountRegion(); noMkt(); if (++tries > 40) clearInterval(iv); }, 500);
    if (document.readyState !== 'loading') mountRegion(); else document.addEventListener('DOMContentLoaded', mountRegion);
  }
  mark();
  var raf = 0;
  try { new MutationObserver(function () { if (!raf) raf = (window.requestAnimationFrame || setTimeout)(function () { raf = 0; mark(); }, 60); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mark);
})();
