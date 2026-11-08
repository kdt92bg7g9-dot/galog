/* DATASMITH Business 기존 자료 옮기기 — AI 명령어 만들기 + 결과 JSON 검사(저장은 app.js 가 함).
   · 이 파일은 화면에 보이는 글과 검사 규칙만 담고, 어떤 자료도 외부로 보내지 않습니다. 사용자가 직접 AI 서비스에 자료를 넣고 결과를 붙여 넣습니다. */
(function () {
  'use strict';
  var SCHEMA = 'datasmith-business-migrate-v1', MAX = 5000;
  var KIND = { revenue: 'revenue', cogs: 'cogs', expense: 'expense', '매출': 'revenue', '원가': 'cogs', '운영비': 'expense', '비용': 'expense' };
  var KIND_KO = { revenue: '매출', cogs: '원가', expense: '운영비' };

  function prompt(cats) {
    var by = { revenue: [], cogs: [], expense: [] };
    (cats || []).forEach(function (c) { if (!c.archived && by[c.kind]) by[c.kind].push(c.name); });
    function line(k) { return '- ' + KIND_KO[k] + '(' + k + '): ' + (by[k].length ? by[k].join(', ') : '(아직 없음 — 알맞은 이름을 새로 정해도 됩니다)'); }
    return [
      '아래 「내 자료」를 DATASMITH Business 옮기기용 JSON으로 바꿔 주세요.',
      '',
      '[출력 형식 — 반드시 이 JSON 하나만 출력하고, 설명·코드블록(```)은 붙이지 마세요]',
      '{"schema":"' + SCHEMA + '","entries":[{"date":"2026-01-05","kind":"revenue","category":"카드 매출","amount":152000,"memo":"선택 사항"}],"skipped":[{"reason":"옮기지 못한 이유"}]}',
      '',
      '[규칙]',
      '1. date: YYYY-MM-DD. 날짜를 알 수 없는 행은 entries에 넣지 말고 skipped에 이유와 함께 적습니다.',
      '2. kind: revenue(매출) · cogs(원가: 매출에 따라 드는 재료비·외주비·포장비 등) · expense(운영비: 월세·인건비·광고비·공과금 등) 중 하나.',
      '3. category: 40자 이내. 가능하면 아래 「현재 항목」 이름과 똑같이 쓰고, 맞는 게 없으면 알맞은 새 이름을 씁니다.',
      '4. amount: 0보다 큰 정수(원 단위). 쉼표·원 글자·소수점 없이 숫자만. 환불·마이너스 금액은 entries에 넣지 말고 skipped에 적습니다.',
      '5. memo: 200자 이내(없으면 생략). 사람 이름·전화번호·계좌번호·사업자번호 등 개인정보는 쓰지 마세요.',
      '6. 합계·소계 행은 옮기지 마세요. 한 번에 최대 ' + MAX + '건이며 넘으면 나눠서 답해 주세요.',
      '7. 확실하지 않은 값은 추측하지 말고 skipped에 적어 주세요.',
      '',
      '[현재 항목]',
      line('revenue'), line('cogs'), line('expense'),
      '',
      '[내 자료]',
      '(여기에 엑셀·장부 내용을 붙여 넣으세요. 개인정보는 지우고 넣는 것을 권장합니다.)'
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
  function parse(text, cats) {
    var out = { ok: false, fatal: '', entries: [], errors: [], notes: [], newCats: [], sum: { revenue: 0, cogs: 0, expense: 0 }, from: '', to: '', skipped: [] };
    var raw = extract(text); if (!raw) { out.fatal = 'JSON을 찾지 못했습니다. AI가 준 내용 전체를 그대로 붙여 넣어 주세요.'; return out; }
    var j; try { j = JSON.parse(raw); } catch (e) { out.fatal = 'JSON 형식이 올바르지 않습니다. AI에게 「JSON만 다시 출력해 주세요」라고 요청해 보세요.'; return out; }
    if (!j || j.schema !== SCHEMA) { out.fatal = '이 JSON은 Business 옮기기용 형식이 아닙니다. 「AI 명령어 복사」로 받은 명령어로 다시 만들어 주세요.'; return out; }
    if (!Array.isArray(j.entries) || !j.entries.length) { out.fatal = '옮길 기록(entries)이 없습니다.'; return out; }
    if (j.entries.length > MAX) { out.fatal = '한 번에 ' + MAX + '건까지 옮길 수 있습니다(지금 ' + j.entries.length + '건). 나눠서 붙여 넣어 주세요.'; return out; }
    if (Array.isArray(j.skipped)) out.skipped = j.skipped.slice(0, 20).map(function (x) { return String((x && x.reason) || x || '').slice(0, 120); }).filter(Boolean);
    var have = {}; (cats || []).forEach(function (c) { have[c.kind + '|' + c.name] = 1; });
    var newSet = {}, seen = {};
    j.entries.forEach(function (e, i) {
      var row = i + 1, bad = function (m) { if (out.errors.length < 200) out.errors.push(row + '번째: ' + m); };
      if (!e || typeof e !== 'object') return bad('형식이 올바르지 않아요');
      var date = String(e.date || '').trim(), kind = KIND[String(e.kind || '').trim()], name = String(e.category || '').trim().replace(/\s+/g, ' ');
      var amt = typeof e.amount === 'number' ? e.amount : Number(String(e.amount == null ? '' : e.amount).replace(/[,\s원]/g, ''));
      if (!validDate(date)) return bad('날짜(' + (date || '없음') + ')를 확인해 주세요');
      if (!kind) return bad('kind는 revenue·cogs·expense 중 하나여야 해요');
      if (!name || name.length > 40) return bad('항목 이름은 1~40자여야 해요');
      if (!isFinite(amt) || amt <= 0) return bad('금액은 0보다 커야 해요');
      if (amt >= 1e12) return bad('금액이 너무 커요');
      amt = Math.round(amt);
      var memo = e.memo == null ? '' : String(e.memo).trim(); if (memo.length > 200) { memo = memo.slice(0, 200); out.notes.push(row + '번째: 메모를 200자로 줄였어요'); }
      var key = kind + '|' + name; if (!have[key] && !newSet[key]) { newSet[key] = 1; out.newCats.push({ kind: kind, name: name }); }
      var dk = date + '|' + key + '|' + amt + '|' + memo; if (seen[dk]) out.notes.push(row + '번째: 같은 내용이 위에도 있어요(같이 옮겨집니다)'); seen[dk] = 1;
      out.entries.push({ date: date, kind: kind, name: name, amount: amt, memo: memo || null });
      out.sum[kind] += amt; if (!out.from || date < out.from) out.from = date; if (!out.to || date > out.to) out.to = date;
    });
    if (!out.entries.length) { out.fatal = '옮길 수 있는 기록이 하나도 없습니다. 아래 확인 사항을 AI에게 알려 주세요.'; }
    out.ok = out.entries.length > 0; out.notes = out.notes.slice(0, 10); return out;
  }

  window.BZ_MIG = { SCHEMA: SCHEMA, MAX: MAX, KIND_KO: KIND_KO, prompt: prompt, parse: parse };
})();
