/* 결제 · 입금 알림 글 읽기(2026-11-25 — 대표 「문자 · 카카오톡 내역을 복사해 붙여넣으면 지출 내역으로 바로 넘어가게 · 종류에 따라 지출/수입 · 분류 · 내용 · 날짜 · 메모까지」).
   이용자가 「붙여넣기」를 눌렀을 때만 읽고, 글은 이 기기 안에서만 읽는다(서버로 보내지 않음). 저장은 하지 않는다 — 가계부가 칸을 채운 창을 열고, 저장은 이용자가 누른다.
   DS_PASTE.parse(text) → [{ kind: 'expense'|'income', refund, amt, date: 'YYYY-MM-DD', time: 'HH:MM', shop, memo, inst, src }] (여러 건이면 여러 개) */
(function (root) {
  function pad(n) { return String(n).padStart(2, '0'); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  /* 알림 한 건씩 나누기: 빈 줄 · [Web발신] · 「[…]」 머리말 · 같은 글에 금액이 두 번 이상이고 줄이 바뀌면 나눔 */
  function split(text) {
    var t = String(text || '').replace(/\r/g, '').trim(); if (!t) return [];
    var parts = t.split(/\n\s*\n|(?=\[\s*(?:Web|웹)\s*발신\s*\])/i).map(function (x) { return x.trim(); }).filter(Boolean);
    var out = [];
    parts.forEach(function (p) {
      var lines = p.split('\n'), cur = [];
      lines.forEach(function (ln) {
        var startsNew = cur.length && /(승인|입금|출금|결제|이체|취소)/.test(ln) && cur.some(function (c) { return /\d[\d,]*\s*원/.test(c); }) && /\d[\d,]*\s*원/.test(ln) && !/(잔액|누적|합계)/.test(ln);
        if (startsNew) { out.push(cur.join('\n')); cur = []; }
        cur.push(ln);
      });
      if (cur.length) out.push(cur.join('\n'));
    });
    return out.filter(function (x) { return /\d[\d,]*\s*원|\d[\d,]{3,}/.test(x); });
  }
  var NOISE = /\[?\s*(web|웹)\s*발신\s*\]?|\[[^\]]{0,20}\]|승인\s*취소|취소|승인|일시불|할부|\d+\s*개월|체크|신용|누적[^\n]*|잔액[^\n]*|사용|결제\s*완료|결제|입금|출금|이체|송금|카드|님|고객|원\b|KRW|₩/gi;
  function one(src) {
    var s = src.replace(/\s+/g, ' ').trim();
    var refund = /(승인\s*취소|취소|환불)/.test(s), income = !refund && /(입금|받으셨|받았|급여|이자\s*지급)/.test(s) && !/출금/.test(s);
    /* 금액: 잔액 · 누적 · 합계 바로 뒤의 숫자는 빼고, 처음 나오는 「…원」(없으면 쉼표 숫자) */
    var amt = 0, re = /([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)\s*원/g, m;
    while ((m = re.exec(s))) { var before = s.slice(Math.max(0, m.index - 6), m.index); if (/(잔액|누적|합계|한도)/.test(before)) continue; amt = +m[1].replace(/,/g, ''); break; }
    if (!amt) { var m2 = /(?:^|\s)([0-9]{1,3}(?:,[0-9]{3})+)(?!\d)/.exec(s); if (m2) amt = +m2[1].replace(/,/g, ''); }
    if (!amt) return null;
    /* 날짜 · 시각: 11/24 · 11.24 · 11월 24일 · 2026-11-24, 13:05 */
    var y = new Date().getFullYear(), date = '', dm;
    if ((dm = /(20\d{2})[.\-/](\d{1,2})[.\-/](\d{1,2})/.exec(s))) date = dm[1] + '-' + pad(dm[2]) + '-' + pad(dm[3]);
    else if ((dm = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(s)) || (dm = /(?:^|\s)(\d{1,2})[/.](\d{1,2})(?=\s|$|[^\d])/.exec(s))) { var mo = +dm[1], dd = +dm[2]; if (mo >= 1 && mo <= 12 && dd >= 1 && dd <= 31) { date = y + '-' + pad(mo) + '-' + pad(dd); if (date > today()) date = (y - 1) + '-' + pad(mo) + '-' + pad(dd); } }
    var tm = /(\d{1,2}):(\d{2})/.exec(s), time = tm && +tm[1] < 24 ? pad(tm[1]) + ':' + tm[2] : '';
    var inst = /(\d{1,2})\s*개월/.exec(s); inst = inst ? +inst[1] : 0;
    /* 가게(내용): 금액 · 날짜 · 시각 · 알림 낱말 · 별표 이름(홍*동) · 카드 번호 조각을 지우고 남은 가장 긴 덩어리 */
    var rest = src.replace(/([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)\s*원/g, ' ').replace(/(20\d{2})[.\-/]\d{1,2}[.\-/]\d{1,2}/g, ' ').replace(/\d{1,2}\s*월\s*\d{1,2}\s*일/g, ' ').replace(/\d{1,2}[/.]\d{1,2}/g, ' ').replace(/\d{1,2}:\d{2}(:\d{2})?/g, ' ')
      .replace(/\(?\d{3,4}\)?|\*+\d*|[가-힣]\*[가-힣]?/g, ' ').replace(NOISE, ' ').replace(/[()[\]·:|,/-]/g, ' ');
    var chunks = rest.split(/\n|\s{2,}/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(function (x) { return x.length >= 2 && !/^\d+$/.test(x); });
    /* 은행 · 카드사 · 간편결제 이름(보낸 곳)보다 가게 이름을 앞에: 시각이 있는 줄의 덩어리 > 나머지, 보낸 곳 낱말이 든 덩어리는 뒤로 */
    var tline = (src.split('\n').filter(function (l) { return /\d{1,2}:\d{2}/.test(l); })[0] || '');
    var score = function (c) { return c.length + (tline.indexOf(c.split(' ').pop()) >= 0 ? 20 : 0) - (/(은행|뱅크|카드|페이|증권|금고|우체국|저축|캐피탈)/.test(c) ? 50 : 0); };
    var shop = chunks.sort(function (a, b) { return score(b) - score(a); })[0] || '';
    shop = shop.split(' ').filter(function (w) { return w.length >= 2 || /[A-Za-z]/.test(w); }).join(' ').slice(0, 40);
    var memo = [inst > 1 ? '할부 ' + inst + '개월' : '', refund ? '승인 취소(환불)' : ''].filter(Boolean).join(' · ');
    return { kind: income || refund ? 'income' : 'expense', refund: refund, amt: amt, date: date || today(), time: time, shop: shop, memo: memo, inst: inst, src: src.slice(0, 300) };
  }
  function parse(text) { return split(text).map(one).filter(Boolean).slice(0, 20); }
  var api = { parse: parse, split: split };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.DS_PASTE = api;
})(typeof window !== 'undefined' ? window : this);
