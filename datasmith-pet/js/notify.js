/* =============================================================
   DATASMITH Pet → DATASMITH 통합 알림 연동 (v1.9.0)
   · 실제 이벤트만: 예방접종 예정(D-30 이내) · 지연 — 데이터는 기기의 기록에서 계산
   · 서버에는 push_service_notification(본인 알림, 중복 키)으로만 기록 — 동일 이벤트 재알림 없음
   · 로그인 세션이 없으면 서버 전송을 하지 않습니다(화면 표시는 기존 기능이 담당).
   ============================================================= */
(function () {
  var CFG = window.DATASMITH_CONFIG || {};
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
      p_href: o.href || '/datasmith-pet/', p_dedupe: o.dedupe, p_important: !!o.important
    }).then(function (r) { if (r && r.error) console.warn('[moapet-notify]', r.error.message); })
      .catch(function () {});
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(d) { return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }
  function scan() {
    try {
      var S = window.S;
      if (!S || !S.pet || !S.pet.name || !S.vax) return false;
      // 기본 샘플 데이터(몽치·guardian@hankki.app)가 화면에 떠 있는 동안에는 알림을 만들지 않는다.
      // 실제 계정 기록이 불러와진 뒤(사용자가 저장한 반려동물 이름)에만 서버 알림을 기록한다.
      if (S.pet.name === '몽치' && S.pet.breed === '말티즈' && S.user && S.user.email === 'guardian@hankki.app') return false;
      if (S.onboarded === false && !S.accountId) return false;
      var add = function (d) { var x = new Date(d.getTime()); x.setMonth(x.getMonth() + (d._m || 0)); return x; };
      var pet = { id: S.activePetId || 'pet', name: S.pet.name, species: S.pet.species };
      (S.vax || []).forEach(function (v) {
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
            body: '예정일 ' + fmt(next) + (v.hospital ? ' · ' + v.hospital : '') + ' — DATASMITH Pet 건강 탭에서 확인하세요.',
            href: '/datasmith-pet/', dedupe: key, important: days < 0 });
      });
      return true;
    } catch (e) { return false; }
  }
  function ready() {
    try {
      var c = client(); if (!c) return;
      c.auth.getSession().then(function (r) {
        if (!r || !r.data || !r.data.session) return;   // 미로그인 — 서버 알림 없음
        var tries = 0;
        (function loop() { if (scan() || ++tries > 6) return; setTimeout(loop, 6000); })();
      }).catch(function () {});
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(ready, 3000); });
  else setTimeout(ready, 3000);
})();
