/* Business 기존 자료 옮기기 — AI 명령어 만들기 + 결과 JSON 검사(저장은 app.js 가 함).
   · 이 파일은 화면에 보이는 글과 검사 규칙만 담고, 어떤 자료도 외부로 보내지 않습니다. 사용자가 직접 AI 서비스에 자료를 넣고 결과를 붙여 넣습니다. */
(function () {
  'use strict';
  var SCHEMA = 'datasmith-business-migrate-v1', MAX = 5000;
  var KIND = { revenue: 'revenue', cogs: 'cogs', expense: 'expense', '매출': 'revenue', '원가': 'cogs', '운영비': 'expense', '비용': 'expense' };
  var KIND_KO = { revenue: '매출', cogs: '원가', expense: '운영비' };

  function prompt(cats, items, partners) {
    var by = { revenue: [], cogs: [], expense: [] };
    (cats || []).forEach(function (c) { if (!c.archived && by[c.kind]) by[c.kind].push(c.name); });
    function line(k) { return '- ' + KIND_KO[k] + '(' + k + '): ' + (by[k].length ? by[k].join(', ') : '(아직 없음 — 알맞은 이름을 새로 정해도 됩니다)'); }
    var nm = function (a) { return (a || []).filter(function (x) { return !x.archived; }).map(function (x) { return x.name; }).join(', ') || '(아직 없음)'; };
    return [
      '아래 「내 자료」를 Business 옮기기용 JSON으로 바꿔 주시길 바랍니다.',
      '',
      '[출력 형식 — 반드시 이 JSON 하나만 출력하고, 설명·코드블록(```)은 붙이지 마시길 바랍니다. 내 자료에 없는 묶음(배열)은 빼도 됩니다]',
      '{"schema":"' + SCHEMA + '",',
      ' "entries":[{"date":"2026-01-05","kind":"revenue","category":"카드 매출","amount":152000,"memo":"선택"}],',
      ' "items":[{"name":"원두","unit":"kg","min_qty":3,"shelf_days":180}],',
      ' "stock":[{"date":"2026-01-03","item":"원두","kind":"in","qty":10,"unit_cost":28000,"expiry_date":"2026-07-01","memo":"선택"}],',
      ' "fixed_costs":[{"name":"월세","category":"임대료","amount":1200000,"day_of_month":25,"start_date":"2026-01-01","end_date":null,"memo":"선택"}],',
      ' "partners":[{"name":"○○상회","kind":"vendor","memo":"선택"}],',
      ' "bills":[{"direction":"payable","title":"1월 원두 대금","partner":"○○상회","amount":280000,"paid_amount":0,"issue_date":"2026-01-31","due_date":"2026-02-15","memo":"선택"}],',
      ' "skipped":[{"reason":"옮기지 못한 이유"}]}',
      '',
      '[규칙]',
      '1. 날짜는 YYYY-MM-DD. 날짜를 알 수 없는 행은 넣지 말고 skipped에 이유와 함께 적습니다.',
      '2. entries(매출·비용 기록): kind는 revenue(매출) · cogs(원가: 매출에 따라 드는 재료비·외주비·포장비) · expense(운영비: 월세·인건비·광고비·공과금) 중 하나. category는 40자 이내이며 아래 「현재 항목」과 가능하면 똑같이 쓰고, 없으면 알맞은 새 이름을 씁니다.',
      '3. 금액(amount·unit_cost·paid_amount)은 숫자만(쉼표·원 글자·소수점 없이). entries·fixed_costs·bills의 amount는 0보다 커야 합니다. 환불·마이너스는 넣지 말고 skipped에 적습니다.',
      '4. items(재고 품목): name 40자 이내, unit 10자 이내(예: kg, 개, 박스), min_qty(안전재고)·shelf_days(소비기한 일수, 1~3650)는 모르면 생략합니다.',
      '5. stock(입출고): item은 items의 name과 같아야 합니다. kind: in(입고) · use(사용) · waste(폐기) · adjust(실사 조정, 증가는 +, 감소는 −). qty는 in/use/waste는 0보다 커야 합니다. unit_cost는 입고 단가(모르면 생략).',
      '6. fixed_costs(고정비): category는 운영비(expense) 항목 이름. day_of_month는 1~31. start_date는 시작일, 끝나지 않았으면 end_date는 null.',
      '7. partners(거래처): kind는 customer(고객) · vendor(공급처) · both. bills(미수·미지급): direction은 receivable(받을 돈) 또는 payable(줄 돈), partner는 partners의 name(없으면 생략), paid_amount는 이미 받거나 준 금액(amount 이하), due_date는 issue_date 이후여야 합니다.',
      '8. memo는 200자 이내. 사람 이름·전화번호·계좌번호·사업자번호 등 개인정보는 쓰지 마세요(거래처는 상호만).',
      '9. 합계·소계 행은 옮기지 마시길 바랍니다. 묶음마다 최대 ' + MAX + '건이며 넘으면 나눠서 답해 주시길 바랍니다. 확실하지 않은 값은 추측하지 말고 skipped에 적어 주시길 바랍니다.',
      '',
      '[현재 항목]',
      line('revenue'), line('cogs'), line('expense'),
      '[현재 재고 품목] ' + nm(items),
      '[현재 거래처] ' + nm(partners),
      '',
      '[내 자료]',
      '(여기에 엑셀·장부 내용을 붙여 넣으시길 바랍니다. 개인정보는 지우고 넣는 것을 권장합니다.)'
    ].join('\n');
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function validDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if (!m) return false;
    var y = +m[1], mo = +m[2], d = +m[3]; if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1) return false;
    return d <= new Date(y, mo, 0).getDate();
  }
  function extract(text) {
    var t = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b <= a) return null;
    return t.slice(a, b + 1);
  }

  /* 검사: 오류가 있는 행은 빼고, 옮길 수 있는 행만 돌려줍니다 */
  var STK = { in: 1, use: 1, waste: 1, adjust: 1 }, PK = { customer: 1, vendor: 1, both: 1 }, DIR = { receivable: 1, payable: 1 };
  function numv(v) { return typeof v === 'number' ? v : Number(String(v == null ? '' : v).replace(/[,\s원]/g, '')); }
  function parse(text, cats, items, partners) {
    var out = { ok: false, fatal: '', entries: [], items: [], stock: [], fixed: [], partners: [], bills: [], errors: [], notes: [], newCats: [], sum: { revenue: 0, cogs: 0, expense: 0 }, from: '', to: '', skipped: [], total: 0 };
    var raw = extract(text); if (!raw) { out.fatal = 'JSON을 찾지 못했습니다. AI가 준 내용을 통째로 붙여 넣어 주시길 바랍니다.'; return out; }
    var j; try { j = JSON.parse(raw); } catch (e) { out.fatal = 'JSON 형식이 맞지 않습니다. AI에게 「JSON만 다시 출력해 주시길 바랍니다」라고 요청해 보시길 바랍니다.'; return out; }
    if (!j || j.schema !== SCHEMA) { out.fatal = '이 JSON은 Business 옮기기용 형식이 아닙니다. 「AI 명령어 복사」로 받은 명령어로 다시 만들어 주시길 바랍니다.'; return out; }
    var names = ['entries', 'items', 'stock', 'fixed_costs', 'partners', 'bills'], any = false;
    for (var q = 0; q < names.length; q++) { var arr = j[names[q]]; if (arr == null) continue; if (!Array.isArray(arr)) { out.fatal = names[q] + ' 는 목록이어야 합니다.'; return out; } if (arr.length > MAX) { out.fatal = names[q] + ' 가 ' + MAX + '건을 넘어요(지금 ' + arr.length + '건). 나눠서 붙여 넣어 주시길 바랍니다.'; return out; } if (arr.length) any = true; }
    if (!any) { out.fatal = '옮길 내용이 없습니다.'; return out; }
    if (Array.isArray(j.skipped)) out.skipped = j.skipped.slice(0, 20).map(function (x) { return String((x && x.reason) || x || '').slice(0, 120); }).filter(Boolean);
    var have = {}; (cats || []).forEach(function (c) { have[c.kind + '|' + c.name] = 1; });
    var newSet = {};
    function addCat(kind, name) { var key = kind + '|' + name; if (!have[key] && !newSet[key]) { newSet[key] = 1; out.newCats.push({ kind: kind, name: name, fixed: kind === 'expense' }); } }
    function err(tag, i, m) { if (out.errors.length < 200) out.errors.push(tag + ' ' + (i + 1) + '번째: ' + m); }
    function cut(v, n, tag, i) { var m = v == null ? '' : String(v).trim(); if (m.length > n) { m = m.slice(0, n); out.notes.push(tag + ' ' + (i + 1) + '번째: 메모를 ' + n + '자로 줄였습니다'); } return m || null; }
    function span(d) { if (!out.from || d < out.from) out.from = d; if (!out.to || d > out.to) out.to = d; }
    var seen = {};
    (j.entries || []).forEach(function (e, i) {
      if (!e || typeof e !== 'object') return err('기록', i, '형식이 맞지 않습니다');
      var date = String(e.date || '').trim(), kind = KIND[String(e.kind || '').trim()], name = String(e.category || '').trim().replace(/\s+/g, ' '), amt = numv(e.amount);
      if (!validDate(date)) return err('기록', i, '날짜(' + (date || '없음') + ')를 확인해 주시길 바랍니다');
      if (!kind) return err('기록', i, 'kind는 revenue·cogs·expense 중 하나여야 합니다');
      if (!name || name.length > 40) return err('기록', i, '항목 이름은 1~40자여야 합니다');
      if (!isFinite(amt) || amt <= 0) return err('기록', i, '금액은 0보다 커야 합니다');
      if (amt >= 1e12) return err('기록', i, '금액이 너무 큽니다');
      amt = Math.round(amt); var memo = cut(e.memo, 200, '기록', i);
      addCat(kind, name);
      var dk = date + '|' + kind + '|' + name + '|' + amt + '|' + memo; if (seen[dk]) out.notes.push('기록 ' + (i + 1) + '번째: 같은 내용이 위에도 있어요(같이 옮겨집니다)'); seen[dk] = 1;
      out.entries.push({ date: date, kind: kind, name: name, amount: amt, memo: memo }); out.sum[kind] += amt; span(date);
    });
    var iset = {}; (items || []).forEach(function (x) { iset[x.name] = 1; });
    (j.items || []).forEach(function (e, i) {
      if (!e || typeof e !== 'object') return err('품목', i, '형식이 맞지 않습니다');
      var name = String(e.name || '').trim().replace(/\s+/g, ' '), unit = String(e.unit || '개').trim(), mq = e.min_qty == null || e.min_qty === '' ? null : numv(e.min_qty), sd = e.shelf_days == null || e.shelf_days === '' ? null : Math.round(numv(e.shelf_days));
      if (!name || name.length > 40) return err('품목', i, '이름은 1~40자여야 합니다');
      if (!unit || unit.length > 10) return err('품목', i, '단위는 1~10자여야 합니다');
      if (mq != null && (!isFinite(mq) || mq < 0)) return err('품목', i, '안전재고는 0 이상이어야 합니다');
      if (sd != null && (!isFinite(sd) || sd < 1 || sd > 3650)) return err('품목', i, '소비기한 일수는 1~3650이어야 합니다');
      if (out.items.some(function (x) { return x.name === name; })) return out.notes.push('품목 ' + (i + 1) + '번째: 같은 이름이 위에도 있어 한 번만 옮깁니다');
      out.items.push({ name: name, unit: unit, min_qty: mq, shelf_days: sd, exists: !!iset[name] });
    });
    var known = {}; (items || []).forEach(function (x) { known[x.name] = 1; }); out.items.forEach(function (x) { known[x.name] = 1; });
    (j.stock || []).forEach(function (e, i) {
      if (!e || typeof e !== 'object') return err('입출고', i, '형식이 맞지 않습니다');
      var date = String(e.date || '').trim(), kind = String(e.kind || '').trim(), item = String(e.item || '').trim().replace(/\s+/g, ' '), qty = numv(e.qty), uc = e.unit_cost == null || e.unit_cost === '' ? null : numv(e.unit_cost), ex = e.expiry_date ? String(e.expiry_date).trim() : null;
      if (!validDate(date)) return err('입출고', i, '날짜(' + (date || '없음') + ')를 확인해 주시길 바랍니다');
      if (!STK[kind]) return err('입출고', i, 'kind는 in·use·waste·adjust 중 하나여야 합니다');
      if (!known[item]) return err('입출고', i, '품목 「' + (item || '없음') + '」이 items에 없습니다');
      if (!isFinite(qty) || (kind === 'adjust' ? qty === 0 : qty <= 0)) return err('입출고', i, kind === 'adjust' ? '조정 수량은 0이 아니어야 합니다' : '수량은 0보다 커야 합니다');
      if (uc != null && (!isFinite(uc) || uc < 0)) return err('입출고', i, '단가는 0 이상이어야 합니다');
      if (ex && !validDate(ex)) return err('입출고', i, '소비기한(' + ex + ')을 확인해 주시길 바랍니다');
      out.stock.push({ date: date, kind: kind, item: item, qty: Math.round(qty * 1000) / 1000, unit_cost: uc == null ? null : Math.round(uc), expiry: ex || null, memo: cut(e.memo, 200, '입출고', i) }); span(date);
    });
    (j.fixed_costs || []).forEach(function (e, i) {
      if (!e || typeof e !== 'object') return err('고정비', i, '형식이 맞지 않습니다');
      var name = String(e.name || '').trim(), cat = String(e.category || '').trim().replace(/\s+/g, ' '), amt = numv(e.amount), dom = Math.round(numv(e.day_of_month == null ? 1 : e.day_of_month)), sd = String(e.start_date || '').trim(), ed = e.end_date ? String(e.end_date).trim() : null;
      if (!name || name.length > 40) return err('고정비', i, '이름은 1~40자여야 합니다');
      if (!cat || cat.length > 40) return err('고정비', i, '항목 이름은 1~40자여야 합니다');
      if (!isFinite(amt) || amt <= 0 || amt >= 1e12) return err('고정비', i, '금액을 확인해 주시길 바랍니다');
      if (!isFinite(dom) || dom < 1 || dom > 31) return err('고정비', i, '결제일(day_of_month)은 1~31이어야 합니다');
      if (!validDate(sd)) return err('고정비', i, '시작일을 확인해 주시길 바랍니다');
      if (ed && (!validDate(ed) || ed < sd)) return err('고정비', i, '종료일은 시작일 이후여야 합니다');
      addCat('expense', cat); out.fixed.push({ name: name, category: cat, amount: Math.round(amt), day: dom, start: sd, end: ed, memo: cut(e.memo, 200, '고정비', i) });
    });
    var pset = {}; (partners || []).forEach(function (x) { pset[x.name] = 1; });
    (j.partners || []).forEach(function (e, i) {
      if (!e || typeof e !== 'object') return err('거래처', i, '형식이 맞지 않습니다');
      var name = String(e.name || '').trim().replace(/\s+/g, ' '), kind = String(e.kind || 'customer').trim();
      if (!name || name.length > 40) return err('거래처', i, '이름은 1~40자여야 합니다');
      if (!PK[kind]) return err('거래처', i, 'kind는 customer·vendor·both 중 하나여야 합니다');
      if (out.partners.some(function (x) { return x.name === name; })) return out.notes.push('거래처 ' + (i + 1) + '번째: 같은 이름이 위에도 있어 한 번만 옮깁니다');
      out.partners.push({ name: name, kind: kind, memo: cut(e.memo, 200, '거래처', i), exists: !!pset[name] });
    });
    var pk = {}; (partners || []).forEach(function (x) { pk[x.name] = 1; }); out.partners.forEach(function (x) { pk[x.name] = 1; });
    (j.bills || []).forEach(function (e, i) {
      if (!e || typeof e !== 'object') return err('미수·미지급', i, '형식이 맞지 않습니다');
      var dir = String(e.direction || '').trim(), title = String(e.title || '').trim(), pn = e.partner ? String(e.partner).trim().replace(/\s+/g, ' ') : '', amt = numv(e.amount), paid = e.paid_amount == null || e.paid_amount === '' ? 0 : numv(e.paid_amount), isd = String(e.issue_date || '').trim(), dd = String(e.due_date || '').trim();
      if (!DIR[dir]) return err('미수·미지급', i, 'direction은 receivable·payable 중 하나여야 합니다');
      if (!title || title.length > 60) return err('미수·미지급', i, '제목은 1~60자여야 합니다');
      if (!isFinite(amt) || amt <= 0 || amt >= 1e12) return err('미수·미지급', i, '금액을 확인해 주시길 바랍니다');
      if (!isFinite(paid) || paid < 0 || paid > amt) return err('미수·미지급', i, '받은/준 금액은 0 이상, 전체 금액 이하여야 합니다');
      if (!validDate(isd) || !validDate(dd) || dd < isd) return err('미수·미지급', i, '발생일·기한을 확인해 주세요(기한은 발생일 이후)');
      if (pn && !pk[pn]) return err('미수·미지급', i, '거래처 「' + pn + '」이 partners에 없습니다');
      out.bills.push({ direction: dir, title: title, partner: pn || null, amount: Math.round(amt), paid: Math.round(paid), issue: isd, due: dd, memo: cut(e.memo, 200, '미수·미지급', i) });
    });
    out.total = out.entries.length + out.items.length + out.stock.length + out.fixed.length + out.partners.length + out.bills.length;
    out.ok = out.total > 0; if (!out.ok) out.fatal = '옮길 수 있는 내용이 하나도 없습니다. 아래 확인 사항을 AI에게 알려 주시길 바랍니다.';
    out.notes = out.notes.slice(0, 10); return out;
  }

  window.BZ_MIG = { SCHEMA: SCHEMA, MAX: MAX, KIND_KO: KIND_KO, prompt: prompt, parse: parse };
})();
