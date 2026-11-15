/* DATASMITH 기록 챌린지(v3.45.0, 2026-11-16 대표 지시) — 홈 화면, 공방 아래
   · 7일·14일·30일 동안 정한 날만큼 기록하면 완주. 완주하면 크레딧과 공방 칭호(챌린지마다 처음 한 번). 서버 함수 ds_chal_list·join·quit(sql/1173).
   · 기록한 날은 서비스에 기록을 남긴 날로 셉니다. 한 번에 세 개까지 도전합니다.
   · 금액은 화면에 미리 적지 않습니다(받은 뒤에만 알림). 기준은 이용약관 제7조의2.
   · 색은 홈 토큰(--coal·--white·--mid·--hair·--hair2·--os-accent)만 씁니다. 되돌리기: index.html 의 이 파일 한 줄 삭제 */
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname) || window.__dsChal) return; window.__dsChal = 1;
  var H = null, L = null, SELF = null, started = false;
  var SC = { asset: '#8FBFE3', pet: '#7FD1B9', cv: '#C0CE7A', workout: '#F0A58F', envelope: '#D79AAE', business: '#E8B04B' };
  var NM = { any: '모든 서비스', asset: '가계부', pet: '반려동물', workout: '운동', business: '매출·손익', cv: '이력서', cnc: '경조사', envelope: '경조사' };
  SC.cnc = SC.envelope;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m) { try { if (window.DS_TOAST) return window.DS_TOAST(m); } catch (e) {} var t = document.createElement('div'); t.setAttribute('role', 'status'); t.textContent = m; t.style.cssText = 'position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9500;background:var(--white);color:var(--coal);padding:10px 16px;border-radius:12px;font-size:12.5px;max-width:86vw'; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200); }
  function css() {
    if ($('ds-chal-css')) return;
    var s = document.createElement('style'); s.id = 'ds-chal-css';
    s.textContent = '#ds-chal{margin:14px 0 6px;padding:12px 16px 16px;border:1px solid var(--hair);border-radius:18px;background:var(--coal,transparent);color:var(--white)}'
      + '#ds-chal .hd{display:flex;align-items:center;gap:8px;margin:0 0 12px}#ds-chal h3{flex:1;margin:0;font-size:15px}#ds-chal .sub{margin:4px 0 10px;font-size:12.5px;color:var(--mid);line-height:1.6}'
      + '#ds-chal button{font:inherit;cursor:pointer}#ds-chal .pick{display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--hair2);background:none;color:var(--white);font-size:13px;font-weight:700}'
      + '#ds-chal ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}#ds-chal li{padding:12px;border-radius:14px;border:1px solid var(--hair)}'
      + '#ds-chal .t{display:flex;align-items:center;gap:8px}#ds-chal .t i{flex:none;width:9px;height:9px;border-radius:50%}#ds-chal .t b{flex:1;font-size:14px}#ds-chal .t small{font-size:12px;color:var(--mid)}'
      + '#ds-chal .bar{position:relative;height:8px;margin:8px 0 6px;border-radius:4px;background:var(--hair);overflow:hidden}#ds-chal .bar u{position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:var(--os-accent,var(--white));transition:width .6s}'
      + '#ds-chal .ft{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--mid)}#ds-chal .ft span{flex:1}#ds-chal .quit{min-height:32px;padding:0 10px;border-radius:999px;border:1px solid var(--hair);background:none;color:var(--mid);font-size:12px}'
      + '#ds-chal-pk{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center}#ds-chal-pk .c{width:100%;max-width:520px;max-height:88vh;overflow:auto;background:var(--coal);color:var(--white);border:1px solid var(--hair2);border-radius:18px 18px 0 0;padding:18px 16px calc(20px + env(safe-area-inset-bottom))}@media (min-width:700px){#ds-chal-pk{align-items:center}#ds-chal-pk .c{border-radius:18px}}'
      + '#ds-chal-pk h3{margin:0 0 4px;font-size:17px}#ds-chal-pk p{margin:0 0 12px;font-size:12.5px;color:var(--mid);line-height:1.6}#ds-chal-pk ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}'
      + '#ds-chal-pk li{display:flex;align-items:center;gap:10px;padding:12px;border-radius:14px;border:1px solid var(--hair)}#ds-chal-pk li i{flex:none;width:10px;height:10px;border-radius:50%}#ds-chal-pk li div{flex:1;min-width:0}#ds-chal-pk li b{display:block;font-size:14px}#ds-chal-pk li small{font-size:12px;color:var(--mid)}'
      + '#ds-chal-pk li button{min-height:40px;padding:0 14px;border-radius:12px;border:0;background:var(--os-accent,var(--white));color:var(--coal);font:inherit;font-weight:800;cursor:pointer}#ds-chal-pk li button:disabled{background:none;border:1px solid var(--hair2);color:var(--mid);cursor:default}'
      + '#ds-chal-pk .x{display:block;width:100%;min-height:46px;margin-top:14px;border-radius:12px;border:1px solid var(--hair2);background:none;color:var(--white);font:inherit;font-weight:700;cursor:pointer}'
      + '#ds-chal .self{margin-top:14px;padding-top:12px;border-top:1px solid var(--hair)}#ds-chal .self .sh{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#ds-chal .self .sh b{font-size:14px}#ds-chal .self .sh em{font-style:normal;font-size:12px;font-weight:700;padding:2px 10px;border-radius:999px;border:1px solid var(--os-accent,var(--hair2));color:var(--os-accent,var(--white))}'
      + '#ds-chal .sg2{display:grid;gap:8px}#ds-chal .sgc{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;border:1px dashed var(--hair2)}#ds-chal .sgc>div{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}#ds-chal .sgc b{font-size:13.5px}#ds-chal .sgc small{font-size:12px;color:var(--mid);line-height:1.45}#ds-chal .self ul{margin-bottom:8px}'
      + '#ds-chal button:focus-visible,#ds-chal-pk button:focus-visible{outline:2px solid var(--os-accent,var(--white));outline-offset:2px}';
    document.head.appendChild(s);
  }
  function jo(w, a, b) { w = String(w || ''); var x = w.charCodeAt(w.length - 1) - 0xAC00; return w + (x >= 0 && x <= 11171 && x % 28 ? a : b); }
  function dot(k) { return k === 'any' ? 'var(--os-accent,var(--white))' : (SC[k] || 'var(--white)'); }
  function left(c) { if (!c.ends_on || !L) return ''; var e = new Date(c.ends_on + 'T00:00:00'), t = new Date(L.today + 'T00:00:00'), n = Math.round((e - t) / 864e5); return n > 0 ? n + '일 남음' : '오늘까지'; }
  function place(el) {
    var ws = $('ds-ws-home') || $('ds-ws-pick'), dock = $('os-dock');
    if (ws && ws.parentNode) { if (el.previousSibling !== ws) ws.parentNode.insertBefore(el, ws.nextSibling); }
    else if (dock && dock.parentNode && el.nextSibling !== dock) dock.parentNode.insertBefore(el, dock);
  }

  /* 「어제보다 더 나은 오늘」(v3.51.0 1차안, 2026-11-16 대표 지시): 정해진 챌린지 말고, 내 지난 기록보다 한 걸음 위 목표.
     목표는 서버(ds_chal_self)가 지난 4주·180일 기록으로 계산하고, 화면은 보여 주고 고르기만 합니다. 1차안은 보상 없이 달성 표시만. */
  function selfName(c) { return c.metric === 'days' ? (NM[c.svc] || '') + ' 주 ' + c.target + '일 기록' : c.metric === 'streak' ? c.target + '일 연속 기록' : '7일 동안 운동 ' + c.target + '분'; }
  function selfWhy(c) { return c.metric === 'days' ? '지난 4주 주 평균 ' + c.base + '일보다 하루 더' : c.metric === 'streak' ? '지금까지 가장 긴 연속 ' + c.base + '일보다 하루 더' : '지난 4주 주 평균 ' + c.base + '분보다 조금 더'; }
  function selfHtml() {
    if (!SELF) return '';
    var mine = SELF.mine || [], on = mine.filter(function (c) { return c.status === 'on'; }), onKeys = on.map(function (c) { return c.metric + ':' + c.svc; });
    var sug = (SELF.suggest || []).filter(function (c) { return onKeys.indexOf(c.metric + ':' + c.svc) < 0; }).slice(0, 3);
    if (!on.length && !sug.length && !SELF.beat) return '';
    var h = '<div class="self" data-ds-new="2026-11-16"><div class="sh"><b>어제보다 더 나은 오늘</b>' + (SELF.beat ? '<em>나를 ' + SELF.beat + '번 연속 넘었습니다</em>' : '') + '</div>'
      + '<p class="sub" style="margin:2px 0 8px">내 지난 기록보다 한 걸음 위 목표입니다. 지난 기록이 쌓일수록 목표도 함께 올라갑니다.</p>';
    if (on.length) h += '<ul>' + on.map(function (c) {
      var p = Math.min(100, Math.round((+c.val || 0) / c.target * 100)), unit = c.metric === 'wkmin' ? '분' : '일';
      return '<li><div class="t"><i style="background:' + dot(c.svc) + '" aria-hidden="true"></i><b>' + esc(selfName(c)) + '</b><small>' + left(c) + '</small></div>'
        + '<div class="bar" role="progressbar" aria-label="' + esc(selfName(c)) + ' 진행" aria-valuemin="0" aria-valuemax="' + c.target + '" aria-valuenow="' + (+c.val || 0) + '"><u style="width:' + Math.max(3, p) + '%"></u></div>'
        + '<div class="ft"><span>' + (+c.val || 0) + ' / ' + c.target + unit + ' · ' + esc(selfWhy(c)) + '</span><button type="button" class="quit" data-quit="' + esc(c.key) + '">그만두기</button></div></li>';
    }).join('') + '</ul>';
    if (sug.length) h += '<div class="sg2">' + sug.map(function (c) {
      return '<div class="sgc"><div><b>' + esc(c.n) + '</b><small>' + esc(c.why) + '</small></div><button type="button" class="pick" data-self="' + esc(c.metric + '|' + c.svc) + '">도전하기</button></div>';
    }).join('') + '</div>';
    return h + '</div>';
  }
  function draw() {
    css();
    var el = $('ds-chal');
    if (!el) { el = document.createElement('section'); el.id = 'ds-chal'; el.setAttribute('aria-label', '기록 챌린지'); el.setAttribute('data-ds-new', '2026-11-16'); }
    var on = (L.list || []).filter(function (c) { return c.status === 'on'; });
    el.innerHTML = '<div class="hd"><h3>기록 챌린지</h3><button type="button" class="pick" data-ck="pick"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/></svg>' + (on.length ? '더 도전하기' : '챌린지 고르기') + '</button></div>'
      + (on.length ? '<ul>' + on.map(function (c) {
        var p = Math.min(100, Math.round(c.days / c.r * 100));
        return '<li><div class="t"><i style="background:' + dot(c.svc) + '" aria-hidden="true"></i><b>' + esc(c.n) + '</b><small>' + left(c) + '</small></div>'
          + '<div class="bar" role="progressbar" aria-label="' + esc(c.n) + ' 진행" aria-valuemin="0" aria-valuemax="' + c.r + '" aria-valuenow="' + c.days + '"><u style="width:' + Math.max(3, p) + '%"></u></div>'
          + '<div class="ft"><span>' + c.days + ' / ' + c.r + '일 기록</span><button type="button" class="quit" data-quit="' + esc(c.key) + '">그만두기</button></div></li>';
      }).join('') + '</ul>' : '<p class="sub" style="margin:0">7일·14일·30일 동안 기록하는 챌린지에 도전해 보시길 바랍니다. 완주하면 크레딧과 칭호를 받을 수 있습니다.</p>')
      + selfHtml();
    place(el);
    if (window.MutationObserver && !el._mo) { el._mo = new MutationObserver(function () { place(el); }); el._mo.observe($('os-main') || document.body, { childList: true }); }
  }
  function picker() {
    var on = (L.list || []).filter(function (c) { return c.status === 'on'; }).length;
    var ov = document.createElement('div'); ov.id = 'ds-chal-pk'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '챌린지 고르기');
    ov.innerHTML = '<div class="c"><h3>챌린지 고르기</h3><p>오늘부터 날을 셉니다. 서비스에 기록을 남긴 날이 하루로 세어지고, 한 번에 세 개까지 도전할 수 있습니다. 완주하면 크레딧과 공방 칭호를 받을 수 있습니다(챌린지마다 처음 한 번). 기준은 이용약관을 따르며 바뀔 수 있습니다.</p><ul>'
      + (L.list || []).map(function (c) {
        var busy = c.status === 'on', full = !busy && on >= 3;
        return '<li><i style="background:' + dot(c.svc) + '" aria-hidden="true"></i><div><b>' + esc(c.n) + '</b><small>' + NM[c.svc] + ' · ' + c.w + '일' + (c.ever ? ' · 완주함' : ' · 칭호 「' + esc(c.t) + '」') + '</small></div>'
          + '<button type="button" data-join="' + esc(c.key) + '"' + (busy || full ? ' disabled' : '') + '>' + (busy ? '도전 중' : full ? '세 개까지' : '도전하기') + '</button></li>';
      }).join('') + '</ul><button type="button" class="x" data-x="1">닫기</button></div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); document.removeEventListener('keydown', k1); }
    function k1(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', k1);
    var f = ov.querySelector('[data-join]:not([disabled])') || ov.querySelector('[data-x]'); if (f) f.focus();
    ov.addEventListener('click', function (e) {
      if (e.target === ov || e.target.closest('[data-x]')) return close();
      var b = e.target.closest('[data-join]'); if (!b || b.disabled) return;
      b.disabled = true;
      Promise.resolve(H.sb.rpc('ds_chal_join', { p_key: b.getAttribute('data-join') })).then(function (r) {
        var d = r && r.data; if (r && r.error) throw r.error;
        if (!d || !d.ok) { b.disabled = false; return toast(d && d.why === 'max' ? '한 번에 세 개까지 도전할 수 있습니다' : '도전을 시작하지 못했습니다. 잠시 후 다시 눌러 주시길 바랍니다'); }
        close(); toast('도전을 시작했습니다. 오늘부터 날을 셉니다'); load();
      }).catch(function () { b.disabled = false; toast('지금은 시작할 수 없습니다. 잠시 후 다시 눌러 주시길 바랍니다'); });
    });
  }
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('#ds-chal [data-ck=pick]')) { if (L) picker(); return; }
    var sj = e.target.closest('#ds-chal [data-self]');
    if (sj) {
      var pr = sj.getAttribute('data-self').split('|'); sj.disabled = true;
      Promise.resolve(H.sb.rpc('ds_chal_self_join', { p_metric: pr[0], p_svc: pr[1] })).then(function (r) {
        var d = r && r.data; if (r && r.error) throw r.error;
        if (!d || !d.ok) { sj.disabled = false; return toast(d && d.why === 'max' ? '한 번에 세 개까지 도전할 수 있습니다' : '지금은 시작할 수 없습니다. 잠시 후 다시 눌러 주시길 바랍니다'); }
        toast('도전을 시작했습니다. 오늘부터 셉니다'); load();
      }).catch(function () { sj.disabled = false; toast('지금은 시작할 수 없습니다. 잠시 후 다시 눌러 주시길 바랍니다'); });
      return;
    }
    var q = e.target.closest('#ds-chal [data-quit]'); if (!q) return;
    var k = q.getAttribute('data-quit'), c = (L.list || []).filter(function (x) { return x.key === k; })[0] || ((SELF && SELF.mine) || []).filter(function (x) { return x.key === k; }).map(function (x) { return { n: selfName(x) }; })[0];
    if (q.getAttribute('data-sure') !== '1') { q.setAttribute('data-sure', '1'); q.textContent = '한 번 더 누르면 그만둡니다'; setTimeout(function () { if (q.isConnected) { q.removeAttribute('data-sure'); q.textContent = '그만두기'; } }, 3500); return; }
    Promise.resolve(H.sb.rpc('ds_chal_quit', { p_key: k })).then(function () { toast(jo(c ? c.n : '챌린지', '을', '를') + ' 그만두었습니다'); load(); }).catch(function () {});
  });
  function load() {
    return Promise.all([Promise.resolve(H.sb.rpc('ds_chal_list')), Promise.resolve(H.sb.rpc('ds_chal_self')).catch(function () { return null; })]).then(function (a) {
      var r = a[0], r2 = a[1];
      if (!r || r.error || !r.data) return;   /* 서버 준비 전(SQL 1173 실행 전)이면 보이지 않음 */
      SELF = r2 && !r2.error && r2.data && typeof r2.data === 'object' ? r2.data : null;   /* SQL 1176 전이면 「나를 넘기」 칸 없음 */
      L = r.data; draw();
      ((SELF && SELF.won) || []).forEach(function (w) { toast('지난 기록을 넘었습니다. 목표 ' + w.target + (/wkmin/.test(w.key) ? '분' : '일') + '을 채웠습니다'); });
      (L.won || []).forEach(function (w) { toast('「' + w.n + '」' + jo(w.n, '을', '를').slice(String(w.n).length) + ' 완주했습니다. 크레딧 ' + Number(w.cr).toLocaleString('ko-KR') + '과 칭호 「' + w.t + '」를 받았습니다'); });
    }).catch(function () {});
  }
  function run(h) { H = h || window.DS_HOME; if (!H || !H.sb || started) return; started = true; setTimeout(load, 800); }
  window.addEventListener('ds:home-ready', function (e) { run(e.detail); });
  if (window.DS_HOME) run(window.DS_HOME);
})();
