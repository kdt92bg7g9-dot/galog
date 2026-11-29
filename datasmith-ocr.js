/* 가록 사진 한 장으로 기록하기 — 공통 글자 읽기(v3.46.0, 2026-11-16 대표 지시)
   · 가계부(Asset)의 영수증 글자 읽기와 같은 엔진(/vendor/ocr/tesseract, 한국어 글자 자료 /vendor/ocr/tessdata — 2026-11-20 옛 가계부 화면을 닫으며 옮김)을 다른 서비스에서도 씁니다.
   · 배포에서는 /kr · /en 아래로 옮겨지므로, 지금 언어 앞머리를 붙여 부릅니다(엔진이 안쪽 파일을 이 주소로 직접 받음).
   · 사진은 이 기기 안에서만 읽고 서버로 보내지 않습니다. 읽은 글자로 입력 칸을 채워 줄 뿐, 저장은 이용자가 직접 누릅니다.
   · 쓰는 법: DS_OCR.pick(onText, onState) — 사진을 고르게 하고, 읽은 글자(text)를 돌려줍니다. DS_OCR.money/date/vendor/petFood 로 값을 찾습니다. */
(function () {
  if (window.DS_OCR) return;
  var loading = null, B = ((location.pathname.match(/^\/(?:kr|en)(?=\/)/) || [''])[0]) + '/vendor/ocr/';
  function lib() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (loading) return loading;
    loading = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = B + 'tesseract/tesseract.min.js'; s.async = true; s.onload = function () { window.Tesseract ? ok(window.Tesseract) : no(new Error('load')); }; s.onerror = function () { loading = null; no(new Error('load')); }; document.head.appendChild(s); });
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
      return a[0].createWorker('kor', 1, { workerPath: B + 'tesseract/worker.min.js', corePath: B + 'tesseract/core', langPath: B + 'tessdata', workerBlobURL: false,
        logger: function (m) { if (m && typeof m.progress === 'number' && onProg) onProg(m.progress); } })
        .then(function (w) { return w.recognize(a[1]).then(function (r) { try { w.terminate(); } catch (e) {} return (r && r.data && r.data.text) || ''; }, function (e) { try { w.terminate(); } catch (x) {} throw e; }); });
    });
  }
  /* 사진 고르기(휴대폰은 카메라도 고를 수 있음) → 읽기. onState('reading', 0~1) · onState('done') · onState('fail') */
  function pick(onText, onState) {
    var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none';
    i.addEventListener('change', function () {
      var f = i.files && i.files[0]; i.remove(); if (!f) return;
      if (onState) onState('reading', 0);
      read(f, function (p) { if (onState) onState('reading', p); }).then(function (t) { if (onState) onState('done'); onText(t); }, function () { if (onState) onState('fail'); });
    });
    document.body.appendChild(i); i.click();
  }

  /* ---------- 읽은 글자에서 값 찾기 ---------- */
  function lines(t) { return String(t || '').split(/\r?\n/).map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean); }
  function nums(l) { var o = []; (l.match(/\d{1,3}(?:[,.]\d{3})+|\d{3,}/g) || []).forEach(function (m) { var n = +m.replace(/[,.]/g, ''); if (n >= 100 && n <= 500000000) o.push(n); }); return o; }
  /* 합계: 「합계·총액·결제·청구·받을 금액」 줄의 숫자 → 없으면 가장 큰 숫자 */
  function money(t) {
    var L = lines(t), best = 0;
    L.forEach(function (l) { if (/(합\s*계|총\s*액|총\s*금\s*액|결\s*제|청\s*구|받을\s*금액|공급\s*대가|판매\s*금액)/.test(l) && !/(부가세|세액|과세|면세|할인|포인트)/.test(l)) nums(l).forEach(function (n) { if (n > best) best = n; }); });
    if (!best) L.forEach(function (l) { if (/(사업자|전화|tel|번호|카드|승인|누\s*적|잔\s*액|한\s*도|포인트|적립)/i.test(l) || /^\d{1,2}:\d{2}\b/.test(l)) return; nums(l).forEach(function (n) { if (n > best && n < 100000000) best = n; }); });
    return best || null;
  }
  function date(t) {
    var s = String(t || ''), m, now = new Date();
    function ok(y, mo, d) { if (y < 100) y += 2000; if (mo < 1 || mo > 12 || d < 1 || d > 31) return null; var x = new Date(y, mo - 1, d); if (x > now || x.getMonth() !== mo - 1) return null; return y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d; }
    if ((m = s.match(/(20\d{2})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/))) return ok(+m[1], +m[2], +m[3]);
    if ((m = s.match(/\b(\d{2})[.\-\/](\d{1,2})[.\-\/](\d{1,2})\b/))) return ok(+m[1], +m[2], +m[3]);
    return null;
  }
  /* 상호: 앞쪽 줄 가운데 숫자·안내 문구가 아닌 첫 줄 */
  function vendor(t) {
    var L = lines(t).slice(0, 6);
    for (var i = 0; i < L.length; i++) { var l = L[i]; if (l.length < 2 || l.length > 30) continue; if (/(영수증|거래\s*명세|명세서|사업자|대표|전화|주소|tel|번호|일시|날짜|\d{3,})/i.test(l) || /\d{1,2}:\d{2}|%/.test(l)) continue; if (!/[가-힣A-Za-z]/.test(l)) continue; return l.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); }
    return null;
  }
  /* 사료 봉투: 이름(큰 글자 줄) · 총중량 · 칼로리(kcal/kg 이면 총칼로리로) · 수분 % */
  function petFood(t) {
    var s = String(t || '').replace(/,/g, ''), out = {}, m, kg = null;
    var ws = []; s.replace(/(\d+(?:\.\d+)?)\s*(kg|㎏|g|그램)\b/gi, function (_, n, u) { var g = /k|㎏/i.test(u) ? +n * 1000 : +n; if (g >= 100 && g <= 50000) ws.push(g); return _; });
    if (ws.length) { out.totalG = Math.max.apply(null, ws); kg = out.totalG / 1000; }
    if ((m = s.match(/(\d{3,5}(?:\.\d+)?)\s*kcal\s*\/\s*(kg|㎏)/i))) { out.kcalKg = Math.round(+m[1]); if (kg) out.totalKcal = Math.round(+m[1] * kg); }
    else if ((m = s.match(/(\d{2,4}(?:\.\d+)?)\s*kcal\s*\/\s*100\s*g/i))) { out.kcalKg = Math.round(+m[1] * 10); if (out.totalG) out.totalKcal = Math.round(+m[1] * out.totalG / 100); }
    if ((m = s.match(/수\s*분\s*[:：]?\s*(\d{1,2}(?:\.\d+)?)\s*%/))) out.moisture = +m[1];
    var L = lines(t);
    for (var i = 0; i < Math.min(L.length, 8); i++) { var l = L[i]; if (l.length >= 2 && l.length <= 30 && /[가-힣A-Za-z]{2,}/.test(l) && !/(kcal|kg|원재료|성분|등록|제조|수입|급여|보관|유통|%)/i.test(l)) { out.name = l.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''); break; } }
    return out;
  }
  window.DS_OCR = { read: read, pick: pick, money: money, date: date, vendor: vendor, petFood: petFood, lines: lines };
})();
