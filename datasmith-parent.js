/* 「오늘」의 어르신 칸 · 우리 가족 카드(2026-11-27 대표 지시 「홈 기준으로 가족 공간 — 반려동물 · 아이 · 어르신 모두 함께」)
   - 어르신 기록은 돌봄 「어르신」 화면(/senior/ — 저장소 senior/)에서 합니다(같은 날 대표 결정 「시니어 화면 하나로 · 이름은 어르신」).
     이 파일은 그 화면이 이 기기에 남긴 작은 요약(localStorage ds.senior.sum.<계정> — 이름 · 숫자만)을 읽어 「오늘」 돌봄 줄 · 가족 건강 수첩에 보여 줄 뿐, 기록을 저장하지 않습니다.
   - 우리 가족 카드: 연결한 사람(ds_link_list)과 서로 함께 쓰는 것(반려동물 · 아이 · 어르신 · 가계부), 초대 링크(ds_link_invite_create).
   - 사용자가 쓴 글자는 esc() 로 거릅니다. */
(function () {
  if (window.DS_PARENT) return;
  var DAY = 864e5, COL = '#5E7A4C';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dk(t) { var d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dk(Date.now()); }
  function diff(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / DAY); }
  function icon(k, s) { return window.GR ? GR.icon(k, s || 18) : ''; }
  function ui() { return (window.DS_FAMILY && DS_FAMILY._ui) || null; }
  function toast(m) { var u = ui(); if (u) return u.toast(m); try { alert(m); } catch (e) {} }
  function uid() {
    try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sb-.*-auth-token$/.test(k)) { var v = JSON.parse(localStorage.getItem(k) || 'null'), u = v && (v.user || (v.currentSession && v.currentSession.user)); if (u && u.id) return u.id; } } } catch (e) {}
    return '';
  }
  function sb() { return (window.DS_FAMILY && DS_FAMILY.sb) || null; }
  function changed() { try { if (window.DS_FAMILY && typeof DS_FAMILY.onChange === 'function') DS_FAMILY.onChange(); } catch (e) {} }

  /* ---------- 어르신 화면이 남긴 요약 읽기 ---------- */
  function list() { if (window.DS_SENIOR_OFF !== false) return [];   /* 어르신 걷어냄(2026-11-28) */
    try { var o = JSON.parse(localStorage.getItem('ds.senior.sum.' + (uid() || 'guest')) || 'null'); return o && Array.isArray(o.ppl) ? o.ppl.filter(function (p) { return p && p.id; }) : []; } catch (e) { return []; } }
  function upcoming() {
    var T = today(), out = [];
    list().forEach(function (p) { (p.next || []).forEach(function (n) { if (n && n.d >= T) out.push({ src: 'parent', id: n.id || n.d, pid: p.id, who: p.name || '어르신', k: 'visit', t: n.t || '병원 일정', d: n.d, e: '' }); }); });
    return out;
  }
  function tilesForStrip() {
    var T = today();
    return list().map(function (p) { var v = p.visit ? diff(p.visit, T) : null, line = (v == null ? '방문 기록 없음' : v === 0 ? '오늘 방문' : '방문 ' + v + '일 전') + (p.bp ? ' · 혈압 ' + p.bp : '');
      return '<button type="button" class="fam-sc" data-href="/senior/?p=' + encodeURIComponent(p.id) + '" style="--c:' + COL + '"><span class="av">' + icon('heart', 20) + '</span><span class="tx"><b>' + esc(p.name || '어르신') + '</b><small>' + esc(line) + '</small></span></button>'; }).join('');
  }
  /* 돌볼 가족 추가: 반려동물 · 아이 · 어르신 고르기 */
  function whoChoose() {
    var u = ui(); if (!u) return;
    u.sheet('누구를 돌보시나요?', '<div class="pr-who">'
      + '<button type="button" data-href="/pet/?add=pet" style="--c:#3C5A73"><span class="ic">' + icon('paw', 22) + '</span><b>반려동물</b><small>밥 · 산책 · 건강</small></button>'
      + '<button type="button" data-href="/baby/?add=newkid" style="--c:#8C4A5E"><span class="ic">' + icon('baby', 22) + '</span><b>태아 · 영유아</b><small>임신 주차 · 수유 · 성장 기록</small></button>'
      + (window.DS_SENIOR_OFF !== false ? '' : '<button type="button" data-href="/senior/" style="--c:' + COL + '"><span class="ic">' + icon('heart', 22) + '</span><b>어르신</b><small>복약 · 혈압 · 방문</small></button>') + '</div>');
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-fam-inv],[data-fam-who]'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    if (b.hasAttribute('data-fam-inv')) return invite(b);
    if (b.hasAttribute('data-fam-who')) return whoChoose();
  }, true);

  /* ---------- 우리 가족(연결한 사람 · 함께 쓰는 것) ---------- */
  var FAM = { L: null, at: 0, busy: false };
  var SVN = [['pet', '반려동물', '#3C5A73'], ['baby', '태아 · 영유아', '#8C4A5E'], ['parent', '어르신', COL], ['asset', '가계부', '#A8432F']].filter(function (x) { return !(x[0] === 'parent' && window.DS_SENIOR_OFF !== false) && !(x[0] === 'asset' && window.DS_MONEY_OFF); });
  function familyCard() {
    var L = FAM.L, ok = L ? L.filter(function (x) { return x.status === 'accepted'; }) : [], wait = L ? L.filter(function (x) { return x.status === 'pending' && !x.mine; }).length : 0;
    if (!L || Date.now() - FAM.at > 60000) setTimeout(famLoad, 0);
    var body;
    if (!L) body = '<span class="sub">불러오는 중입니다</span>';
    else if (!ok.length) body = '<span class="sub">가족을 초대하면 반려동물 · 아이 기록을 함께 볼 수 있습니다.</span>';
    else body = '<div class="fam-ppl">' + ok.slice(0, 8).map(function (x) {
      var on = SVN.filter(function (v) { return (x.my || {})[v[0]] || (x.their || {})[v[0]]; });
      return '<a class="fam-pp" href="/account.html#share"><span class="av">' + esc(((/[가-힣A-Za-z0-9]/.exec(String(x.name || '').replace(/^\(예시\)\s*/, '')) || ['가'])[0])) + '</span><span class="tx"><b>' + esc(x.name || '연결한 사람') + '</b><span class="ch">' + (on.length ? on.map(function (v) { return '<i style="--c:' + v[2] + '">' + v[1] + '</i>'; }).join('') : '<small>함께 쓰는 기록 없음</small>') + '</span></span><span class="go" aria-hidden="true">›</span></a>'; }).join('') + '</div>';
    return '<div class="card fam-card" id="fam-people" data-ds-new="2026-11-27"><div class="row"><b style="font-size:15px">우리 가족</b>' + (ok.length ? '<span class="sub">' + ok.length + '명</span>' : '') + '</div>' + body
      + (wait ? '<a class="btn ghost" href="/account.html#share" style="text-align:center">받은 연결 요청 ' + wait + '건 ›</a>' : '')
      + '<div class="fam-act"><button type="button" class="btn" data-fam-inv="1" data-ds-new="2026-11-27" style="background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:transparent">가족 초대하기</button><a class="btn ghost" href="/account.html#share" style="display:inline-flex;align-items:center;justify-content:center">함께 쓰기 설정</a></div><div id="fam-invout"></div></div>';
  }
  async function famLoad() {
    var c = sb(); if (!c || FAM.busy) return; FAM.busy = true;
    try { var r = await c.rpc('ds_link_list'); if (!r.error) { var n = JSON.stringify(r.data || []), o = JSON.stringify(FAM.L || null); FAM.L = Array.isArray(r.data) ? r.data : []; FAM.at = Date.now(); if (n !== o) changed(); } } catch (e) {}
    FAM.busy = false;
  }
  async function invite(btn) {
    var c = sb(), out = document.getElementById('fam-invout'); if (!c || !out) return toast('잠시 뒤 다시 해 주시길 바랍니다');
    btn.disabled = true;
    try {
      var r = await c.rpc('ds_link_invite_create'); if (r.error) throw r.error;
      var url = 'https://galog.kr/login.html?mode=up&link=' + encodeURIComponent(r.data);
      out.innerHTML = '<p class="sub" style="overflow-wrap:anywhere;margin:4px 0">' + esc(url) + '</p><div class="fam-act"><button type="button" class="btn ghost" id="famInvCp">링크 복사</button>' + (navigator.share ? '<button type="button" class="btn ghost" id="famInvSh">보내기</button>' : '') + '</div><span class="sub">받은 분이 이 링크로 가입 · 로그인하면 연결됩니다. 함께 쓸 기록은 서로 고른 것만 보입니다. 링크는 한 사람이 30일 동안 쓸 수 있습니다.</span>';
      document.getElementById('famInvCp').onclick = function () { try { navigator.clipboard.writeText(url).then(function () { toast('초대 링크를 복사했습니다'); }, function () { toast(url); }); } catch (e) { toast(url); } };
      var sh = document.getElementById('famInvSh'); if (sh) sh.onclick = function () { navigator.share({ title: '가록 가족 초대', text: '가록에서 함께 기록하려고 초대합니다. 이 링크로 가입하면 바로 연결됩니다.', url: url }).catch(function () {}); };
      /* 링크를 만들자마자 휴대폰 공유 창을 엶(2026-11-27 대표 「링크 생성과 동시에 다른 어플로 공유」) — 막히거나 닫으면 위 「보내기 · 링크 복사」로 다시 */
      if (navigator.share) navigator.share({ title: '가록 가족 초대', text: '가록에서 함께 기록하려고 초대합니다. 이 링크로 가입하면 바로 연결됩니다.', url: url }).catch(function () {});
    } catch (e) { btn.disabled = false; toast('초대 링크를 만들지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }
  }

  (function css() {
    var st = document.createElement('style'); st.id = 'pr-css';
    st.textContent = '#fam-sh .sh>*{flex-shrink:0}.pr-pick{display:flex;gap:8px;overflow-x:auto;padding-bottom:2px}.pr-pick button{flex:none;min-height:44px;padding:0 16px;border-radius:999px;border:1.5px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:15px;font-weight:700;cursor:pointer}.pr-pick button.on{border-color:' + COL + ';background:' + COL + ';color:#fff}.pr-pick small{font-weight:500;opacity:.8}'
      + '.pr-sum{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.pr-sum span{display:flex;flex-direction:column;gap:4px;padding:10px 8px;border-radius:14px;background:color-mix(in srgb,' + COL + ' 9%,var(--u-surf))}.pr-sum small{font-size:12px;color:var(--u-ink2);display:flex;align-items:center;gap:3px}.pr-sum b{font-size:18px;font-weight:800;color:' + COL + ';white-space:nowrap}'
      + '.pr-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}.pr-grid button{display:flex;flex-direction:column;align-items:center;gap:6px;min-height:78px;padding:10px 4px;border-radius:16px;border:1px solid var(--u-hair);background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:13px;font-weight:700;cursor:pointer;word-break:keep-all;text-align:center}.pr-grid .ic,.pr-who .ic{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;background:var(--c);color:#fff}'
      + '.pr-row{display:flex;align-items:baseline;justify-content:space-between;gap:8px}.pr-row b{font-size:15px}.pr-row small{font-size:12.5px;color:var(--u-mid)}.pr-day{font-size:13px;font-weight:800;color:var(--u-ink2);margin:6px 2px 0}'
      + '.pr-chart{display:flex;flex-direction:column;gap:6px;padding:12px;border-radius:16px;border:1px solid var(--u-hair)}.pr-chart svg{width:100%;height:auto}'
      + '.pr-box{display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:16px;border:1.5px solid ' + COL + '}.pr-box>b{font-size:15px}'
      + '.pr-who{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:10px}.pr-who button{display:flex;flex-direction:column;align-items:center;gap:6px;padding:16px 6px;border-radius:18px;border:1px solid var(--u-hair);background:var(--u-surf);color:var(--u-ink);font:inherit;cursor:pointer}.pr-who b{font-size:16px}.pr-who small{font-size:12px;color:var(--u-mid);text-align:center;word-break:keep-all}'
      + '.fam-ppl{display:flex;flex-direction:column;gap:6px}.fam-pp{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 12px;border-radius:14px;border:1px solid var(--u-hair);color:var(--u-ink);text-decoration:none}.fam-pp .av{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:var(--u-hair);font-weight:800}.fam-pp .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}.fam-pp .tx b{font-size:15px}.fam-pp .ch{display:flex;flex-wrap:wrap;gap:4px}.fam-pp .ch i{font-style:normal;font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px;color:#fff;background:var(--c)}.fam-pp .ch small{font-size:12.5px;color:var(--u-mid)}.fam-pp .go{color:var(--u-mid);font-size:20px}'
      + '#fam-sh input[type=time]{min-height:50px;border-radius:14px;border:1.5px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink);font:inherit;font-size:16px;padding:0 14px}#fam-sh .two .fld{flex:1;min-width:0}#fam-sh .two input{width:100%;box-sizing:border-box}#fam-sh .pr-pick button:focus-visible,#fam-sh .pr-grid button:focus-visible,.fam-pp:focus-visible{outline:2px solid var(--u-ink);outline-offset:2px}';
    document.head.appendChild(st);
  })();

  function famCount() { if (!FAM.L || Date.now() - FAM.at > 60000) setTimeout(famLoad, 0); return FAM.L ? FAM.L.filter(function (x) { return x.status === 'accepted'; }).length : null; }   /* 「오늘」 우리 가족 위젯 칸(2026-11-28) */
  window.DS_PARENT = { famCount: famCount, list: list, upcoming: upcoming, choose: whoChoose, stripTiles: tilesForStrip, familyCard: familyCard };
})();
