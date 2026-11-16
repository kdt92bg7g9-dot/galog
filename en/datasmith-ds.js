/**/
(function () {
  'use strict';
  if (window.__DS_RUNTIME__) return;
  window.__DS_RUNTIME__ = true;

  var doc = document, root = doc.documentElement;

  /**/
  function detectService() {
    var p = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '') || '';
    if (/\/pet\b/.test(p)) return 'pet';
    if (/\/cv\b/.test(p)) return 'cv';
    if (/\/asset\b/.test(p)) return 'asset';
    return root.getAttribute('data-ds-service') || '';
  }
  var service = root.getAttribute('data-ds-service') || detectService();
  if (service) root.setAttribute('data-ds-service', service);
  if (service === 'asset' && !root.getAttribute('data-ds-scheme')) root.setAttribute('data-ds-scheme', 'dark');

  /**/
  var Drawer = (function () {
    var lastFocus = null;
    var openClass = 'ds-drawer-open';
    var media = window.matchMedia('(max-width: 767px)');

    function panel() {
      return doc.querySelector('.rail, .admin .side, .side');
    }
    function isOpen() {
      return doc.body.classList.contains(openClass) ||
        doc.body.classList.contains('pet-drawer-open') ||
        doc.body.classList.contains('cv-drawer-open');
    }
    function syncAria(open) {
      var p = panel(); if (!p) return;
      p.setAttribute('aria-hidden', open || !media.matches ? 'false' : 'true');
      var btn = doc.getElementById('cb-menu');
      if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    function lockScroll(on) {
      if (on) {
        var y = window.scrollY || 0;
        doc.body.dataset.dsScrollY = String(y);
        doc.body.style.position = 'fixed';
        doc.body.style.top = '-' + y + 'px';
        doc.body.style.width = '100%';
      } else {
        var yy = Number(doc.body.dataset.dsScrollY || 0);
        doc.body.style.position = '';
        doc.body.style.top = '';
        doc.body.style.width = '';
        window.scrollTo(0, yy);
      }
    }
    function open() {
      if (!panel()) return;
      lastFocus = doc.activeElement;
      doc.body.classList.add(openClass);
      /**/
      doc.body.classList.add('pet-drawer-open', 'cv-drawer-open');
      lockScroll(true);
      syncAria(true);
      var first = panel().querySelector('a,button,[tabindex]:not([tabindex="-1"])');
      if (first && media.matches) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) {} }, 120);
    }
    function close() {
      var was = isOpen();
      doc.body.classList.remove(openClass, 'pet-drawer-open', 'cv-drawer-open');
      if (was) lockScroll(false);
      syncAria(false);
      if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
    }
    function toggle() { isOpen() ? close() : open(); }

    doc.addEventListener('datasmith:drawer-toggle', function (e) {
      if (e && e.preventDefault) e.preventDefault();
      toggle();
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { close(); }
      if (e.key === 'Tab' && isOpen()) trap(e, panel());
    });
    doc.addEventListener('click', function (e) {
      if (!isOpen()) return;
      var t = e.target;
      if (!t.closest) return;
      var p = panel();
      if (p && p.contains(t)) {
        if (t.closest('a[href],button,[data-act="route"]')) setTimeout(close, 40);
        return;
      }
      if (t.closest('#cb-menu')) return;
      close();
    }, true);
    window.addEventListener('resize', function () { if (!media.matches && isOpen()) close(); });

    /**/
    var sx = 0, sy = 0, tracking = false;
    doc.addEventListener('touchstart', function (e) {
      if (!isOpen() || !media.matches) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
    }, { passive: true });
    doc.addEventListener('touchend', function (e) {
      if (!tracking) return; tracking = false;
      var dx = e.changedTouches[0].clientX - sx;
      var dy = Math.abs(e.changedTouches[0].clientY - sy);
      if (dx < -48 && dy < 60) close();
    }, { passive: true });

    return { open: open, close: close, toggle: toggle, isOpen: isOpen };
  })();

  /**/
  function trap(e, container) {
    if (!container) return;
    var f = container.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /**/
  var vv = window.visualViewport;
  if (vv) {
    var onVV = function () {
      var kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      doc.body.classList.toggle('ds-keyboard-open', kb > 120);
      doc.body.style.setProperty('--ds-kb', kb + 'px');
    };
    vv.addEventListener('resize', onVV);
    vv.addEventListener('scroll', onVV);
  }
  doc.addEventListener('focusin', function (e) {
    var el = e.target;
    if (!el || !/INPUT|TEXTAREA|SELECT/.test(el.tagName)) return;
    if (window.matchMedia('(max-width: 767px)').matches) {
      setTimeout(function () {
        try {
          var r = el.getBoundingClientRect();
          if (r.bottom > window.innerHeight - 120 || r.top < 60) {
            el.scrollIntoView({ block: 'center', behavior: 'smooth' });
          }
        } catch (err) {}
      }, 260);
    }
  });

  /**/
  var modalObserver = new MutationObserver(function () {
    var modal = doc.querySelector('.modal, .ds-modal');
    if (modal && !modal.dataset.dsReady) {
      modal.dataset.dsReady = '1';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      doc.documentElement.classList.add('ds-modal-open');
    } else if (!modal) {
      doc.documentElement.classList.remove('ds-modal-open');
    }
  });
  doc.addEventListener('DOMContentLoaded', function () {
    modalObserver.observe(doc.body, { childList: true, subtree: true });
    Drawer.close && null;
    syncInitial();
  });

  function syncInitial() {
    var p = doc.querySelector('.rail, .side');
    if (p && window.matchMedia('(max-width: 767px)').matches) p.setAttribute('aria-hidden', 'true');
    var btn = doc.getElementById('cb-menu');
    if (btn) { btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-label', 'Open menu'); }
  }

  /* ------------------------------------------------------------- 4. TOAST */
  var Toast = {
    show: function (msg, opts) {
      opts = opts || {};
      var el = doc.getElementById('ds-toast');
      if (!el) {
        el = doc.createElement('div');
        el.id = 'ds-toast';
        el.className = 'ds-toast';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        doc.body.appendChild(el);
      }
      el.textContent = msg;
      el.classList.add('show');
      clearTimeout(Toast._t);
      Toast._t = setTimeout(function () { el.classList.remove('show'); }, opts.duration || 2400);
    }
  };

  /**/
  function confirmDialog(o) {
    o = o || {};
    return new Promise(function (resolve) {
      var wrap = doc.createElement('div');
      wrap.className = 'ds-modal';
      wrap.style.zIndex = '130';
      wrap.innerHTML =
        '<div class="ds-modal__card" role="alertdialog" aria-modal="true" style="max-width:420px">' +
          '<div class="ds-modal__head"><h2>' + (o.title || '확인') + '</h2></div>' +
          '<div class="ds-modal__body"><p class="ds-body">' + (o.message || '') + '</p></div>' +
          '<div class="ds-modal__foot">' +
            '<button class="ds-btn ds-btn--ghost" data-r="0">' + (o.cancel || '취소') + '</button>' +
            '<button class="ds-btn ' + (o.danger ? 'ds-btn--danger-solid' : 'ds-btn--primary') + '" data-r="1">' + (o.confirm || '확인') + '</button>' +
          '</div>' +
        '</div>';
      doc.body.appendChild(wrap);
      function done(v) { wrap.remove(); resolve(v); }
      wrap.addEventListener('click', function (e) {
        var b = e.target.closest('[data-r]');
        if (b) done(b.dataset.r === '1');
        else if (e.target === wrap) done(false);
      });
      doc.addEventListener('keydown', function esc(e) {
        if (e.key === 'Escape') { doc.removeEventListener('keydown', esc); done(false); }
      });
      var c = wrap.querySelector('[data-r="1"]'); if (c) c.focus();
    });
  }

  /**/
  window.DS = {
    service: service,
    drawer: Drawer,
    toast: Toast,
    confirm: confirmDialog,
    isMobile: function () { return window.matchMedia('(max-width: 767px)').matches; }
  };
})();
