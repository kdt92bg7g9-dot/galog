/**/
(function () {
  if (window.DS_OCR) return;
  var loading = null;
  function lib() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (loading) return loading;
    loading = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = '/en/asset/tesseract/tesseract.min.js'; s.async = true; s.onload = function () { window.Tesseract ? ok(window.Tesseract) : no(new Error('load')); }; s.onerror = function () { loading = null; no(new Error('load')); }; document.head.appendChild(s); });
    return loading;
  }
  function shrink(file, max) {
    max = max || 1600;
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .9)); };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('img')); };
      im.src = u;
    });
  }
  function read(file, onProg) {
    return Promise.all([lib(), shrink(file)]).then(function (a) {
      return a[0].createWorker('kor', 1, { workerPath: '/en/asset/tesseract/worker.min.js', corePath: '/asset/tesseract/core', langPath: '/asset/tessdata', workerBlobURL: false,
        logger: function (m) { if (m && typeof m.progress === 'number' && onProg) onProg(m.progress); } })
        .then(function (w) { return w.recognize(a[1]).then(function (r) { try { w.terminate(); } catch (e) {} return (r && r.data && r.data.text) || ''; }, function (e) { try { w.terminate(); } catch (x) {} throw e; }); });
    });
  }
  /**/
  function pick(onText, onState) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none';
    i.addEventListener('change', function () {
      var f = i.files && i.files[0]; i.remove(); if (!f) return;
      if (onState) onState('reading', 0);
      read(f, function (p) { if (onState) onState('reading', p); }).then(function (t) { if (onState) onState('done'); onText(t); }, function () { if (onState) onState('fail'); });
    });
    document.body.appendChild(i); i.click();
  }

  /**/
  function lines(t) { return String(t || '').split(/\r?\n/).map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean); }
  function nums(l) { var o = []; (l.match(/\d{1,3}(?:[,.]\d{3})+|\d{3,}/g) || []).forEach(function (m) { var n = +m.replace(/[,.]/g, ''); if (n >= 100 && n <= 500000000) o.push(n); }); return o; }
  /**/
  function money(t) {
    var L = lines(t), best = 0;
    L.forEach(function (l) { if (/(\ud569\s*\uacc4|\ucd1d\s*\uc561|\ucd1d\s*\uae08\s*\uc561|\uacb0\s*\uc81c|\uccad\s*\uad6c|\ubc1b\uc744\s*\uae08\uc561|\uacf5\uae09\s*\ub300\uac00|\ud310\ub9e4\s*\uae08\uc561)/.test(l) && !/(\ubd80\uac00\uc138|\uc138\uc561|\uacfc\uc138|\uba74\uc138|\ud560\uc778|\ud3ec\uc778\ud2b8)/.test(l)) nums(l).forEach(function (n) { if (n > best) best = n; }); });
    if (!best) L.forEach(function (l) { if (/(\uc0ac\uc5c5\uc790|\uc804\ud654|tel|\ubc88\ud638|\uce74\ub4dc|\uc2b9\uc778|\ub204\s*\uc801|\uc794\s*\uc561|\ud55c\s*\ub3c4|\ud3ec\uc778\ud2b8|\uc801\ub9bd)/i.test(l) || /^\d{1,2}:\d{2}\b/.test(l)) return; nums(l).forEach(function (n) { if (n > best && n < 100000000) best = n; }); });
    return best || null;
  }
  function date(t) {
    var s = String(t || ''), m, now = new Date();
    function ok(y, mo, d) { if (y < 100) y += 2000; if (mo < 1 || mo > 12 || d < 1 || d > 31) return null; var x = new Date(y, mo - 1, d); if (x > now || x.getMonth() !== mo - 1) return null; return y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d; }
    if ((m = s.match(/(20\d{2})\s*[.\-\/\ub144]\s*(\d{1,2})\s*[.\-\/\uc6d4]\s*(\d{1,2})/))) return ok(+m[1], +m[2], +m[3]);
    if ((m = s.match(/\b(\d{2})[.\-\/](\d{1,2})[.\-\/](\d{1,2})\b/))) return ok(+m[1], +m[2], +m[3]);
    return null;
  }
  /**/
  function vendor(t) {
    var L = lines(t).slice(0, 6);
    for (var i = 0; i < L.length; i++) { var l = L[i]; if (l.length < 2 || l.length > 30) continue; if (/(\uc601\uc218\uc99d|\uac70\ub798\s*\uba85\uc138|\uba85\uc138\uc11c|\uc0ac\uc5c5\uc790|\ub300\ud45c|\uc804\ud654|\uc8fc\uc18c|tel|\ubc88\ud638|\uc77c\uc2dc|\ub0a0\uc9dc|\d{3,})/i.test(l) || /\d{1,2}:\d{2}|%/.test(l)) continue; if (!/[\uac00-\ud7a3A-Za-z]/.test(l)) continue; return l.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); }
    return null;
  }
  /**/
  function petFood(t) {
    var s = String(t || '').replace(/,/g, ''), out = {}, m, kg = null;
    var ws = []; s.replace(/(\d+(?:\.\d+)?)\s*(kg|㎏|g|\uadf8\ub7a8)\b/gi, function (_, n, u) { var g = /k|㎏/i.test(u) ? +n * 1000 : +n; if (g >= 100 && g <= 50000) ws.push(g); return _; });
    if (ws.length) { out.totalG = Math.max.apply(null, ws); kg = out.totalG / 1000; }
    if ((m = s.match(/(\d{3,5}(?:\.\d+)?)\s*kcal\s*\/\s*(kg|㎏)/i)) && kg) out.totalKcal = Math.round(+m[1] * kg);
    else if ((m = s.match(/(\d{2,4}(?:\.\d+)?)\s*kcal\s*\/\s*100\s*g/i)) && out.totalG) out.totalKcal = Math.round(+m[1] * out.totalG / 100);
    if ((m = s.match(/\uc218\s*\ubd84\s*[:：]?\s*(\d{1,2}(?:\.\d+)?)\s*%/))) out.moisture = +m[1];
    var L = lines(t);
    for (var i = 0; i < Math.min(L.length, 8); i++) { var l = L[i]; if (l.length >= 2 && l.length <= 30 && /[\uac00-\ud7a3A-Za-z]{2,}/.test(l) && !/(kcal|kg|\uc6d0\uc7ac\ub8cc|\uc131\ubd84|\ub4f1\ub85d|\uc81c\uc870|\uc218\uc785|\uae09\uc5ec|\ubcf4\uad00|\uc720\ud1b5|%)/i.test(l)) { out.name = l.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); break; } }
    return out;
  }
  window.DS_OCR = { read: read, pick: pick, money: money, date: date, vendor: vendor, petFood: petFood, lines: lines };
})();
