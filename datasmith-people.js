/* 함께 쓰는 사람 줄 — 가계부(공간 구성원 · 연결된 사람) · 다이어리(공동 보호자) 공통(2026-11-23 대표 「가계부 · 다이어리 공통 기능 묶기」).
   동그라미(이름 첫 글자) · 이름 · 딱지 · 한 줄 설명을 같은 모양으로. 색은 공통 토큰만(--u-*, 없으면 서비스 토큰).
   DS_PEOPLE.row({ name, me, tag, tone: 'ok'|'acc'|'mid', sub, right(끝에 붙일 단추 html) }) */
(function () {
  if (window.DS_PEOPLE) return;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function css() {
    if (document.getElementById('dsp-css')) return; var s = document.createElement('style'); s.id = 'dsp-css';
    s.textContent = '.dsp-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--u-hair,var(--line,rgba(0,0,0,.08)))}.dsp-row:first-child,:not(.dsp-row)+.dsp-row{border-top:0}'
      + '.dsp-av{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:800;background:var(--sp-soft,var(--u-soft,var(--soft,#eee)));color:var(--sp,var(--u-acc,var(--acc,#333)))}'
      + '.dsp-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.dsp-t b{font-size:15px;font-weight:700;overflow-wrap:anywhere}.dsp-t small{font-size:13px;color:var(--u-mid,var(--ink-3,#777));overflow-wrap:anywhere}'
      + '.dsp-tag{flex:none;font-size:12px;font-weight:700;border-radius:999px;padding:3px 9px;background:var(--u-hair,rgba(0,0,0,.06));color:var(--u-ink2,var(--ink-2,#444))}'
      + '.dsp-tag.ok{background:var(--u-ok-soft,rgba(46,125,80,.12));color:var(--u-ok,#2e7d50)}.dsp-tag.acc{background:var(--sp-soft,var(--u-soft,rgba(0,0,0,.06)));color:var(--sp,var(--u-acc,#333))}';
    (document.head || document.documentElement).appendChild(s);
  }
  function row(o) {
    css(); var n = String(o.name || '?');
    return '<div class="dsp-row"><span class="dsp-av" aria-hidden="true">' + esc(n.trim().charAt(0).toUpperCase() || '?') + '</span><span class="dsp-t"><b>' + esc(n) + (o.me ? ' (나)' : '') + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span>' + (o.tag ? '<span class="dsp-tag' + (o.tone ? ' ' + esc(o.tone) : '') + '">' + esc(o.tag) + '</span>' : '') + (o.right || '') + '</div>';
  }
  window.DS_PEOPLE = { row: row, esc: esc };
})();
