/* Pet · 급여-증상 연관 분석 (오늘 하루 + 최근 45일 성분별 비교)
   - 급여 기록(S.logs: 사료·간식·수제 등, 섞어 먹이면 각각 기록)의 성분과, 행동 기록(S.behaviors: 긁기·핥기·구토 등)의 시각을 겹쳐 봐요.
   - 급여 뒤 30분~12시간 안에 증상이 있었는지를 성분마다 세고, 전체 평균과 비교해요. 기기에서 계산하는 참고용 수치이고 진단이 아니에요.
   - 데이터가 많을수록 정확해져요: 증상·급여 기록 수에 따라 「참고 수준 / 어느 정도 / 비교적 믿을 만함」을 같이 보여 줘요. */
(function () {
  var H = 36e5, DAY = 864e5, WMIN = 0.5, WMAX = 12, SPAN = 45;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(t) { var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function label(k) { return (typeof ALLERGENS !== 'undefined' && ALLERGENS[k] && ALLERGENS[k].label) || k; }
  function sym() {
    return (S.behaviors || []).map(function (e) { return { id: e.id, t: new Date(e.ts).getTime(), kind: e.kind || '증상', parts: e.parts || [] }; })
      .filter(function (e) { return isFinite(e.t); }).sort(function (a, b) { return a.t - b.t; });
  }
  function feeds() { try { return window.PetBehavior ? PetBehavior._foods() : []; } catch (e) { return []; } }
  function inWin(f, s) { var h = (s.t - f.t) / H; return h >= WMIN && h <= WMAX; }

  function compute() {
    var now = Date.now(), from = now - SPAN * DAY, sy = sym().filter(function (s) { return s.t >= from; }), fd = feeds().filter(function (f) { return f.t >= from; });
    var matured = fd.filter(function (f) { return now - f.t >= WMAX * H; });
    var hits = 0, per = {};
    matured.forEach(function (f) {
      var inw = sy.filter(function (s) { return inWin(f, s); }), hit = inw.length > 0;
      if (hit) hits++;
      f.keys.forEach(function (k) {
        var p = per[k] = per[k] || { n: 0, hit: 0, ids: {}, foods: {} };
        p.n++; if (hit) p.hit++;
        inw.forEach(function (s) { p.ids[s.id || s.t] = 1; });
        p.foods[f.name] = (p.foods[f.name] || 0) + 1;
      });
    });
    var base = matured.length ? hits / matured.length : 0;
    var rows = Object.keys(per).map(function (k) {
      var p = per[k], rate = (p.hit + 2 * base) / (p.n + 2);
      return { key: k, label: label(k), n: p.n, hit: p.hit, sy: Object.keys(p.ids).length, rate: rate, lift: rate - base, foods: Object.keys(p.foods).sort(function (a, b) { return p.foods[b] - p.foods[a]; }).slice(0, 2) };
    }).filter(function (r) { return r.n >= 2; }).sort(function (a, b) { return b.rate - a.rate || b.n - a.n; });
    var days = {}; sy.forEach(function (s) { days[dk(s.t)] = 1; }); fd.forEach(function (f) { days[dk(f.t)] = 1; });
    var nd = Object.keys(days).length, ns = sy.length, nf = fd.length;
    var level = (ns >= 10 && nf >= 40 && nd >= 14) ? 2 : (ns >= 5 && nf >= 20 && nd >= 7) ? 1 : 0;
    return { rows: rows, base: base, ns: ns, nf: nf, nd: nd, nm: matured.length, level: level };
  }
  function today() {
    var td = dk(Date.now()), sy = sym().filter(function (s) { return dk(s.t) === td; }), fd = feeds().filter(function (f) { return dk(f.t) === td; });
    var allF = feeds(), cnt = {};
    sy.forEach(function (s) {
      var seen = {};
      allF.forEach(function (f) { if (inWin(f, s)) f.keys.forEach(function (k) { seen[k] = 1; }); });
      Object.keys(seen).forEach(function (k) { cnt[k] = (cnt[k] || 0) + 1; });
    });
    var top = Object.keys(cnt).map(function (k) { return { key: k, label: label(k), c: cnt[k] }; }).sort(function (a, b) { return b.c - a.c; });
    var tl = fd.map(function (f) { return { t: f.t, txt: '급여 · ' + f.name + (f.keys.length ? ' (' + f.keys.slice(0, 3).map(label).join('·') + ')' : ''), sy: false }; })
      .concat(sy.map(function (s) { return { t: s.t, txt: s.kind + (s.parts.length ? ' (' + s.parts.join('·') + ')' : ''), sy: true }; })).sort(function (a, b) { return a.t - b.t; });
    return { ns: sy.length, nf: fd.length, top: top, tl: tl };
  }
  function bar(pct, c) { return '<div style="height:6px;border-radius:3px;background:var(--line,#e6e8e6);overflow:hidden"><div style="height:100%;width:' + Math.max(3, Math.round(pct)) + '%;background:' + c + '"></div></div>'; }

  function card() {
    var T = today(), C = compute();
    var h = '<div class="sec-head"><h2>급여 · 증상 연관 분석</h2><span class="rule"></span></div><div class="card" style="padding:16px 18px">';
    if (!feeds().length || !sym().length) {
      return h + '<div class="empty" style="padding:14px"><p style="line-height:1.65">급여 기록(사료·간식·수제, 섞어 먹이면 각각 기록)과 행동 기록(긁기·핥기·구토 등)이 함께 쌓이면, 어떤 성분을 먹은 뒤 증상이 많았는지 자동으로 비교해 보여 드려요.<br>기록이 많을수록 분석이 더 정확해져요.</p></div>' + note(C) + '</div>';
    }
    h += '<div style="font-size:14px;font-weight:600;letter-spacing:-.02em">오늘 하루</div>';
    h += '<div class="tiny muted" style="margin:4px 0 8px">급여 ' + T.nf + '회 · 증상 ' + T.ns + '건</div>';
    if (T.ns && T.top.length) {
      var mx = T.top[0].c;
      h += '<p style="margin:0 0 8px;font-size:13px;line-height:1.65">오늘 증상 ' + T.ns + '건 앞 12시간 안에 가장 많이 겹친 성분은 <b>' + esc(T.top[0].label) + '</b>(' + T.top[0].c + '건)이에요.</p>';
      h += T.top.slice(0, 4).map(function (x) { return '<div style="margin:6px 0"><div style="display:flex;justify-content:space-between;font-size:12.5px"><span>' + esc(x.label) + '</span><b>증상 ' + x.c + '건과 겹침</b></div>' + bar(x.c / Math.max(1, T.ns) * 100, x.c === mx ? 'var(--signal,#d4472a)' : '#C2600F') + '</div>'; }).join('');
    } else if (T.ns) {
      h += '<p style="margin:0 0 8px;font-size:13px;line-height:1.65">오늘 증상 앞 12시간 안에 성분이 확인된 급여 기록이 없어요. 급여 기록에 성분을 넣어 주면 비교할 수 있어요.</p>';
    } else {
      h += '<p style="margin:0 0 8px;font-size:13px;line-height:1.65">오늘은 아직 기록된 증상이 없어요.</p>';
    }
    if (T.tl.length) h += '<div style="margin-top:8px;border-top:1px solid var(--line,#e6e8e6);padding-top:8px">' + T.tl.slice(-10).map(function (e) { return '<div style="font-size:12px;margin:3px 0;' + (e.sy ? 'color:var(--signal,#d4472a);font-weight:600' : 'color:var(--muted,#6b6f6b)') + '">' + clock(e.t) + ' · ' + esc(e.txt) + '</div>'; }).join('') + '</div>';

    h += '<div style="font-size:14px;font-weight:600;letter-spacing:-.02em;margin-top:18px;padding-top:14px;border-top:1px solid var(--line,#e6e8e6)">최근 ' + SPAN + '일 성분별 비교</div>';
    if (!C.rows.length) {
      h += '<p style="margin:8px 0;font-size:13px;line-height:1.65">같은 성분이 든 급여가 2번 이상, 그리고 12시간이 지난 기록이 쌓이면 성분별로 비교해 드려요.</p>';
    } else {
      h += '<div class="tiny muted" style="margin:4px 0 8px">성분이 든 급여 뒤 12시간 안에 증상이 있었던 비율 (전체 평균 ' + Math.round(C.base * 100) + '%)</div>';
      h += C.rows.slice(0, 6).map(function (r) {
        var pc = Math.round(r.rate * 100), col = r.lift >= 0.15 ? 'var(--signal,#d4472a)' : r.lift >= 0.05 ? '#C2600F' : 'var(--ok,#2f8f5f)';
        return '<div style="margin:8px 0"><div style="display:flex;justify-content:space-between;gap:8px;font-size:12.5px"><span>' + esc(r.label) + ' <span class="muted">· ' + esc(r.foods.join(', ')) + '</span></span><b>' + pc + '%</b></div>' + bar(pc, col) + '<div class="tiny muted" style="margin-top:2px">급여 ' + r.n + '회 중 ' + r.hit + '회 뒤 증상 · 증상 ' + r.sy + '건</div></div>';
      }).join('');
      var top = C.rows[0];
      if (C.level >= 1 && top.lift >= 0.15) h += '<div class="alert" style="margin:12px 0 0"><span class="ai">i</span><div><b>' + esc(top.label) + '</b>을(를) 먹은 뒤에 증상이 더 자주 나타났어요. 그 성분이 없는 사료·간식으로 2주 정도 바꿔 비교해 보세요.</div></div>';
      if (C.base >= 0.85) h += '<p class="tiny muted" style="margin-top:8px;line-height:1.6">거의 모든 급여 뒤에 증상이 기록돼서 성분을 구분하기 어려워요. 증상이 없던 날의 급여도 함께 쌓아 주세요.</p>';
    }
    return h + note(C) + '</div>';
  }
  function note(C) {
    var L = ['데이터가 아직 적어서 참고용으로만 봐 주세요', '어느 정도 쌓였어요 — 더 쌓일수록 정확해져요', '충분히 쌓여서 비교적 믿고 볼 수 있어요'][C.level];
    return '<div style="margin-top:14px;padding:10px 12px;border-radius:8px;background:var(--panel,rgba(127,127,127,.08));font-size:12px;line-height:1.65"><b>기록이 많을수록 분석 결과가 더 정확해져요.</b><br>' + L +
      '<div class="tiny muted" style="margin-top:4px">지금까지 ' + SPAN + '일간 증상 ' + C.ns + '건(목표 10건) · 급여 ' + C.nf + '회(목표 40회) · 기록한 날 ' + C.nd + '일(목표 14일)</div>' +
      '<div class="tiny muted" style="margin-top:4px">같은 성분을 먹은 날과 안 먹은 날이 골고루 있고, 사료·간식 조합이 다양할수록 구분이 잘 돼요. 함께 먹은 성분은 따로 가리기 어려워요.</div></div>' +
      '<p class="tiny muted" style="margin-top:10px;line-height:1.55">참고용 비교이고 진단이 아니에요. 벼룩·환경·피부 질환 등 다른 원인은 반영되지 않아요. 증상이 심하거나 반복되면 수의사와 상담하세요.</p>';
  }
  window.PetCorrelate = { card: card, _compute: compute, _today: today };
})();
