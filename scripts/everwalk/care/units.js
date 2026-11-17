/* Everwalk care records — also show US units (lb · oz · mi · fl oz · in) next to metric values.
   Records are always saved in metric; this only adds a converted value on screen. Choice is kept on this device. */
(function () {
  var KEY = 'ew-units', C = { kg: [2.20462, 'lb'], g: [0.035274, 'oz'], km: [0.621371, 'mi'], ml: [0.033814, 'fl oz'], mL: [0.033814, 'fl oz'], cm: [0.393701, 'in'] };
  function mode() { try { var v = localStorage.getItem(KEY); if (v === 'us' || v === 'metric') return v; } catch (e) { } return ['US', 'LR', 'MM'].indexOf(window.EW_REGION) >= 0 ? 'us' : 'metric'; }
  function fmt(n) { var d = n >= 100 ? 0 : n >= 10 ? 1 : 2; return String(+n.toFixed(d)); }
  var RX = /(\d[\d,]*(?:\.\d+)?)\s?(kg|km|ml|mL|cm|g)\b(?!\s*[(·])/g, NUM = /^\s*\d[\d,]*(?:\.\d+)?\s*$/;
  function one(m, num, u) { var v = parseFloat(num.replace(/,/g, '')); if (!isFinite(v)) return m; return m + ' (' + fmt(v * C[u][0]) + ' ' + C[u][1] + ')'; }
  function skip(el) { for (; el && el !== document.body; el = el.parentNode) { var t = el.tagName; if (t === 'SCRIPT' || t === 'STYLE' || t === 'TEXTAREA' || t === 'INPUT' || t === 'SELECT' || t === 'OPTION' || el.isContentEditable || el.id === 'ew-bar') return true; } return false; }
  var busy = false;
  function run() {
    if (mode() !== 'us' || busy) return; busy = true;
    try {
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n, list = [];
      while ((n = w.nextNode())) list.push(n);
      list.forEach(function (n) {
        var s = n.nodeValue; if (!s || s.length > 400 || skip(n.parentNode)) return;
        var u = s.trim();
        if (C[u]) {                                             /* number and unit in separate pieces: <b>4.2</b><small>kg</small> */
          var p = n.parentNode, prev = n.previousSibling || (p && p.previousSibling) || (p && p.previousElementSibling);
          var t = prev ? prev.textContent : '';
          if (NUM.test(t)) n.nodeValue = s.replace(u, u + ' · ' + fmt(parseFloat(t.replace(/,/g, '')) * C[u][0]) + ' ' + C[u][1]);
          return;
        }
        RX.lastIndex = 0; if (RX.test(s)) { RX.lastIndex = 0; n.nodeValue = s.replace(RX, one); }
      });
    } catch (e) { }
    busy = false;
  }
  var timer = 0;
  function later() { clearTimeout(timer); timer = setTimeout(run, 120); }
  function button() {
    var f = document.querySelector('.ew-beta'); if (!f || document.getElementById('ew-units')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'ew-units';
    b.textContent = mode() === 'us' ? 'Units: metric + lb · mi (tap for metric only)' : 'Units: metric only (tap to also show lb · mi)';
    b.onclick = function () { try { localStorage.setItem(KEY, mode() === 'us' ? 'metric' : 'us'); } catch (e) { } location.reload(); };
    f.insertBefore(b, f.firstChild);
  }
  button(); run();
  try { new MutationObserver(function () { if (!busy) later(); }).observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) { }
})();
