/* =============================================================
   Pet → DATASMITH 통합 알림 연동 (v1.9.0)
   · 실제 이벤트만: 예방접종(30·14·7·3·1일 전·당일·지난 뒤 1·7·14·30·60일 단계별 한 번씩) · 강아지 산책 안내(오늘 기록 없을 때 하루 한 번) — 데이터는 기기의 기록에서 계산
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
      p_svc: 'pet', p_type: o.type, p_title: o.title, p_body: o.body || '',
      p_href: o.href || '/pet/', p_dedupe: o.dedupe, p_important: !!o.important
    }).then(function (r) { if (r && r.error) console.warn('[ds-pet-notify]', r.error.message); })
      .catch(function () {});
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function fmt(d) { return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()); }
  function scan() {
    try {
      var S = window.S;
      if (!S || !S.pet || !S.pet.name || !S.vax) return false;
      if (!window.__dsPetSynced) return false;                 // 계정의 최신 기록을 받은 뒤에만
      if (window.dsPetIsGone && window.dsPetIsGone()) return true;   // 삭제한 프로필이면 알림 없음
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
          /* 주기 안내: 30·14·7·3·1일 전, 당일, 지난 뒤 1·7·14·30·60일 — 단계마다 한 번씩만(같은 단계는 다시 만들지 않습니다) */
          var ms = days < 0 ? [60, 30, 14, 7, 1].filter(function (m) { return -days >= m; })[0] : [0, 1, 3, 7, 14, 30].filter(function (m) { return days <= m; })[0];
          if (ms == null) return;
          var key = 'pet:vax2:' + pet.id + ':' + (v.id || v.key) + ':' + next.getFullYear() + '-' + pad(next.getMonth() + 1) + '-' + pad(next.getDate()) + ':' + (days < 0 ? 'o' : 'd') + ms;
          var nm = pet.name, vn = v.name || '예방접종', title, msg;
          if (days < 0) { title = petI(nm) + '의 ' + vn + ' 접종일이 ' + (-days) + '일 지났습니다'; msg = '시간 될 때 병원에 같이 다녀오시겠습니까? 다녀오셨다면 접종 기록만 남겨 주시길 바랍니다.'; }
          else if (days === 0) { title = '오늘은 ' + petI(nm) + '의 ' + vn + ' 접종일입니다'; msg = '씩씩하게 다녀오면 간식과 칭찬을 듬뿍 챙겨 주시길 바랍니다.'; }
          else if (days === 1) { title = petI(nm) + '의 ' + vn + ' 접종이 내일입니다'; msg = '오늘은 푹 쉬고, 내일 병원에서 만납니다. 간식도 살짝 챙겨 가 보시길 바랍니다.'; }
          else if (days <= 3) { title = petI(nm) + '의 ' + vn + ' 접종이 ' + days + '일 남았습니다'; msg = '병원 예약은 해 두셨습니까? 잊지 않게 살짝 알려드립니다.'; }
          else if (days <= 7) { title = petI(nm) + '의 ' + vn + ' 접종이 ' + days + '일 남았습니다'; msg = '이번 주 안에 병원에 전화 한 통 걸어 보시겠습니까?'; }
          else if (days <= 14) { title = petI(nm) + '의 ' + vn + ' 접종이 ' + days + '일 남았습니다'; msg = '접종일이 2주 안쪽으로 다가왔습니다. 미리 예약해 두면 마음이 한결 편합니다.'; }
          else { title = petI(nm) + '의 ' + vn + ' 접종이 ' + days + '일 남았습니다'; msg = '아직 여유가 있지만, 달력에 슬쩍 적어 두시겠습니까?'; }
          push({ type: days < 0 ? 'vax_overdue' : 'vax_soon', title: title,
            body: msg + ' 예정일 ' + fmt(next) + (v.hospital ? ' · ' + v.hospital : ''),
            href: '/pet/', dedupe: key, important: days <= 1 });
      });
      /* 산책 안내(강아지만, 하루 한 번): 오늘 산책 기록이 없을 때 — 평소 산책 시각에 맞춤 */
      try {
        if (pet.species === 'dog') {
          var now = new Date(), hr = now.getHours();
          var kd = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
          var walked = (S.walks || []).some(function (w) { var d = new Date(w.start); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate(); });
          /* 평소 산책 시각(2026-11-17 대표 지시): 최근 14일 산책의 시작 시각으로 「평소 이 시간」을 구해 그 무렵에 알려 줍니다.
             기록이 3번보다 적으면 예전처럼 낮 시간에 한 번 알려 줍니다. 하루 한 번, 오늘 산책 기록이 없을 때만. */
          var since = now.getTime() - 14 * 864e5, mins = [], yst = null, yd = new Date(now.getTime() - 864e5);
          (S.walks || []).forEach(function (w) {
            var d = new Date(w.start), t = d.getTime(); if (!isFinite(t) || t < since || t > now.getTime()) return;
            mins.push(d.getHours() * 60 + d.getMinutes());
            if (d.getFullYear() === yd.getFullYear() && d.getMonth() === yd.getMonth() && d.getDate() === yd.getDate()) yst = d.getHours() * 60 + d.getMinutes();
          });
          var hm = function (m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }, nowM = hr * 60 + now.getMinutes(), usual = null;
          if (mins.length >= 3) { mins.sort(function (a, b) { return a - b; }); usual = mins[Math.floor(mins.length / 2)]; }
          if (!walked && usual != null && hr >= 5 && hr < 23) {
            if (nowM >= usual - 20 && nowM <= usual + 90) {
              var near = yst != null && Math.abs(yst - usual) <= 60;
              push({ type: 'walk_nudge', title: '평소 이 시간에 산책을 시작하셨습니다',
                body: (near ? '어제는 ' + hm(yst) + '에 나갔고, ' : '') + '최근 산책은 보통 ' + hm(usual) + '쯤 시작했습니다. ' + petI(pet.name) + '와 오늘도 나가 보시겠습니까?',
                href: '/pet/', dedupe: 'pet:walk:' + pet.id + ':' + kd, important: false });
            } else if (nowM > usual + 90 && hr < 21) {
              push({ type: 'walk_nudge', title: '오늘은 평소 산책 시간이 지났습니다',
                body: '보통 ' + hm(usual) + '쯤 나갔습니다. 짧게라도 동네 한 바퀴 다녀오시겠습니까?',
                href: '/pet/', dedupe: 'pet:walk:' + pet.id + ':' + kd, important: false });
            }
          } else if (usual == null && hr >= 10 && hr < 21 && !walked) {
            var pick = [
              ['잠깐 콧바람 쐬러 나가보시겠습니까?', '오늘은 아직 산책 기록이 없습니다. ' + petI(pet.name) + '가 문 앞에서 꼬리를 흔들고 있을지도 모릅니다.'],
              [petI(pet.name) + '가 산책을 기다리고 있을지도 모릅니다', '10분만 걸어도 기분이 한결 좋아집니다. 오늘 콧바람 한 번 쐬어 주시겠습니까?'],
              ['오늘 산책은 아직입니다', '산책 기록이 3번쯤 쌓이면 평소 나가던 시간에 맞춰 알려 드립니다. 오늘 동네 한 바퀴 어떻습니까?']
            ][now.getDate() % 3];
            push({ type: 'walk_nudge', title: pick[0], body: pick[1], href: '/pet/', dedupe: 'pet:walk:' + pet.id + ':' + kd, important: false });
          }
        }
      } catch (e) {}
      return true;
    } catch (e) { return false; }
  }
  function ready() {
    try {
      var c = client(); if (!c) return;
      c.auth.getSession().then(function (r) {
        if (!r || !r.data || !r.data.session) return;   // 미로그인 — 서버 알림 없음
        var tries = 0;
        (function loop() { if (scan() || ++tries > 20) return; setTimeout(loop, 6000); })();
      }).catch(function () {});
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(ready, 3000); });
  else setTimeout(ready, 3000);
})();
