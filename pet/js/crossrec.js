/* 가록 Pet — 한 번 적고 두 곳에 (v3.49.0, 2026-11-16 대표 지시)
   · 산책을 저장하면 「운동에도 걷기로 남기시겠습니까?」 — 남기기를 누르면 운동 기록에 「반려동물 산책」(시간만)을 바로 남깁니다. 되돌리기 가능.
   · 동물병원 내원을 진료비와 함께 새로 저장하면 「가계부에도 지출로 남기시겠습니까?」 — 남기기를 누르면 가계부 지출 칸을 채운 화면을 엽니다. 저장은 가계부에서 이용자가 누릅니다.
   · 그 서비스를 쓸 수 있는 플랜일 때만 묻습니다. 「괜찮습니다」를 세 번 연속 누르면 30일 동안 묻지 않습니다(이 기기에만 기억).
   · 이용자가 누르기 전에는 아무것도 저장하지 않고, Pet 기록은 바꾸지 않습니다. 되돌리기: index.html 의 이 파일 한 줄 삭제 */
(function () {
  'use strict';
  if (window.PetCross) return;
  var acc = null;
  function sb() { return window.__dsGateSb || null; }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function access() {
    if (acc) return acc;
    var c = sb(); if (!c) return Promise.resolve({});
    acc = Promise.resolve(c.rpc('my_service_access')).then(function (r) { var a = {}; ((r && r.data) || []).forEach(function (x) { if (x && x.service_key) a[x.service_key] = x.allowed; }); return a; }).catch(function () { acc = null; return {}; });
    return acc;
  }
  /* 「괜찮습니다」 세 번이면 30일 쉬기 */
  function muted(k) { var m = +(ls('ds.x.' + k + '.mute') || 0); return m && Date.now() < m; }
  function no(k) { var n = +(ls('ds.x.' + k + '.no') || 0) + 1; if (n >= 3) { ls('ds.x.' + k + '.mute', String(Date.now() + 30 * 864e5)); ls('ds.x.' + k + '.no', null); } else ls('ds.x.' + k + '.no', String(n)); }
  function yes(k) { ls('ds.x.' + k + '.no', null); }
  function busyUi() { var m = document.getElementById('modal'), s = document.getElementById('sheet'); return (m && /\bon\b/.test(m.className)) || (s && /\bon\b/.test(s.className)); }
  function css() {
    if (document.getElementById('pcx-css')) return;
    var st = document.createElement('style'); st.id = 'pcx-css';
    st.textContent = '#pcx{position:fixed;left:12px;right:12px;margin:0 auto;bottom:calc(84px + env(safe-area-inset-bottom));z-index:2147482000;width:auto;max-width:440px;box-sizing:border-box;padding:14px 14px 12px;border-radius:16px;border:1.5px solid var(--u-acc,#7FD1B9);background:var(--u-surf,#141416);color:var(--u-ink,#F3F1EC);box-shadow:0 14px 34px -16px rgba(0,0,0,.5);animation:pcxIn .22s ease-out}'
      + '@keyframes pcxIn{from{opacity:0;transform:translateY(10px)}}@media (prefers-reduced-motion:reduce){#pcx{animation:none}}'
      + '#pcx b{display:block;font-size:15px;line-height:1.4}#pcx p{margin:4px 0 10px;font-size:12.5px;line-height:1.55;color:var(--u-mid,#8E8D8A)}'
      + '#pcx .r{display:flex;gap:8px;justify-content:flex-end}#pcx button{min-height:42px;padding:0 16px;border-radius:12px;font:inherit;font-size:14px;font-weight:700;cursor:pointer}'
      + '#pcx .n{border:1px solid var(--u-hair2,rgba(127,127,127,.35));background:transparent;color:var(--u-ink,#F3F1EC)}#pcx .y{border:0;background:var(--u-acc,#7FD1B9);color:var(--u-on,#141416)}#pcx .y:disabled{opacity:.6}';
    document.head.appendChild(st);
  }
  function close() { var o = document.getElementById('pcx'); if (o) o.remove(); }
  /* 창이 닫힌 뒤(산책 메모 창 등) 띄웁니다 */
  function card(title, sub, yesTxt, onYes, onNo) {
    var tries = 0;
    (function wait() {
      if (busyUi()) { if (++tries < 240) return setTimeout(wait, 500); return; }
      close(); css();
      var el = document.createElement('div'); el.id = 'pcx'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title); el.setAttribute('data-ds-new', '2026-11-16');
      el.innerHTML = '<b>' + esc(title) + '</b><p>' + esc(sub) + '</p><div class="r"><button type="button" class="n">괜찮습니다</button><button type="button" class="y">' + esc(yesTxt) + '</button></div>';
      document.body.appendChild(el);
      var tm = setTimeout(function () { if (el.isConnected) { el.remove(); } }, 20000);
      el.addEventListener('click', function (e) {
        if (e.target.closest('.n')) { clearTimeout(tm); close(); onNo(); }
        else if (e.target.closest('.y')) { clearTimeout(tm); e.target.disabled = true; onYes(el); }
      });
    })();
  }
  function say(t, undo) { try { if (undo && typeof toastUndo === 'function') return toastUndo(t, false); } catch (e) {} try { toast(t); } catch (e) {} }

  /* 5) 산책 → 운동 */
  function offerWalk(rec) {
    return;   /* 닫음(2026-11-19): 스포츠가 12월 19일에 종료 예정이라 산책 뒤 「운동에도 남기시겠습니까?」를 더 묻지 않습니다. 이미 남긴 운동 기록은 그대로입니다 */
    if (!rec || !rec.start || muted('walk')) return;
    var min = Math.round(+rec.durationMin || 0); if (min < 5) return;
    var done = (ls('ds.x.walk.ids') || '').split(','); if (done.indexOf(rec.id) >= 0) return;
    access().then(function (a) {
      if (a.workout !== true) return;
      card('운동에도 걷기로 남기시겠습니까?', '산책 ' + min + '분' + (rec.distanceKm ? ' · ' + rec.distanceKm + 'km' : '') + '을 운동 기록에 「반려동물 산책」으로 남깁니다. 운동 기록에서 언제든 지울 수 있습니다.', '운동에 남기기',
        function (el) {
          var c = sb(); if (!c) { close(); return; }
          var st = new Date(rec.start), en = rec.end ? new Date(rec.end) : new Date(st.getTime() + min * 60000);
          if (!(en >= st)) en = new Date(st.getTime() + min * 60000);
          var row = { sport: 'etc', parts: [], title: '반려동물 산책', started_at: st.toISOString(), ended_at: en.toISOString(), duration_sec: Math.min(86400, min * 60), note: rec.distanceKm ? ('산책 ' + rec.distanceKm + 'km · 반려동물 기록에서 함께 남김') : '반려동물 기록에서 함께 남김', is_public: false };
          Promise.resolve(c.from('wk_sessions').insert(row).select('id').single()).then(function (r) {
            close();
            if (r && r.error) { say('운동에 남기지 못했습니다. 운동 화면에서 직접 입력해 주시길 바랍니다.'); return; }
            yes('walk'); ls('ds.x.walk.ids', done.concat(rec.id).slice(-30).join(','));
            var id = r && r.data && r.data.id;
            showUndo('운동 기록에 「반려동물 산책 ' + min + '분」을 남겼습니다', function () { return id ? c.from('wk_sessions').delete().eq('id', id) : Promise.resolve({}); });
          }, function () { close(); say('운동에 남기지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.'); });
        }, function () { no('walk'); });
    });
  }
  function showUndo(msg, undo) {
    close(); css();
    var el = document.createElement('div'); el.id = 'pcx'; el.setAttribute('role', 'status');
    el.innerHTML = '<b>' + esc(msg) + '</b><div class="r" style="margin-top:10px"><button type="button" class="n">되돌리기</button><button type="button" class="y">확인</button></div>';
    document.body.appendChild(el);
    var tm = setTimeout(close, 8000);
    el.addEventListener('click', function (e) {
      if (e.target.closest('.y')) { clearTimeout(tm); close(); }
      else if (e.target.closest('.n')) { clearTimeout(tm); Promise.resolve(undo()).then(function (r) { close(); say(r && r.error ? '되돌리지 못했습니다. 운동 기록에서 지워 주시길 바랍니다.' : '운동 기록에서 삭제했습니다.'); }, function () { close(); say('되돌리지 못했습니다. 운동 기록에서 지워 주시길 바랍니다.'); }); }
    });
  }

  /* 6) 동물병원비 → 가계부 */
  function offerVet(rec) {
    if (!rec || !(+rec.cost > 0) || muted('vet')) return;
    access().then(function (a) {
      if (a.asset !== true) return;
      var amt = Math.round(+rec.cost), memo = ((rec.hospital || '동물병원') + ' 진료비' + (rec.reason ? ' · ' + rec.reason : '')).slice(0, 60);
      card('가계부에도 지출로 남기시겠습니까?', '진료비 ' + amt.toLocaleString('ko-KR') + '원을 가계부 「반려동물」 지출 칸에 채워 드립니다. 저장은 가계부 화면에서 확인한 뒤 누르시면 됩니다.', '가계부에 채우기',
        function () {
          yes('vet'); close();
          var d = /^\d{4}-\d{2}-\d{2}$/.test(rec.date || '') ? rec.date : '';
          /* 가계부(묶은 화면)로 — 한 줄 기록과 같은 넘기기(ds.qa, 2분). 가계부가 칸을 채운 지출 창을 열고, 저장은 이용자가 누릅니다 */
          try { localStorage.setItem('ds.qa', JSON.stringify({ svc: 'asset', act: 'expense', amt: amt, memo: memo, cat: 'pet', date: d, day: d, t: memo, at: Date.now(), v: 2 })); } catch (e) {}
          location.href = '/ledger/';
        }, function () { no('vet'); });
    });
  }
  /* 7) 그 밖의 반려동물 비용(미용 · 미용실 목욕 등) → 가계부 — 진료비와 같은 방식(2026-11-20 대표 지시 「비용 적는 기능은 다 가계부에」) */
  function offerCost(o) {
    if (!o || !(+o.amt > 0) || muted(o.key || 'cost')) return;
    access().then(function (a) {
      if (a.asset !== true) return;
      var amt = Math.round(+o.amt), memo = String(o.memo || '반려동물').slice(0, 60);
      card('가계부에도 지출로 남기시겠습니까?', (o.what || '비용') + ' ' + amt.toLocaleString('ko-KR') + '원을 가계부 「반려동물」 지출 칸에 채워 드립니다. 저장은 가계부 화면에서 확인한 뒤 누르시면 됩니다.', '가계부에 채우기',
        function () {
          yes(o.key || 'cost'); close();
          var d = /^\d{4}-\d{2}-\d{2}$/.test(o.date || '') ? o.date : '';
          try { localStorage.setItem('ds.qa', JSON.stringify({ svc: 'asset', act: 'expense', amt: amt, memo: memo, cat: 'pet', date: d, day: d, t: memo, at: Date.now(), v: 2 })); } catch (e) {}
          location.href = '/ledger/';
        }, function () { no(o.key || 'cost'); });
    });
  }
  window.PetCross = { offerWalk: offerWalk, offerVet: offerVet, offerCost: offerCost };
})();
