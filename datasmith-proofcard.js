/* 내 접종 기록 모아 보기(본인 참고용 — 2026-11-25 대표 「제출용이 아니라 본인 참고용임을 강조」) — 예전 이름 「보여 주기」 카드(2026-11-25 대표 「식당 등에서 접종 기록을 보여 달라 할 때 조작될 수 있다 — 보완」)
   가록은 직접 입력한 기록이 사실인지 확인하지 않습니다. 대신 보는 사람이 믿을 만한지 판단할 근거를 함께 보여 줍니다.
   · 맨 위에 늘 「보호자가 직접 입력한 기록 · 가록이 확인한 증명서가 아님」 안내 + 지금 시각(초 단위 — 예전 화면 재사용 방지)
   · 목록은 이름 · 날짜만, 누르면 상세(입력한 날짜 · 병원, 기록한 날, 수정 횟수(이 기기 기준), 보호자가 첨부한 사진)
   DS_PROOF.open({ who, sub, photo, color, rows: [{ name, dose, date, place, photo, recAt(ms), edits }], foot, link: [href, label] })
   읽기만 합니다. 저장 · 서버 전송 없음. */
(function () {
  if (window.DS_PROOF) return;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dot(d) { return String(d || '').slice(0, 10).replace(/-/g, '.'); }
  var css = '#dsp{position:fixed;inset:0;z-index:2147483000;background:var(--u-bg,#F3EEE3);overflow:auto;-webkit-overflow-scrolling:touch;color:var(--u-ink,#1F1B16);font-family:"Pretendard Variable",Pretendard,system-ui,sans-serif}'
    + '#dsp .nb{position:sticky;top:0;z-index:2;background:#FFF4D6;color:#5C4300;border-bottom:1px solid #EBD9A5;padding:calc(10px + env(safe-area-inset-top)) 16px 10px;display:flex;align-items:flex-start;gap:10px}'
    + '#dsp .nb .ic{flex:none;width:28px;height:28px;border-radius:50%;background:#E8B93A;color:#3D2C00;display:grid;place-items:center;font-weight:900}'
    + '#dsp .nb .t{flex:1;min-width:0;font-size:13.5px;line-height:1.5}#dsp .nb .t b{display:block;font-size:14.5px}#dsp .nb .t small{font-size:12px;opacity:.85;font-variant-numeric:tabular-nums}'
    + '#dsp .x{flex:none;width:40px;height:40px;border-radius:50%;border:1px solid rgba(92,67,0,.3);background:#fff;font-size:17px;cursor:pointer;color:inherit}'
    + '#dsp .in{max-width:520px;margin:0 auto;padding:14px 16px calc(28px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}'
    + '#dsp .pf{display:flex;align-items:center;gap:12px;padding:2px}#dsp .av{width:48px;height:48px;border-radius:15px;background:var(--u-surf);border:1px solid var(--u-hair);overflow:hidden;flex:none;display:grid;place-items:center;font-weight:800;font-size:19px}#dsp .av img{width:100%;height:100%;object-fit:cover}'
    + '#dsp .pf b{display:block;font-size:18px}#dsp .pf small{font-size:12.5px;color:var(--u-mid,#6B6359)}'
    + '#dsp .card{background:var(--u-surf,#FBF8F2);border:1px solid var(--u-hair,rgba(31,27,22,.1));border-radius:18px;padding:4px 14px}'
    + '#dsp .r{all:unset;box-sizing:border-box;cursor:pointer;width:100%;display:flex;gap:10px;align-items:center;padding:12px 0;border-top:1px solid var(--u-hair,rgba(31,27,22,.1))}#dsp .r:first-child{border-top:0}'
    + '#dsp .r .tx{flex:1;min-width:0}#dsp .r .tx b{font-size:15px}#dsp .r .tx small{display:block;font-size:12.5px;color:var(--u-mid,#6B6359);margin-top:2px}#dsp .r .go{color:var(--u-mid);font-size:18px}'
    + '#dsp .r:focus-visible{outline:2px solid var(--u-ink);outline-offset:2px;border-radius:8px}'
    + '#dsp .dt{display:flex;flex-direction:column;gap:10px}#dsp .dt .back{all:unset;cursor:pointer;font-size:14px;font-weight:800;color:var(--u-ink2);padding:6px 2px}'
    + '#dsp .kv{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;font-size:14px}#dsp .kv span{color:var(--u-mid)}#dsp .kv b{font-weight:700;word-break:keep-all}'
    + '#dsp .dt img{width:100%;border-radius:14px;border:1px solid var(--u-hair)}'
    + '#dsp .ft{font-size:12.5px;line-height:1.6;color:var(--u-mid,#6B6359);padding:2px 4px}#dsp .lk{align-self:flex-start;font-size:13.5px;font-weight:800;color:var(--u-ink2);text-decoration:underline;text-underline-offset:3px}';
  var tick = 0;
  function close() { clearInterval(tick); var w = document.getElementById('dsp'); if (w) w.remove(); document.documentElement.style.overflow = ''; }
  /* 2026-11-25 대표 「보여 주면 상대방이 그대로 믿을 것 같다 — 보수적으로」: 공식 증명서처럼 보이는 색 띠 · 강조를 빼고,
     맨 위에 늘 「직접 입력한 기록」 안내를 고정, 목록은 누르면 상세가 열리게 합니다 */
  function open(o) {
    if (!document.getElementById('dsp-css')) { var s = document.createElement('style'); s.id = 'dsp-css'; s.textContent = css; document.head.appendChild(s); }
    close();
    var rows = (o.rows || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var w = document.createElement('div'); w.id = 'dsp'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', '내 접종 기록 모아 보기(본인 기록용)');
    var list = function () { return '<div class="pf"><span class="av">' + (o.photo ? '<img src="' + esc(o.photo) + '" alt="">' : esc(String(o.who || '').slice(0, 1))) + '</span><span><b>' + esc(o.who || '') + '</b><small>' + esc(o.sub || '') + '</small></span></div>'
      + '<div class="card">' + (rows.length ? rows.map(function (r, i) { return '<button type="button" class="r" data-dsp-i="' + i + '"><span class="tx"><b>' + esc(r.name) + (r.dose ? ' · ' + esc(r.dose) + '차' : '') + '</b><small>' + dot(r.date) + (r.place ? ' · ' + esc(r.place) : '') + '</small></span><span class="go" aria-hidden="true">›</span></button>'; }).join('')
        : '<div class="r" style="cursor:default"><span class="tx"><b>아직 접종 기록이 없습니다</b></span></div>') + '</div>'
      + '<p class="ft">항목을 누르면 상세 내용을 볼 수 있습니다. ' + esc(o.foot || '') + '</p>' + (o.link ? '<a class="lk" href="' + esc(o.link[0]) + '" target="_blank" rel="noopener">' + esc(o.link[1]) + ' ›</a>' : ''); };
    var detail = function (r) {
      var late = r.recAt && r.date ? Math.round((r.recAt - new Date(r.date + 'T12:00:00').getTime()) / 864e5) : null;
      return '<div class="dt"><button type="button" class="back" data-dsp-back="1">‹ 목록으로</button><div class="card" style="padding:14px"><div class="kv">'
        + '<span>접종</span><b>' + esc(r.name) + (r.dose ? ' · ' + esc(r.dose) + '차' : '') + '</b>'
        + '<span>접종일(입력)</span><b>' + dot(r.date) + '</b>'
        + (r.place ? '<span>병원(입력)</span><b>' + esc(r.place) + '</b>' : '')
        + (r.recAt ? '<span>기록한 날</span><b>' + dot(new Date(r.recAt).toISOString()) + (late != null && late > 14 ? ' (접종일 ' + late + '일 뒤)' : '') + '</b>' : '')
        + '<span>수정</span><b>' + (r.edits > 0 ? r.edits + '회' : '없음') + ' (이 기기 기준)</b>'
        + (r.note ? '<span>메모</span><b>' + esc(r.note) + '</b>' : '')
        + '<span>첨부한 증명서</span><b>' + (r.photo ? '있음(보호자가 첨부)' : '없음') + '</b></div></div>'
        + (r.photo ? '<img src="' + esc(r.photo) + '" alt="' + esc(r.name) + ' 증명서 사진(보호자가 첨부)">' : '')
        + '<p class="ft">위 내용은 보호자가 직접 입력하거나 첨부한 본인 기록용입니다. 첨부한 사진도 보호자가 올린 것이며 가록이 확인하지 않습니다. 이 기록을 사실과 다르게 고치거나 다른 사람을 속이는 데 쓰면 법적 책임이 따를 수 있습니다.</p></div>'; };
    w.innerHTML = '<div class="nb" role="note"><span class="ic" aria-hidden="true">!</span><span class="t"><b>본인 기록용입니다 · 증명서가 아닙니다</b>보호자가 직접 입력한 기록이며, 가록이 사실 여부를 확인하지 않습니다. 증명이 필요하면 접종한 병원에서 증명서를 받으시길 바랍니다.</span><button type="button" class="x" data-dsp-x="1" aria-label="닫기">✕</button></div><div class="in" id="dspIn">' + list() + '</div>';
    document.body.appendChild(w); document.documentElement.style.overflow = 'hidden';
    w.addEventListener('click', function (e) {
      if (e.target.closest('[data-dsp-x]')) return close();
      var IN = w.querySelector('#dspIn');
      if (e.target.closest('[data-dsp-back]')) { IN.innerHTML = list(); w.scrollTop = 0; return; }
      var it = e.target.closest('[data-dsp-i]'); if (it) { IN.innerHTML = detail(rows[+it.getAttribute('data-dsp-i')]); w.scrollTop = 0; }
    });
    var x = w.querySelector('.x'); if (x) x.focus();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.getElementById('dsp')) close(); });
  window.DS_PROOF = { open: open, close: close };
})();
