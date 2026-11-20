/* 가록 「New」 표시 — 새 기능 위에 붙였다가 7일 뒤 자동으로 사라집니다 (2026-11-13 대표 지시, 모든 서비스 공통)
   쓰는 법: 새 기능의 카드·제목·단추에 data-ds-new="YYYY-MM-DD"(기능을 올린 날)만 적습니다. 그날부터 7일 동안만 「New」가 보이고,
            8일째부터는 아무것도 붙지 않습니다(따로 지울 필요 없음). 색은 그 서비스의 대표색(--u-acc)을 씁니다.
   · 대시보드 타일(datasmith-fold.js)도 같은 날짜를 보고 타일 위에 점을 붙입니다 — window.DS_NEW.on(el) 로 확인.
   · 이용자 데이터는 읽거나 쓰지 않습니다. */
(function () {
  'use strict';
  if (window.DS_NEW) return;
  var DAYS = 7, ACC = 'var(--u-acc,var(--accent,var(--gold,var(--navy,var(--brand,#5F6E1E)))))', ON = 'var(--u-on,#fff)';
  function live(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '')); if (!m) return false;
    var t0 = new Date(+m[1], +m[2] - 1, +m[3]).getTime(), now = Date.now();
    return now >= t0 && now < t0 + DAYS * 864e5;
  }
  function on(el) { try { var h = el && el.closest ? el.closest('[data-ds-new]') : null; return !!h && live(h.getAttribute('data-ds-new')); } catch (e) { return false; } }
  function scan() {
    try {
      document.querySelectorAll('[data-ds-new]').forEach(function (el) {
        var want = live(el.getAttribute('data-ds-new')) ? '1' : '0';
        if (el.getAttribute('data-ds-new-on') !== want) el.setAttribute('data-ds-new-on', want);
        /* 글 사이에 든 링크·글자 단추(바탕·테두리 없는 inline)는 위에 띄우면 글자를 가려서 글 뒤에 붙임(2026-11-16) */
        if (want === '1' && !el.hasAttribute('data-ds-new-inl')) {
          var cs = getComputedStyle(el);
          if (/^inline/.test(cs.display) && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor) && !parseFloat(cs.borderTopWidth)) el.setAttribute('data-ds-new-inl', '');
        }
      });
    } catch (e) {}
  }
  var css = '[data-ds-new-on="1"]{position:relative}'
    + '[data-ds-new-on="1"]::before{content:"New";position:absolute;top:-8px;right:6px;z-index:2;padding:0 6px;border-radius:999px;background:' + ACC + ';color:' + ON + ';font-weight:700;font-size:10px;line-height:1.5;letter-spacing:.02em;pointer-events:none;box-shadow:0 1px 4px rgba(0,0,0,.18)}'
    + '[data-ds-new-on="1"][data-ds-new-inl]::before{content:none}'
    + '[data-ds-new-on="1"][data-ds-new-inl]::after{content:"New";display:inline-block;margin-left:6px;vertical-align:1px;padding:0 6px;border-radius:999px;background:' + ACC + ';color:' + ON + ';font-weight:700;font-size:10px;line-height:1.5;letter-spacing:.02em;text-decoration:none;pointer-events:none}'
    + '.ds-new-dot{position:absolute;top:-5px;right:calc(50% - 34px);padding:0 6px;border-radius:999px;background:' + ACC + ';color:' + ON + ';font-size:9.5px;font-weight:700;line-height:1.6;pointer-events:none}';
  try { var st = document.createElement('style'); st.id = 'ds-new-css'; st.textContent = css; document.head.appendChild(st); } catch (e) {}
  window.DS_NEW = { on: on, live: live, scan: scan };
  var t = 0; function later() { clearTimeout(t); t = setTimeout(scan, 120); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
  try { new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();
