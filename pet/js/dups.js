/* 돌봄 · 중복으로 보이는 기록 묻기(2026-11-29 대표 「중복된 기록이 생기면 메시지를 띄워 하나만 남길지 · 그대로 둘지 선택」 — 가계부 dupSame 과 같은 규칙)
   · 함께 쓰는 보호자와 같은 일을 각자 기록했거나, 같은 기록이 두 번 저장됐을 때만 묻습니다. 저절로 지우지 않습니다.
   · 같은 종류 안에서: ① 내용이 완전히 같은 두 줄 ② 기록한 사람이 다르고 시각이 10분 안(시각이 없는 몸무게 · 접종 · 그루밍은 같은 날 · 같은 값).
   · 「하나만 남기기」는 두 번 눌러야 하고, 뺀 기록은 휴지통(js/trash.js)에 30일. 「그대로 두기」는 이 기기에서 다시 묻지 않습니다. 창은 하루에 한 번.
   · 투약 기록은 실제로 두 번 먹였을 수 있어 묻지 않고, 병원 기록은 불러오기 화면의 중복 확인을 그대로 씁니다. */
window.PetDups = (function () {
  'use strict';
  var KN = { logs: '급여', walks: '산책', acts: '외부 활동', poops: '대변', pees: '소변', weights: '몸무게', waters: '물', behaviors: '행동', grooms: '그루밍', vax: '접종', trains: '훈련' };
  var DAYONLY = { weights: function (x) { return 'kg' + x.kg; }, vax: function (x) { return String(x.key || x.name || ''); }, grooms: function (x) { return String(x.kind || x.type || x.name || ''); } };
  var NEAR = 10 * 60000, SPAN = 60 * 864e5, timer = null;
  function acc() { try { return (S && S.accountId) || ''; } catch (e) { return ''; } }
  function me() { try { return hhMe(); } catch (e) { return ''; } }
  function ls(k, d) { try { return JSON.parse(localStorage.getItem(k) || 'null') || d; } catch (e) { return d; } }
  function tOf(x) { var v = x.ts || x.start || x.at || ''; if (!v || String(v).length <= 10) return null; var t = new Date(v).getTime(); return isFinite(t) ? t : null; }
  function dayOf(x) { if (x.date) return String(x.date).slice(0, 10); var t = tOf(x); if (t == null) return ''; var d = new Date(t); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function sig(x) { var r = {}; Object.keys(x || {}).sort().forEach(function (k) { if (k !== 'id' && k !== '_u' && k !== '_by' && k !== 'photo' && k !== 'photos') r[k] = x[k]; }); return JSON.stringify(r); }
  function mine(x) { var m = me(); return !x._by || (m && x._by === m); }
  function pairs() {
    var out = [], ign = ls('pet.dupign.' + acc(), {}), lim = Date.now() - SPAN;
    Object.keys(KN).forEach(function (k) {
      var L = (Array.isArray(S[k]) ? S[k] : []).filter(function (x) { if (!x || !x.id) return false; var t = tOf(x), d = dayOf(x); if (!d) return false; return (t != null ? t : new Date(d + 'T12:00:00').getTime()) > lim; });
      var used = {};
      for (var i = 0; i < L.length; i++) for (var j = i + 1; j < L.length; j++) {
        var a = L[i], b = L[j]; if (used[a.id] || used[b.id]) continue;
        var key = k + ':' + [a.id, b.id].sort().join('|'); if (ign[key]) continue;
        var same = sig(a) === sig(b), other = (a._by || b._by) && (a._by || '') !== (b._by || ''), ta = tOf(a), tb = tOf(b), hit = same;
        if (!hit && other) {
          if (ta != null && tb != null) hit = Math.abs(ta - tb) <= NEAR;
          else if (ta == null && tb == null && DAYONLY[k]) hit = dayOf(a) === dayOf(b) && DAYONLY[k](a) === DAYONLY[k](b);
        }
        if (!hit) continue;
        /* a = 남는 줄, b = 빼는 줄: 한쪽만 내 기록이면 내 기록을, 아니면 나중에 남긴 것을 뺌 */
        var swap = (mine(a) && !mine(b)) || (mine(a) === mine(b) && (a._u || 0) > (b._u || 0));
        used[a.id] = used[b.id] = 1; out.push({ k: k, key: key, a: swap ? b : a, b: swap ? a : b });
      }
    });
    return out;
  }
  function when(x) { var t = tOf(x), d = dayOf(x).split('-'); var s = d.length === 3 ? (+d[1]) + '월 ' + (+d[2]) + '일' : ''; if (t != null) { var h = new Date(t); s += ' ' + ('0' + h.getHours()).slice(-2) + ':' + ('0' + h.getMinutes()).slice(-2); } return s; }
  function what(k, x) { var v = k === 'weights' ? (x.kg != null ? x.kg + 'kg' : '') : k === 'walks' ? ((x.durationMin || x.min || x.mins) ? (x.durationMin || x.min || x.mins) + '분' : '') : String(x.name || x.title || x.kind || x.type || x.skillName || x.memo || x.note || ''); return String(v || '').slice(0, 24); }
  function line(k, x, tag, dim) {
    return '<span class="pdu-l' + (dim ? ' dim' : '') + '"><span class="pdu-tag' + (dim ? ' off' : '') + '">' + tag + '</span><span class="pdu-t"><b>' + esc(KN[k]) + (what(k, x) ? ' · ' + esc(what(k, x)) : '') + '</b><small>' + esc(when(x)) + ' · ' + (mine(x) ? '내 기록' : '다른 보호자 기록') + '</small></span></span>';
  }
  function css() {
    if (document.getElementById('pdu-css')) return; var s = document.createElement('style'); s.id = 'pdu-css';
    s.textContent = '.pdu-list{display:flex;flex-direction:column;gap:10px}.pdu-row{border:1px solid var(--line,var(--u-hair2,#e6ded2));border-radius:16px;padding:12px;display:flex;flex-direction:column;gap:8px;min-width:0}'
      + '.pdu-l{display:flex;gap:8px;align-items:center;min-width:0}.pdu-l.dim{opacity:.72}.pdu-tag{flex:none;font-size:12.5px;font-weight:800;border-radius:6px;padding:3px 8px;background:var(--u-soft,#f3e7e2);color:var(--u-acc,#A8432F);white-space:nowrap}.pdu-tag.off{background:var(--u-bg,#f4efe6);color:var(--u-mid,#77706a)}'
      + '.pdu-t{display:flex;flex-direction:column;min-width:0}.pdu-t b{font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pdu-t small{font-size:12.5px;color:var(--u-mid,#77706a)}'
      + '.pdu-btn{display:flex;gap:6px;justify-content:flex-end;flex-wrap:wrap}.pdu-btn .btn{min-height:44px}';
    document.head.appendChild(s);
  }
  function open() {
    var L = pairs(); if (!L.length) { if (document.getElementById('pduBox')) closeModal(true); return; }
    css();
    openModal('<div class="m-head"><div><h3>중복으로 보이는 기록 ' + L.length + '건</h3><div class="s">' + esc((S.pet && S.pet.name) || '') + '</div></div><button class="icon-btn x" data-act="close-modal" aria-label="닫기">✕</button></div><div class="m-body" id="pduBox">'
      + '<p class="tiny muted" style="margin:0 0 10px">같은 기록이 두 번 남은 것으로 보입니다. 하나만 남길지, 그대로 둘지 골라 주시길 바랍니다. 뺀 기록은 휴지통에서 30일 동안 복원할 수 있습니다.</p>'
      + '<div class="pdu-list">' + L.slice(0, 6).map(function (p) {
        return '<div class="pdu-row" data-pdurow="' + esc(p.key) + '">' + line(p.k, p.a, '남김') + line(p.k, p.b, '뺄 기록', 1)
          + '<div class="pdu-btn"><button type="button" class="btn btn-line btn-sm" data-pdu="keep" data-k="' + esc(p.key) + '">그대로 두기</button><button type="button" class="btn btn-line btn-sm" data-pdu="one" data-k="' + esc(p.key) + '">하나만 남기기</button></div></div>'; }).join('') + '</div></div>', true);
  }
  function keep(key) { var ig = ls('pet.dupign.' + acc(), {}); ig[key] = 1; try { localStorage.setItem('pet.dupign.' + acc(), JSON.stringify(ig)); } catch (e) {} open(); toast('그대로 두었습니다. 다시 묻지 않습니다'); }
  function one(btn) {
    var key = btn.getAttribute('data-k'), p = pairs().filter(function (x) { return x.key === key; })[0]; if (!p) return;
    if (btn.getAttribute('data-armed') !== '1') { btn.setAttribute('data-armed', '1'); btn.textContent = '한 번 더 누르면 하나만 남깁니다'; return; }
    S[p.k] = (S[p.k] || []).filter(function (x) { return !(x && x.id === p.b.id); });
    if (p.k === 'logs') { try { addLogTombstones([p.b]); } catch (e) {} }
    if (typeof window.save === 'function') window.save();
    render(); open(); toast('하나만 남겼습니다. 휴지통에서 되살릴 수 있습니다');
  }
  function ask() {
    try {
      if (!acc() || window.top !== window || !S.pet) return;
      var m = document.getElementById('modal'), sh = document.getElementById('sheet');
      if ((m && m.classList.contains('on')) || (sh && /\bon\b/.test(sh.className)) || document.querySelector('.ds-help-intro,#ds-help-intro,#ds-load,#t1-ov,.t1-ov,#ds-acsh,.dsv-ov')) return;
      var L = pairs(); if (!L.length) return;
      var sg = dayOf({ ts: new Date().toISOString() }) + '|' + (S.activePetId || ''), ak = 'pet.dupask.' + acc();
      if (localStorage.getItem(ak) === sg) return;
      localStorage.setItem(ak, sg); open();
    } catch (e) {}
  }
  function later() { clearTimeout(timer); timer = setTimeout(ask, 3200); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-pdu]'); if (!t) return;
    if (t.getAttribute('data-pdu') === 'keep') keep(t.getAttribute('data-k')); else one(t);
  });
  return { pairs: pairs, open: open, ask: ask, later: later };
})();
