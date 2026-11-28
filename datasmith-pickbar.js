/* 맨 위 고르기 줄 — 가계부(공간 형태 .spmode) · 돌봄(아이 .sf-petbar) 공통(2026-11-23 대표 「가계부 · 다이어리 공통 기능 묶기」).
   단추 모양(점 + 이름, 고른 것 표시, 맨 끝 ＋)은 여기 한 곳에서 만들고, 색 · 크기는 서비스마다 지금 CSS(class 이름)를 그대로 씁니다.
   DS_PICKBAR.html({ items: [{ label, on, attrs, color, extra }], itemCls, role, wrap, add: { attrs, aria, cls, style } })
   DS_PICKBAR.place(id, cls, aria, html) — 탭 줄(#ds-tabs) 바로 위에 줄을 두고 내용만 바꿈(같으면 그대로) */
(function () {
  if (window.DS_PICKBAR) return;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function html(o) {
    var tab = o.role === 'tab';
    return (o.items || []).map(function (it) {
      var cls = [o.itemCls || '', it.on ? 'on' : ''].filter(Boolean).join(' ');
      return '<button type="button"' + (tab ? ' role="tab" aria-selected="' + !!it.on + '"' : ' aria-pressed="' + !!it.on + '"') + ' ' + (it.attrs || '') + (cls ? ' class="' + cls + '"' : '') + (it.color ? ' style="--sp:' + it.color + '"' : '') + '><i aria-hidden="true">' + (it.lead || '') + '</i>' + (o.wrap ? '<span>' + esc(it.label) + '</span>' : esc(it.label)) + (it.extra || '') + '</button>';
    }).join('') + (o.add ? '<button type="button"' + (o.add.cls ? ' class="' + esc(o.add.cls) + '"' : '') + ' ' + (o.add.attrs || '') + ' aria-label="' + esc(o.add.aria || '추가') + '"' + (o.add.style ? ' style="' + esc(o.add.style) + '"' : '') + '>＋</button>' : '');
  }
  /* 프로필 카드(2026-11-25 리디자인 — 시안 「프로필 카드」, 대표 「네 탭 모두 같은 자리 · 2개 이상이면 전환 · 수정 · 추가 · 삭제」):
     위에 그림 · 이름 · 한 줄 소개 · 「수정」, 그 아래 딱지, 맨 아래 고르기 줄(html 과 같은 단추 · 같은 속성 — 누르는 동작은 서비스 것 그대로).
     DS_PICKBAR.card({ av, avColor, name, sub, tags: [], edit: { attrs, aria }, bar: html({...}) 결과 }) */
  function card(o) {
    return '<div class="gpc"' + (o.color ? ' style="--gpc:' + o.color + '"' : '') + '><div class="gpc-top">' + (o.avBtn ? '<button type="button" class="gpc-av gpc-avb" ' + (o.avBtn.attrs || '') + ' aria-label="' + esc(o.avBtn.aria || '사진') + '">' + (o.av || '') + '</button>' : '<span class="gpc-av" aria-hidden="true">' + (o.av || '') + '</span>') + '<span class="gpc-tx"><b>' + esc(o.name || '') + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') + '</span>'
      + (o.edit ? '<button type="button" class="gpc-ed" ' + (o.edit.attrs || '') + ' aria-label="' + esc(o.edit.aria || '수정') + '" data-gpc-edit="1">' + esc(o.edit.label || '수정') + '</button>' : '') + '</div>'
      + (o.tags && o.tags.length ? '<div class="gpc-tags">' + o.tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' : '')
      + (o.bar ? '<div class="gpc-bar">' + o.bar + '</div>' : '') + '</div>';
  }
  var last = {};
  function place(id, cls, aria, h) {
    var tabs = document.getElementById('ds-tabs'), bar = document.getElementById(id);
    if (!tabs || !h) { if (bar) bar.hidden = true; return null; }
    if (!bar) { bar = document.createElement('div'); bar.id = id; bar.className = cls; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', aria); }
    if (bar.nextSibling !== tabs) tabs.parentNode.insertBefore(bar, tabs);
    bar.hidden = false; if (last[id] !== h) { bar.innerHTML = h; last[id] = h; }
    return bar;
  }
  /* 돌봄 하나로(2026-11-27 대표 결정 「돌봄 위주 서비스」 2단계): 반려동물 화면 고르기 줄에 아이를, 육아 화면 고르기 줄에 반려동물을 함께 보입니다.
     각 화면이 이 기기에 남긴 요약(DS_CROSS — 이름 · 사진 작은 그림만)을 읽고, 누르면 그 화면의 그 대상으로 갑니다(?kid= · ?pet=). 기록은 섞지 않습니다. */
  /* 어르신(어른)도 함께(2026-11-28 대표 「여기 어른도 추가하는 게 맞지 않을까」): 어르신 화면이 이 기기에 남긴 요약(ds.senior.sum.<계정> — 이름만)을 읽어 누르면 어르신 화면으로 */
  function parents() {
    var L = [];
    try {
      if (window.DS_PARENT && DS_PARENT.list) L = DS_PARENT.list();
      else {
        /* 로그인 정보는 user 또는 currentSession.user 에 있습니다(어르신 화면과 같은 방식 — 2026-11-28 대표 「어른도 안 나와 있고」: user 만 보던 탓에 어르신이 빠지던 것) */
        var uid = ''; Object.keys(localStorage).forEach(function (k) { if (!uid && /^sb-.*-auth-token$/.test(k)) { try { var t = JSON.parse(localStorage.getItem(k) || 'null'), u = t && (t.user || (t.currentSession && t.currentSession.user)); uid = (u && u.id) || ''; } catch (e) {} } });
        if (window.DS_SENIOR_OFF !== false) return [];   /* 어르신 걷어냄(2026-11-28) */ var o = JSON.parse(localStorage.getItem('ds.senior.sum.' + (uid || 'guest')) || 'null'); L = o && Array.isArray(o.ppl) ? o.ppl : [];
      }
    } catch (e) { L = []; }
    return L.filter(function (p) { return p && p.id; }).map(function (p) { var url = '/senior/?p=' + encodeURIComponent(p.id); return { label: p.name || '어르신', on: false, color: '#5E7A4C', attrs: 'data-care-go="' + esc(url) + '" title="어르신 화면으로"', extra: '<small class="gpb-lab">어르신</small>' }; });
  }
  function others(svc) {
    var o = {}; try { o = (window.DS_CROSS && DS_CROSS.all) ? DS_CROSS.all() : JSON.parse(localStorage.getItem('ds.cross.v1') || '{}') || {}; } catch (e) { o = {}; }
    var other = svc === 'pet' ? 'baby' : 'pet', m = o[other] || {};
    return Object.keys(m).filter(function (id) { var r = m[id]; return r && r.name && r.at && Date.now() - r.at < 60 * 864e5; }).map(function (id) {
      var url = other === 'baby' ? '/baby/?kid=' + encodeURIComponent(id) : '/pet/?pet=' + encodeURIComponent(id);
      return { label: m[id].name, on: false, color: other === 'baby' ? '#8C4A5E' : '#3C5A73', attrs: 'data-care-go="' + esc(url) + '" title="' + esc(other === 'baby' ? '육아 화면으로' : '반려동물 화면으로') + '"', extra: m[id].lab ? '<small class="gpb-lab">' + esc(m[id].lab) + '</small>' : '' };   /* 2026-11-27 대표: 「반려 · 육아」 대신 강아지 · 고양이 · 아기처럼 */
    }).concat(parents());
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-care-go]'); if (!b) return; e.preventDefault(); e.stopPropagation(); var u = b.getAttribute('data-care-go'); if (/^\/(pet|baby|senior)\/\?(pet|kid|p)=/.test(u)) location.href = u; }, true);
  window.DS_PICKBAR = { html: html, place: place, esc: esc, card: card, others: others };
})();
