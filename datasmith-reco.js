/* DATASMITH 이어서 써 보기 — 쓰는 모습에 맞춘 추천 (2026-11-17 대표 지시 「가입 연령대와 추천」)
   · 나이·성별로 고르지 않습니다(고정관념 추천 금지, 개인정보 최소 수집). 지금은 나이·성별을 묻지도 저장하지도 않습니다.
   · 보는 것: 서비스마다 쌓인 기록 개수(ds_rec_state — 기록 보상 창과 같은 값), 가입할 때 고른 관심 서비스(이 기기의 ds.interests), 쓸 수 있는 서비스.
   · 추천마다 「왜 추천하는지」를 함께 보여 줍니다. 실제로 이어지는 기능이 있는 조합만 추천합니다(docs/RECO.md).
   · 기록을 바꾸거나 새로 저장하지 않습니다. 「30일 동안 보지 않기」는 이 기기에만 기억합니다.
   · 되돌리기: index.html 의 이 파일 한 줄 삭제 */
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '')) || window.__dsReco) return; window.__dsReco = 1;
  var H = null, started = false, HIDE = 'ds.reco.hide';
  var NAME = { asset: '가계부', pet: '반려동물', cv: '이력서', workout: '운동', envelope: '경조사', business: '매출·손익', cal: '캘린더' };
  var DOT = { asset: '#8FBFE3', pet: '#7FD1B9', cv: '#C0CE7A', workout: '#F0A58F', envelope: '#D79AAE', business: '#E8B04B', cal: '#62D2E6' };
  var URL = { asset: '/asset/', pet: '/pet/', cv: '/cv/#/admin', workout: '/workout/', envelope: '/envelope/', business: '/business/', cal: '/?cal=1' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function hidden() { try { var o = JSON.parse(localStorage.getItem(HIDE) || '{}') || {}, now = Date.now(), k; for (k in o) if (o[k] < now) delete o[k]; return o; } catch (e) { return {}; } }
  function hide(id) { var o = hidden(); o[id] = Date.now() + 30 * 864e5; try { localStorage.setItem(HIDE, JSON.stringify(o)); } catch (e) {} }

  /* 추천 규칙: [번호, 조건, 추천할 곳, 이유]. 위에서부터 보고 두 개까지. T = 서비스별 기록 개수, ok(k) = 쓸 수 있는 서비스인지 */
  function pick(T, ok, ints) {
    var R = [], n = function (k) { return T[k] || 0; };
    if (n('pet') >= 5 && !n('asset') && ok('asset')) R.push(['pet-asset', 'asset', '반려동물 기록이 쌓였습니다. 병원비·사료비를 가계부에 적으면 한 달에 얼마가 드는지 함께 볼 수 있습니다.']);
    if (n('business') >= 5 && !n('asset') && ok('asset')) R.push(['biz-asset', 'asset', '매출·손익을 쓰고 계십니다. 사업에서 받은 돈을 개인 가계부의 수입으로 이어 적을 수 있습니다.']);
    if (n('asset') >= 10 && !n('envelope') && ok('envelope')) R.push(['asset-env', 'envelope', '가계부를 꾸준히 쓰고 계십니다. 축의금·부의금을 경조사에 적어 두면 누구와 얼마를 주고받았는지 따로 모아 볼 수 있습니다.']);
    if ((n('workout') >= 5 || n('pet') >= 5 || n('envelope') >= 3) && ok('cal')) R.push(['svc-cal', 'cal', '적어 둔 운동 계획·접종 예정·경조사 일정은 캘린더에 모여 보입니다. 따로 옮겨 적지 않아도 됩니다.']);
    (ints || []).forEach(function (k) { if (NAME[k] && k !== 'cal' && !n(k) && ok(k)) R.push(['int-' + k, k, '가입할 때 고르신 서비스인데 아직 기록이 없습니다. 홈의 한 줄 입력칸에 적으면 바로 시작할 수 있습니다.']); });
    var h = hidden(), seen = {};
    return R.filter(function (r) { if (h[r[0]] || seen[r[1]]) return false; seen[r[1]] = 1; return true; }).slice(0, 2);
  }
  function place(el) {
    var a = document.getElementById('ds-cross') || document.getElementById('ds-chal') || document.getElementById('ds-ws-home') || document.getElementById('ds-ws-pick'), dock = document.getElementById('os-dock');
    if (a && a.parentNode) { if (el.previousSibling !== a) a.parentNode.insertBefore(el, a.nextSibling); }
    else if (dock && dock.parentNode && el.nextSibling !== dock) dock.parentNode.insertBefore(el, dock);
  }
  function css() {
    if (document.getElementById('ds-reco-css')) return;
    var s = document.createElement('style'); s.id = 'ds-reco-css';
    s.textContent = '#ds-reco{margin:14px 0 6px;padding:16px;border:1px solid var(--hair);border-radius:18px;background:var(--coal,transparent);color:var(--white)}'
      + '#ds-reco h3{margin:0 0 10px;font-size:15px;letter-spacing:-.01em}'
      + '#ds-reco ul{list-style:none;margin:0;padding:0;display:grid;gap:10px}'
      + '#ds-reco li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 10px;align-items:start;padding:12px;border:1px solid var(--hair);border-radius:14px}'
      + '#ds-reco li>i{width:10px;height:10px;border-radius:50%;margin-top:6px}'
      + '#ds-reco li b{font-size:14.5px}#ds-reco li p{grid-column:2;margin:0;font-size:13px;line-height:1.6;color:var(--white);opacity:.82;word-break:keep-all}'
      + '#ds-reco .ra{grid-column:2;display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:6px}'
      + '#ds-reco .ra a{display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--hair2);color:var(--white);text-decoration:none;font-size:13px;font-weight:700}'
      + '#ds-reco .ra button{min-height:40px;padding:0 4px;border:0;background:none;color:var(--mid);font:inherit;font-size:12.5px;text-decoration:underline;text-underline-offset:3px;cursor:pointer}'
      + '#ds-reco .rn{margin:10px 2px 0;font-size:12px;line-height:1.6;color:var(--mid)}';
    document.head.appendChild(s);
  }
  function render(list) {
    var el = document.getElementById('ds-reco');
    if (!list.length) { if (el) el.remove(); return; }   /* 추천할 것이 없으면 칸을 만들지 않습니다 */
    css();
    if (!el) { el = document.createElement('section'); el.id = 'ds-reco'; el.setAttribute('aria-label', '이어서 써 보기'); el.setAttribute('data-ds-new', '2026-11-17'); }
    el.innerHTML = '<h3 data-fold-label="추천">이어서 써 보기</h3><ul>' + list.map(function (r) {
      return '<li><i style="background:' + DOT[r[1]] + '" aria-hidden="true"></i><b>' + esc(NAME[r[1]]) + '</b><p>' + esc(r[2]) + '</p><span class="ra"><a href="' + URL[r[1]] + '">' + esc(NAME[r[1]]) + ' 열기</a><button type="button" data-hide="' + r[0] + '">30일 동안 보지 않기</button></span></li>';
    }).join('') + '</ul><p class="rn">쌓인 기록의 개수와 가입할 때 고른 서비스만 보고 고릅니다. 나이·성별은 묻지 않습니다.</p>';
    place(el);
    el.onclick = function (e) { var b = e.target.closest && e.target.closest('[data-hide]'); if (!b) return; hide(b.getAttribute('data-hide')); load(); };
  }
  function load() {
    Promise.resolve(H.sb.rpc('ds_rec_state')).then(function (r) {
      if (!r || r.error || !r.data || !r.data.svc) return;
      var T = {}, k; for (k in r.data.svc) T[k] = (r.data.svc[k] && r.data.svc[k].total) || 0;
      var ints = []; try { ints = JSON.parse(localStorage.getItem('ds.interests') || '[]') || []; } catch (e) {}
      render(pick(T, function (k) { return k === 'cal' || !H.access || H.access[k] === true; }, ints));
    }, function () {});
  }
  function run(h) { H = h || window.DS_HOME; if (!H || !H.sb || started) return; started = true; setTimeout(load, 1200); }
  window.addEventListener('ds:home-ready', function (e) { run(e.detail); });
  if (window.DS_HOME) run(window.DS_HOME);
  window.DS_RECO = { pick: pick };
})();
