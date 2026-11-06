/* =============================================================
   MOAPET → LIVERA OS 통합 알림 연동 (v1.9.0)
   · 실제 이벤트만: 예방접종 예정(D-30 이내) · 지연 — 데이터는 기기의 기록에서 계산
   · 서버에는 push_service_notification(본인 알림, 중복 키)으로만 기록 — 동일 이벤트 재알림 없음
   · 로그인 세션이 없으면 서버 전송을 하지 않습니다(화면 표시는 기존 기능이 담당).
   ============================================================= */
(function () {
  var CFG = window.MOAPET_CONFIG || {};
  if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) return;
  var sb = null;
  function client() {
    if (sb) return sb;
    if (!window.supabase || !window.supabase.createClient) return null;
    try { sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey); } catch (e) { return null; }
    return sb;
  }
  function push(o) {
    var c = client(); if (!c) return;
    c.rpc('push_service_notification', {
      p_svc: 'moapet', p_type: o.type, p_title: o.title, p_body: o.body || '',
      p_href: o.href || '/moapet/', p_dedupe: o.dedupe, p_important: !!o.important
    }).then(function (r) { if (r && r.error) console.warn('[moapet-notify]', r.error.message); })
      .catch(function () {});
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(d) { return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }
  function scan() {
    try {
      var S = window.S;
      if (!S || !S.pets || !S.store) return false;
      var add = function (d) { var x = new Date(d.getTime()); x.setMonth(x.getMonth() + (d._m || 0)); return x; };
      S.pets.forEach(function (pet) {
        if (!pet || !pet.id || !pet.name) return;
        var bucket = S.store && S.store[pet.id] ? S.store[pet.id] : {};
        (bucket.vax || []).forEach(function (v) {
          if (!v || !v.date) return;
          var months = v.months || 12;
          try {
            var db = (typeof VAX_DB !== 'undefined' && VAX_DB[pet.species] || []).filter(function (d) { return d.key === v.key; })[0];
            if (!v.months && db && db.months) months = db.months;
          } catch (e) {}
          var next;
          if (v.nextDue) { next = new Date(v.nextDue); }
          else { next = new Date(v.date); next.setMonth(next.getMonth() + months); }
          if (isNaN(next.getTime())) return;
          var t0 = new Date(); t0.setHours(0, 0, 0, 0);
          var days = Math.round((new Date(next.getFullYear(), next.getMonth(), next.getDate()) - t0) / 864e5);
          if (days > 30) return;                       // 임박(30일 이내)·지연만
          var key = 'moapet:vax:' + pet.id + ':' + (v.id || v.key) + ':' + next.getFullYear() + '-' + pad(next.getMonth() + 1) + '-' + pad(next.getDate());
          var title = days < 0
            ? pet.name + '의 ' + (v.name || '예방접종') + ' 접종일이 ' + (-days) + '일 지났습니다'
            : pet.name + '의 ' + (v.name || '예방접종') + ' 접종일이 ' + days + '일 남았습니다';
          push({ type: days < 0 ? 'vax_overdue' : 'vax_soon', title: title,
            body: '예정일 ' + fmt(next) + (v.hospital ? ' · ' + v.hospital : '') + ' — 모아펫 건강 탭에서 확인하세요.',
            href: '/moapet/', dedupe: key, important: days < 0 });
        });
      });
      return true;
    } catch (e) { return false; }
  }
  function ready() {
    try {
      var c = client(); if (!c) return;
      c.auth.getSession().then(function (r) {
        if (!r || !r.data || !r.data.session) return;   // 미로그인 — 서버 알림 없음
        if (!scan()) setTimeout(function () { try { scan(); } catch (e) {} }, 8000);
      }).catch(function () {});
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(ready, 3000); });
  else setTimeout(ready, 3000);
})();
