/* 돌봄 · 휴지통(2026-11-26 대표 「지운 내역 30일 뒤에 삭제」 — 가계부 휴지통과 같은 규칙)
   · 지운 기록의 사본을 이 기기에만 30일 보관합니다(localStorage, 계정마다 따로). 서버에는 남기지 않습니다(처리방침 「삭제하면 바로 지움」 그대로).
   · 30일이 지난 사본은 이 기기에서 저절로 지웁니다(화면을 열 때마다 정리).
   · 「복원」은 이용자가 누를 때만 — 지우기 전 그대로 그 반려동물의 기록에 다시 넣고 저장합니다. 비우기는 두 번 눌러야 합니다.
   · 기록을 지우는 길(목록 · 일괄 관리 · 산책 · 그루밍 …)은 모두 app.js hhStamp 한 곳을 지나므로, 지우는 화면마다 따로 붙이지 않습니다.
   · 사진처럼 아주 긴 글자(약 20KB 넘음)는 기기 저장 공간을 위해 빼고 보관합니다 — 복원하면 그 사진은 빠질 수 있습니다. */
window.PetTrash = (function () {
  'use strict';
  var DAYS = 30, MAX = 300, BIG = 20000;
  var KN = { logs: '급여', walks: '산책', acts: '외부 활동', poops: '대변', pees: '소변', utests: '소변 검사', vax: '접종', weights: '몸무게', scans: '성분 분석', visits: '병원', waters: '물', behaviors: '행동', meds: '약', medLogs: '투약', grooms: '그루밍', signs: '산책 중 특이사항', checkups: '종합검진', trains: '훈련' };
  var SKIP = { posts: 1 };
  function key() { var a = ''; try { a = (S && S.accountId) || 'guest'; } catch (e) {} return 'pet.trash.' + a; }
  function raw() { try { return JSON.parse(localStorage.getItem(key()) || '[]') || []; } catch (e) { return []; } }
  function write(L) { try { localStorage.setItem(key(), JSON.stringify(L.slice(0, MAX))); } catch (e) { try { localStorage.setItem(key(), JSON.stringify(L.slice(0, 40))); } catch (e2) {} } }
  function list() {
    var L = raw(), lim = Date.now() - DAYS * 864e5, keep = L.filter(function (x) { return x && x.at > lim && x.v; });
    if (keep.length !== L.length) write(keep);   /* 30일 지난 사본은 이 기기에서 지웁니다 */
    return keep;
  }
  function slim(v) { return JSON.parse(JSON.stringify(v, function (k, x) { return typeof x === 'string' && x.length > BIG ? undefined : x; })); }
  function put(rows) {
    var at = Date.now(), L = list();
    rows.forEach(function (r) { if (!r || SKIP[r[0]] || !KN[r[0]]) return; try { L.unshift({ k: r[0], pid: r[1], v: slim(r[2]), at: at }); } catch (e) {} });
    write(L);
  }
  function petName(pid) { try { var p = (S.pets || []).filter(function (x) { return x && x.id === pid; })[0]; return p ? (p.name || '') : ''; } catch (e) { return ''; } }
  function when(v) { var t = v.ts || v.start || v.date || v.day || ''; var d = new Date(String(t).length <= 10 && t ? t + 'T00:00:00' : t); return isFinite(d.getTime()) ? (d.getMonth() + 1) + '월 ' + d.getDate() + '일' : ''; }
  function label(x) { var v = x.v || {}; return String(v.name || v.kind || v.type || v.skillName || v.hospital || v.reason || v.memo || v.note || '').slice(0, 30); }
  function count() { return list().length; }
  function card() {
    var n = count(); if (!n) return '';
    return '<button type="button" class="card ptr-card" data-ptr="open"><span class="ptr-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></span><span class="ptr-t"><b>휴지통</b><small>지운 기록 ' + n + '건 · ' + DAYS + '일 동안 되살릴 수 있습니다</small></span><span aria-hidden="true">›</span></button>';
  }
  function open() {
    css(); var L = list();
    openModal('<div class="m-head"><div><h3>휴지통</h3><div class="s">이 기기에서 지운 기록 · ' + DAYS + '일 보관</div></div><button class="icon-btn x" data-act="close-modal" aria-label="닫기">✕</button></div><div class="m-body">'
      + '<p class="tiny muted" style="margin:0 0 10px">다른 기기에서 지운 기록은 그 기기의 휴지통에 있습니다. 「복원」을 누르면 삭제하기 전 그대로 다시 저장합니다.</p>'
      + (L.length ? '<div class="ptr-list">' + L.map(function (x, i) {
        var left = Math.max(1, Math.ceil((x.at + DAYS * 864e5 - Date.now()) / 864e5)), nm = petName(x.pid);
        return '<div class="ptr-row"><span class="ptr-rt"><b>' + esc(KN[x.k] || '기록') + (label(x) ? ' · ' + esc(label(x)) : '') + '</b><small>' + [nm, when(x.v || {}), left + '일 남음'].filter(Boolean).map(esc).join(' · ') + '</small></span><button type="button" class="btn btn-line btn-sm" data-ptr="back" data-i="' + i + '">복원</button></div>';
      }).join('') + '</div><button type="button" class="btn btn-line" data-ptr="clear" style="width:100%;margin-top:12px;color:#B5473A">휴지통 비우기(이 기기)</button>'
        : '<p class="muted" style="margin:6px 0">비어 있습니다.</p>')
      + '</div>', true);
  }
  function back(i) {
    var L = list(), x = L[i]; if (!x) return;
    var pet = (S.pets || []).filter(function (p) { return p && p.id === x.pid; })[0];
    if (!pet) { toast('그 반려동물 프로필이 없어 복원할 수 없습니다'); return; }
    var arr;
    if (x.pid === S.activePetId) arr = Array.isArray(S[x.k]) ? S[x.k] : (S[x.k] = []);
    else { S.store = S.store || {}; var b = S.store[x.pid] = S.store[x.pid] || {}; arr = Array.isArray(b[x.k]) ? b[x.k] : (b[x.k] = []); }
    if (arr.some(function (r) { return r && r.id === x.v.id; })) { toast('이미 기록에 있습니다'); L.splice(i, 1); write(L); open(); return; }
    var v = JSON.parse(JSON.stringify(x.v)); delete v._u;
    arr.push(v);
    if (x.k === 'logs' && Array.isArray(S.deletedLogKeys)) S.deletedLogKeys = S.deletedLogKeys.filter(function (k) { return k !== v.id; });   /* 지운 표시를 걷어야 다시 보입니다 */
    if (x.k === 'visits' && Array.isArray(S.deletedVisitKeys)) { try { var a = visitKeyOf(v), b2 = 'k:' + visitKey(v); S.deletedVisitKeys = S.deletedVisitKeys.filter(function (k) { return k !== a && k !== b2; }); } catch (e) {} }
    L.splice(i, 1); write(L);
    if (typeof window.save === 'function') window.save();
    render(); open(); toast((KN[x.k] || '기록') + ' 기록을 복원했습니다');
  }
  var ARM = 0;
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-ptr]'); if (!t) return;
    var a = t.getAttribute('data-ptr');
    if (a === 'open') { ARM = 0; return open(); }
    if (a === 'back') return back(+t.getAttribute('data-i'));
    if (a === 'clear') { if (!ARM) { ARM = 1; t.textContent = '한 번 더 누르면 비웁니다 · 되살릴 수 없습니다'; return; } ARM = 0; write([]); try { closeModal(); } catch (er) {} render(); toast('휴지통을 비웠습니다'); }
  });
  var CSS = false;
  function css() {
    if (CSS) return; CSS = true; var s = document.createElement('style');
    s.textContent = '.ptr-card{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;border-radius:18px;background:var(--u-surf,#fff);border:1px solid var(--u-hair,rgba(127,127,127,.18));cursor:pointer;margin-top:10px}.ptr-card:focus-visible{outline:2px solid var(--u-acc,#A8432F)}'
      + '.ptr-ic{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--u-soft,rgba(168,67,47,.1));color:var(--u-acc,#A8432F);flex:none}.ptr-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.ptr-t b{font-size:15px}.ptr-t small{font-size:12.5px;color:var(--u-mid,#6E655B)}'
      + '.ptr-list{display:flex;flex-direction:column}.ptr-row{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--u-hair,rgba(127,127,127,.15))}.ptr-row:first-child{border-top:0}.ptr-rt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.ptr-rt b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ptr-rt small{font-size:12px;color:var(--u-mid,#6E655B)}.ptr-row .btn{flex:none;min-height:40px}';
    document.head.appendChild(s);
  }
  return { put: put, list: list, count: count, card: function () { css(); return card(); }, open: open, DAYS: DAYS };
})();
