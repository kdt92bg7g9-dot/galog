/* DATASMITH 멤버십 공통 UI — 가입 마법사·계정 페이지가 함께 사용합니다.
   현재는 결제 없음: 유료 멤버십(Plus/Premium/Elite)은 Redeem Code로만 활성화됩니다. */
(function () {
  var ALL = ['livfolio', 'moapet', 'resume', 'workout'];   /* 서버(tier_info)에서 받은 목록으로 자동 갱신됩니다 */
  var LABEL = { livfolio: 'Asset', moapet: 'Pet', resume: 'CV', workout: 'Workout', cnc: 'C/C', business: 'Business' };
  var CAT = {
    livfolio: '\uac1c\uc778 \uc790\uc0b0 \u00b7 \uac00\uce58 \uad00\ub9ac',
    moapet: '\ubc18\ub824\ub3d9\ubb3c \ub77c\uc774\ud504 \u00b7 \ucf00\uc5b4 \uae30\ub85d',
    resume: '\uacbd\ub825 \u00b7 \uc804\ubb38\uc131 \uc544\uce74\uc774\ube0c',
    workout: '종합 운동 기록 · 분석 · 커뮤니티',
    cnc: '경조사 장부 · 주고받은 경조사비',
    business: '\ub9e4\ucd9c \u00b7 \uc190\uc775 \u00b7 \uc5c5\uc885\ubcc4 \uad00\ub9ac',
  };
  var PLANS = {
    free:    { name: 'Free',    svc: 0, desc: 'Business 제외 모든 서비스 · 7일 · 계정당 1회', price: '\ubb34\ub8cc \u00b7 7\uc77c' },
    plus:    { name: 'Plus',    svc: 1, desc: '\uc11c\ube44\uc2a4 1\uac1c \uc120\ud0dd', price: 'Redeem Code \ud65c\uc131\ud654' },
    premium: { name: 'Premium', svc: 2, desc: '\uc11c\ube44\uc2a4 2\uac1c \uc120\ud0dd', price: 'Redeem Code \ud65c\uc131\ud654' },
    elite:   { name: 'Elite',   svc: 3, desc: '서비스 3개 선택 (Business 제외)', price: 'Redeem Code \ud65c\uc131\ud654' },
    master:  { name: 'Master',  svc: 4, desc: '전체 서비스 이용 (Business 제외)', price: 'Redeem Code로만 활성화' },
    business: { name: 'Business', svc: 0, desc: 'Business \uc804\uc6a9 \u00b7 \ubcc4\ub3c4 \ub4f1\uae09', price: 'Redeem Code \ud65c\uc131\ud654' },
  };
  var ERR = {
    CODE_INVALID: '\uc720\ud6a8\ud558\uc9c0 \uc54a\uc740 \ucf54\ub4dc\uc785\ub2c8\ub2e4. \uc785\ub825\ud55c \ucf54\ub4dc\ub97c \ub2e4\uc2dc \ud655\uc778\ud574 \uc8fc\uc138\uc694.',
    CODE_EXPIRED: '\ub9cc\ub8cc\ub41c \ucf54\ub4dc\uc785\ub2c8\ub2e4. \uad00\ub9ac\ud300\uc5d0 \uc0c8 \ucf54\ub4dc\ub97c \ubb38\uc758\ud574 \uc8fc\uc138\uc694.',
    CODE_USED_UP: '\uc0ac\uc6a9 \ud69f\uc218\uac00 \ubaa8\ub450 \uc18c\uc9c4\ub41c \ucf54\ub4dc\uc785\ub2c8\ub2e4.',
    CODE_ALREADY_USED: '\uc774\ubbf8 \uc0ac\uc6a9\ud55c \ucf54\ub4dc\uc785\ub2c8\ub2e4.',
    SERVICE_SELECT_REQUIRED: '\uc774\uc6a9\ud560 \uc11c\ube44\uc2a4\ub97c \uc120\ud0dd\ud574 \uc8fc\uc138\uc694.',
    INVALID_SERVICE: '\uc11c\ube44\uc2a4 \uc120\ud0dd\uc774 \uc62c\ubc14\ub974\uc9c0 \uc54a\uc2b5\ub2c8\ub2e4.',
    LOGIN_REQUIRED: '\ub85c\uadf8\uc778\uc774 \ud544\uc694\ud569\ub2c8\ub2e4.',
    MEMBERSHIP_EXISTS: '\uc774\ubbf8 \uc720\ub8cc \uba64\ubc84\uc2ed\uc744 \uc774\uc6a9 \uc911\uc785\ub2c8\ub2e4.',
  };

  function applyInfo(i) {
    if (!i || !i.services) return;
    ALL.length = 0; i.services.forEach(function (x) { ALL.push(x.key); LABEL[x.key] = ({ livfolio: 'Asset', moapet: 'Pet', resume: 'CV', workout: 'Workout', cnc: 'C/C', business: 'Business' })[x.key] || x.label; });
    var n = i.n;
    PLANS.plus.svc = i.plus; PLANS.plus.desc = '서비스 ' + i.plus + '개 선택';
    PLANS.premium.svc = i.premium; PLANS.premium.desc = '서비스 ' + i.premium + '개 선택';
    PLANS.elite.svc = i.elite; PLANS.elite.desc = '서비스 ' + i.elite + '개 선택 (Business 제외)';
    PLANS.master.svc = i.master; PLANS.master.desc = '전체 ' + n + '개 서비스 이용 (Business 제외)';
  }
  function errText(m) {
    var mm = /^SERVICE_COUNT_(PLUS|PREMIUM|ELITE)$/.exec(m || '');
    if (mm) return '이용할 서비스 ' + PLANS[mm[1].toLowerCase()].svc + '개를 선택해 주세요.';
    return ERR[m];
  }
  var ready = Promise.resolve();
  try { ready = Promise.resolve(sbClient().rpc('tier_info')).then(function (r) { if (r && r.data) applyInfo(r.data); }).catch(function () {}); } catch (e) {}

  function sbClient() {
    if (!window.__liveraSb) {
      window.__liveraSb = window.supabase.createClient(
        'https://rnyfvhttbqkuaixotloc.supabase.co',
        'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-');
    }
    return window.__liveraSb;
  }

  function renderPlanCards(el, opts) {
    opts = opts || {};
    var cur = opts.currentTier;
    var html = '<div class="lvp-grid">';
    Object.keys(PLANS).forEach(function (k) {
      var p = PLANS[k];
      var price = cur === k ? '\ud604\uc7ac \uc774\uc6a9 \uc911' : p.price;
      html += '<button type="button" class="lvp-card' + (cur === k ? ' lvp-on' : '') + '" data-plan="' + k + '">'
        + '<span class="lvp-name">' + p.name + '</span>'
        + '<span class="lvp-price">' + price + '</span>'
        + '<span class="lvp-desc">' + p.desc + '</span></button>';
    });
    html += '</div>';
    el.innerHTML = html;
    el.querySelectorAll('.lvp-card').forEach(function (b) {
      b.addEventListener('click', function () {
        el.querySelectorAll('.lvp-card').forEach(function (x) { x.classList.remove('lvp-pick'); });
        b.classList.add('lvp-pick');
        if (opts.onPick) opts.onPick(b.getAttribute('data-plan'));
      });
    });
  }

  function renderServicePicker(el, opts) {
    opts = opts || {};
    var sel = (opts.selected || []).slice();
    (function draw() {
      el.innerHTML = ALL.map(function (s) {
        return '<label class="lvp-svc"><input type="checkbox" value="' + s + '" ' + (sel.indexOf(s) >= 0 ? 'checked' : '') + '> <b>' + LABEL[s] + '</b> <i>' + CAT[s] + '</i></label>';
      }).join('') + '<p class="lvp-hint">' + (opts.max ? '\ucd5c\ub300 ' + opts.max + '\uac1c \uc120\ud0dd' : '') + '</p>';
      el.querySelectorAll('input').forEach(function (c) {
        c.addEventListener('change', function () {
          if (c.checked) { if (opts.max && sel.length >= opts.max) { c.checked = false; return; } sel.push(c.value); }
          else sel = sel.filter(function (x) { return x !== c.value; });
          if (opts.onChange) opts.onChange(sel.slice());
        });
      });
    })();
    return { get: function () { return sel.slice(); } };
  }

  /* 결제(카드) 블록 — 결제 스위치가 꺼져 있거나 가격이 없으면 아무것도 그리지 않습니다(이용자에게 보이지 않음). */
  function payBlock(el, tier, getSvc, msg) {
    if (tier !== 'plus' && tier !== 'premium' && tier !== 'elite') return;
    var sb; try { sb = sbClient(); } catch (e) { return; }
    Promise.resolve(sb.rpc('payments_enabled')).then(function (r) {
      if (!(r && r.data === true)) return null;
      return sb.rpc('plan_prices_get');
    }).then(function (r) {
      if (!r || !r.data || !r.data.length) return;
      var pr = r.data.filter(function (x) { return x.tier === tier; });
      if (!pr.length) return;
      var box = document.createElement('div'); box.className = 'lvp-pay';
      box.innerHTML = '<p class="lvp-rd-label" style="margin-top:14px">\uacb0\uc81c\ub85c \uc2dc\uc791\ud558\uae30</p>' + pr.map(function (x) {
        return '<button type="button" class="lvp-rd-btn" data-cy="' + x.cycle + '">' + (x.cycle === 'year' ? '\uc5f0' : '\uc6d4') + ' ' + Number(x.amount_krw).toLocaleString() + '\uc6d0 \uacb0\uc81c</button>';
      }).join('');
      el.querySelector('.lvp-redeem').appendChild(box);
      box.querySelectorAll('[data-cy]').forEach(function (b) {
        b.addEventListener('click', async function () {
          msg.textContent = '';
          try {
            var o = await sb.rpc('create_order', { p_tier: tier, p_cycle: b.getAttribute('data-cy'), p_services: getSvc() });
            if (o.error) { var m = /SERVICE_COUNT_/.test(o.error.message || '') ? '\uc774\uc6a9\ud560 \uc11c\ube44\uc2a4\ub97c \ubaa8\ub450 \uc120\ud0dd\ud574 \uc8fc\uc138\uc694.' : '\uc8fc\ubb38\uc744 \ub9cc\ub4e4\uc9c0 \ubabb\ud588\uc2b5\ub2c8\ub2e4. \uc7a0\uc2dc \ud6c4 \ub2e4\uc2dc \uc2dc\ub3c4\ud574 \uc8fc\uc138\uc694.'; msg.textContent = m; return; }
            if (!window.DS_PAY) await new Promise(function (ok) { var t = document.createElement('script'); t.src = '/ds-pay.js'; t.onload = ok; t.onerror = ok; document.head.appendChild(t); });
            await window.DS_PAY.start(o.data);
          } catch (e) { msg.textContent = '\uacb0\uc81c \uc900\ube44 \uc911\uc785\ub2c8\ub2e4. \uc7a0\uc2dc \ud6c4 \ub2e4\uc2dc \uc2dc\ub3c4\ud574 \uc8fc\uc138\uc694.'; }
        });
      });
    }).catch(function () {});
  }

  /* Redeem Code \uc785\ub825 \ud654\uba74 — \uace7\uc744 \uc81c\uacf5\ud55c \ubb38\uad6c \uadf8\ub300\ub85c */
  function renderRedeemPanel(el, tier, opts) {
    opts = opts || {};
    var p = PLANS[tier] || PLANS.plus;
    var scope = tier === 'business' ? 'Business (\uc0ac\uc5c5\uc790\uc6a9 \uc804\uc6a9 \uc11c\ube44\uc2a4)'
      : tier === 'master' ? '전체 ' + ALL.length + '개 서비스 (Business 제외) — 서비스를 고를 필요가 없습니다'
      : '서비스 ' + p.svc + '개 선택 (전체 ' + ALL.length + '개 중)';
    el.innerHTML =
      '<div class="lvp-redeem">'
      + '<p class="lvp-rd-title">' + p.name + ' \uba64\ubc84\uc2ed \ud65c\uc131\ud654</p>'
      + '<p class="lvp-rd-scope">' + scope + '</p>'
      + (tier === 'master' || tier === 'business' ? '' : '<div class="lvp-svcbox"></div>')
      + '<label class="lvp-rd-label">Redeem Code</label>'
      + '<input type="text" class="lvp-rd-input" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false">'
      + '<button type="button" class="lvp-rd-btn">\ucf54\ub4dc \uc778\uc99d</button>'
      + '<p class="lvp-rd-msg" role="status"></p>'
      + '<p class="lvp-rd-help">\uba64\ubc84\uc2ed \uc774\uc6a9\uc744 \uc704\ud55c Redeem Code\uac00 \ud544\uc694\ud558\uc2e0\uac00\uc694? <a href="mailto:admin@datasmith.co.kr?subject=%5B%EC%9D%B4%EC%9A%A9%20%EC%BD%94%EB%93%9C%20%EB%AC%B8%EC%9D%98%5D&body=%EC%9D%B4%EC%9A%A9%20%EC%BD%94%EB%93%9C%28%EB%A9%A4%EB%B2%84%EC%8B%AD%29%20%EA%B4%80%EB%A0%A8%20%EB%AC%B8%EC%9D%98%EC%9E%85%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EC%9D%B4%EC%9A%A9%ED%95%98%EB%A0%A4%EB%8A%94%20%EC%84%9C%EB%B9%84%EC%8A%A4%C2%B7%EB%93%B1%EA%B8%89%3A%20%0A%E2%80%94%20%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%3A%20">\uad00\ub9ac\ud300\uc5d0 \ubb38\uc758\ud558\uae30</a></p>'
      + '</div>';
    var box = el.querySelector('.lvp-svcbox');
    var get = function () { return []; };
    if (box) get = renderServicePicker(box, { max: p.svc }).get;
    var msg = el.querySelector('.lvp-rd-msg');
    var btn = el.querySelector('.lvp-rd-btn');
    var input = el.querySelector('.lvp-rd-input');
    payBlock(el, tier, get, msg);
    btn.addEventListener('click', async function () {
      var code = (input.value || '').trim();
      msg.textContent = '';
      if (!code) { msg.textContent = 'Redeem Code\ub97c \uc785\ub825\ud574 \uc8fc\uc138\uc694.'; return; }
      btn.disabled = true;
      try {
        var r = await sbClient().rpc('redeem_code', { p_code: code, p_services: box ? get() : null });
        if (r.error) {
          msg.textContent = errText(r.error.message) || '\ucf54\ub4dc \uac80\uc99d\uc5d0 \uc2e4\ud328\ud588\uc2b5\ub2c8\ub2e4. \uc785\ub825\ud55c \ucf54\ub4dc\ub97c \ub2e4\uc2dc \ud655\uc778\ud574 \uc8fc\uc138\uc694.';
        } else {
          var d = r.data || {};
          input.value = '';
          msg.textContent = p.name + ' \uba64\ubc84\uc2ed\uc774 \ud65c\uc131\ud654\ub418\uc5c8\uc2b5\ub2c8\ub2e4.';
          if (opts.onSuccess) opts.onSuccess(d);
        }
      } catch (e) {
        msg.textContent = '\uc694\uccad\uc744 \ucc98\ub9ac\ud558\uc9c0 \ubabb\ud588\uc2b5\ub2c8\ub2e4. \uc7a0\uc2dc \ud6c4 \ub2e4\uc2dc \uc2dc\ub3c4\ud574 \uc8fc\uc138\uc694.';
      }
      btn.disabled = false;
    });
  }

  window.LIVERA_MEMBERSHIP = { ready: ready, PLANS: PLANS, ALL: ALL, LABEL: LABEL, CAT: CAT, ERR: ERR,
    renderPlanCards: renderPlanCards, renderServicePicker: renderServicePicker, renderRedeemPanel: renderRedeemPanel, sbClient: sbClient };

  var css = document.createElement('style');
  css.textContent = [
    '.lvp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;max-width:760px}',
    '.lvp-card{font:inherit;text-align:left;cursor:pointer;border:1px solid rgba(244,243,239,.16);background:transparent;color:inherit;padding:16px 14px;display:flex;flex-direction:column;gap:6px;white-space:normal;word-break:keep-all}',
    '.lvp-card.lvp-pick,.lvp-card:hover{border-color:currentColor}',
    '.lvp-name{font-weight:700;font-size:16px;letter-spacing:-.01em}.lvp-price{font-size:12.5px;font-weight:600;opacity:.85;margin-top:2px}.lvp-desc{font-size:12px;opacity:.65;line-height:1.6;margin-top:2px}',
    '.lvp-cur{font-size:9px;letter-spacing:.1em;border:1px solid currentColor;padding:2px 6px;width:fit-content}',
    '.lvp-svc{display:flex;align-items:center;gap:10px;font-size:13px;padding:12px 14px;border:1px solid rgba(128,128,128,.3);border-radius:10px;margin-top:8px;cursor:pointer;text-align:left;width:100%;box-sizing:border-box}',
    '.lvp-svc input{flex:0 0 18px;width:18px!important;height:18px!important;min-width:18px;margin:0!important;padding:0!important}.lvp-svc b{font-weight:700;white-space:nowrap}.lvp-svc i{margin-left:auto;text-align:right}',
    '.lvp-svc i{font-style:normal;opacity:.6;font-size:11px}.lvp-hint{font-size:11px;opacity:.6;margin-top:6px}',
    '.lvp-redeem{border:1px solid rgba(128,128,128,.3);padding:16px 14px;margin-top:8px}',
    '.lvp-rd-title{font-weight:700;font-size:14px}.lvp-rd-scope{font-size:11.5px;opacity:.7;margin-top:4px;line-height:1.7}',
    '.lvp-rd-label{display:block;font-size:11.5px;font-weight:600;opacity:.75;margin:14px 0 6px;letter-spacing:.06em}',
    '.lvp-rd-input{width:100%;font:inherit;font-size:14px;padding:11px 12px;border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;outline:none}',
    '.lvp-rd-input:focus{border-color:currentColor}',
    '.lvp-rd-btn{font:inherit;font-size:12px;font-weight:700;letter-spacing:.1em;padding:11px 18px;margin-top:10px;border:1px solid #F4F3EF;background:#F4F3EF;color:#0A0A0B;cursor:pointer;white-space:normal;word-break:keep-all;text-align:center}',
    '.lvp-rd-btn:hover{background:transparent;color:inherit}',
    '.lvp-rd-input{word-break:break-all}',
    '.lvp-rd-btn:disabled{opacity:.5;cursor:default}',
    '.lvp-rd-msg{font-size:12px;line-height:1.7;margin-top:10px;min-height:1em}',
    '.lvp-rd-help{font-size:11.5px;opacity:.75;margin-top:10px;line-height:1.7}.lvp-rd-help a{color:inherit;font-weight:700}',
    '@media (max-width:700px){.lvp-grid{grid-template-columns:1fr}}'
  ].join('');
  document.head.appendChild(css);
})();
