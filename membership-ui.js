/* DATASMITH 멤버십 공통 UI — 가입 마법사·계정 페이지가 함께 사용합니다.
   현재는 결제 없음: 유료 멤버십(Plus/Premium/Elite)은 Redeem Code로만 활성화됩니다. */
(function () {
  var ALL = ['asset', 'pet', 'cv', 'workout'];   /* 서버(tier_info)에서 받은 목록으로 자동 갱신됩니다 */
  var LABEL = { asset: 'Asset', pet: 'Pet', cv: 'CV', workout: 'Workout', envelope: 'Envelope', business: 'Business' };
  var CAT = {
    asset: '내 자산 · 가치 관리',
    pet: '반려동물 라이프 · 케어 기록',
    cv: '이력서 · 포트폴리오',
    workout: '종합 운동 기록 · 분석 · 커뮤니티',
    envelope: '경조사 장부 · 주고받은 경조사비',
    business: '매출 · 손익 · 업종별 관리',
  };
  var PLANS = {
    free:    { name: 'Free',    svc: 0, desc: 'Business 제외 모든 서비스 · 7일 · 계정당 1회', price: '무료 · 7일' },
    plus:    { name: 'Plus',    svc: 1, desc: '서비스 1개 선택', price: '이용 코드로 시작' },
    premium: { name: 'Premium', svc: 2, desc: '서비스 2개 선택', price: '이용 코드로 시작' },
    elite:   { name: 'Elite',   svc: 3, desc: '서비스 3개 선택 (Business 제외)', price: '이용 코드로 시작' },
    master:  { name: 'Master',  svc: 4, desc: '전체 서비스 이용 (Business 제외)', price: '이용 코드로 시작' },
    business: { name: 'Business', svc: 0, desc: 'Business 전용 · 별도 등급', price: '이용 코드로 시작' },
    super:   { name: 'Super',   svc: 0, desc: '전체 서비스 이용 (Business 포함)', price: '관리팀 문의 후 시작', info: true },
  };
  var ERR = {
    CODE_INVALID: '쓸 수 없는 코드입니다. 입력한 코드를 다시 확인해 주세요.',
    CODE_EXPIRED: '만료된 코드입니다. 관리팀에 새 코드를 문의해 주세요.',
    CODE_USED_UP: '사용 횟수를 모두 쓴 코드입니다.',
    CODE_ALREADY_USED: '이미 사용한 코드입니다.',
    CODE_BOUND_OTHER: '이 코드는 다른 계정에서 자동 발급된 코드라 이 계정에는 적용할 수 없습니다. 발급받은 계정으로 로그인해 주세요.',
    SERVICE_SELECT_REQUIRED: '이용할 서비스를 골라 주세요.',
    INVALID_SERVICE: '서비스 선택이 맞지 않습니다.',
    LOGIN_REQUIRED: '로그인이 필요합니다.',
    MEMBERSHIP_EXISTS: '이미 유료 멤버십을 이용 중입니다.',
  };

  function applyInfo(i) {
    if (!i || !i.services) return;
    ALL.length = 0; i.services.forEach(function (x) { ALL.push(x.key); LABEL[x.key] = ({ asset: 'Asset', pet: 'Pet', cv: 'CV', workout: 'Workout', envelope: 'Envelope', business: 'Business' })[x.key] || x.label; });
    var n = i.n;
    PLANS.plus.svc = i.plus; PLANS.plus.desc = '서비스 ' + i.plus + '개 선택';
    PLANS.premium.svc = i.premium; PLANS.premium.desc = '서비스 ' + i.premium + '개 선택';
    PLANS.elite.svc = i.elite; PLANS.elite.desc = '서비스 ' + i.elite + '개 선택 (Business 제외)';
    PLANS.master.svc = i.master; PLANS.master.desc = '전체 ' + n + '개 서비스 이용 (Business 제외)';
  }
  function errText(m) {
    var mm = /^SERVICE_COUNT_(PLUS|PREMIUM|ELITE)$/.exec(m || '');
    if (mm) return '이용할 서비스를 ' + PLANS[mm[1].toLowerCase()].svc + '개 골라 주세요.';
    return ERR[m];
  }
  var ready = Promise.resolve();
  try { ready = Promise.resolve(sbClient().rpc('tier_info')).then(function (r) { if (r && r.data) applyInfo(r.data); }).catch(function () {}); } catch (e) {}

  function sbClient() {
    if (!window.__dsSb) {
      window.__dsSb = window.supabase.createClient(
        'https://rnyfvhttbqkuaixotloc.supabase.co',
        'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-');
    }
    return window.__dsSb;
  }

  function renderPlanCards(el, opts) {
    opts = opts || {};
    var cur = opts.currentTier;
    var html = '<div class="lvp-grid">';
    Object.keys(PLANS).forEach(function (k) {
      var p = PLANS[k];
      var price = cur === k ? '현재 이용 중' : p.price;
      html += '<button type="button" class="lvp-card' + (cur === k ? ' lvp-on' : '') + (p.info ? ' lvp-info' : '') + '" data-plan="' + k + '"' + (p.info ? ' data-info="1"' : '') + '>'
        + '<span class="lvp-name">' + p.name + '</span>'
        + '<span class="lvp-price">' + price + '</span>'
        + '<span class="lvp-desc">' + p.desc + '</span></button>';
    });
    html += '</div>';
    el.innerHTML = html;
    el.querySelectorAll('.lvp-card').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-info')) return;   /* Super 는 안내용 카드(코드로 가입하는 등급이 아님) */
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
      }).join('') + '<p class="lvp-hint">' + (opts.max ? '최대 ' + opts.max + '개까지 고를 수 있습니다' : '') + '</p>';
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
      box.innerHTML = '<p class="lvp-rd-label" style="margin-top:14px">결제로 시작하기</p>' + pr.map(function (x) {
        return '<button type="button" class="lvp-rd-btn" data-cy="' + x.cycle + '">' + (x.cycle === 'year' ? '연' : '월') + ' ' + Number(x.amount_krw).toLocaleString() + '원 결제</button>';
      }).join('');
      el.querySelector('.lvp-redeem').appendChild(box);
      box.querySelectorAll('[data-cy]').forEach(function (b) {
        b.addEventListener('click', async function () {
          msg.textContent = '';
          try {
            var o = await sb.rpc('create_order', { p_tier: tier, p_cycle: b.getAttribute('data-cy'), p_services: getSvc() });
            if (o.error) { var m = /SERVICE_COUNT_/.test(o.error.message || '') ? '이용할 서비스를 모두 골라 주세요.' : '주문을 만들지 못했습니다. 잠시 뒤 다시 시도해 주세요.'; msg.textContent = m; return; }
            if (!window.DS_PAY) await new Promise(function (ok) { var t = document.createElement('script'); t.src = '/ds-pay.js'; t.onload = ok; t.onerror = ok; document.head.appendChild(t); });
            await window.DS_PAY.start(o.data);
          } catch (e) { msg.textContent = '결제를 준비하고 있습니다. 잠시 뒤 다시 시도해 주세요.'; }
        });
      });
    }).catch(function () {});
  }

  /* Redeem Code 입력 화면 — 곧을 제공한 문구 그대로 */
  function renderRedeemPanel(el, tier, opts) {
    opts = opts || {};
    var p = PLANS[tier] || PLANS.plus;
    var scope = tier === 'business' ? 'Business (사업자용 전용 서비스)'
      : tier === 'master' ? '전체 ' + ALL.length + '개 서비스 (Business 제외) — 서비스를 따로 고르지 않아도 됩니다'
      : '서비스 ' + p.svc + '개 선택 (전체 ' + ALL.length + '개 중)';
    el.innerHTML =
      '<div class="lvp-redeem">'
      + '<p class="lvp-rd-title">' + p.name + ' 멤버십 시작하기</p>'
      + '<p class="lvp-rd-scope">' + scope + '</p>'
      + (tier === 'master' || tier === 'business' ? '' : '<div class="lvp-svcbox"></div>')
      + '<label class="lvp-rd-label">이용 코드</label>'
      + '<input type="text" class="lvp-rd-input" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false">'
      + '<button type="button" class="lvp-rd-btn">코드 확인</button>'
      + '<p class="lvp-rd-msg" role="status"></p>'
      + '<p class="lvp-rd-help">멤버십 이용 코드가 필요하신가요? <a href="mailto:admin@datasmith.co.kr?subject=%5B%EC%9D%B4%EC%9A%A9%20%EC%BD%94%EB%93%9C%20%EB%AC%B8%EC%9D%98%5D&body=%EC%9D%B4%EC%9A%A9%20%EC%BD%94%EB%93%9C%28%EB%A9%A4%EB%B2%84%EC%8B%AD%29%20%EA%B4%80%EB%A0%A8%20%EB%AC%B8%EC%9D%98%EC%9E%85%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EC%9D%B4%EC%9A%A9%ED%95%98%EB%A0%A4%EB%8A%94%20%EC%84%9C%EB%B9%84%EC%8A%A4%C2%B7%EB%93%B1%EA%B8%89%3A%20%0A%E2%80%94%20%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%3A%20">관리팀에 문의하기</a></p>'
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
      if (!code) { msg.textContent = '이용 코드를 입력해 주세요.'; return; }
      btn.disabled = true;
      try {
        var r = await sbClient().rpc('redeem_code', { p_code: code, p_services: box ? get() : null });
        if (r.error) {
          msg.textContent = errText(r.error.message) || '코드를 확인하지 못했습니다. 입력한 코드를 다시 확인해 주세요.';
        } else {
          var d = r.data || {};
          input.value = '';
          msg.textContent = p.name + ' 멤버십이 시작됐습니다.';
          if (opts.onSuccess) opts.onSuccess(d);
        }
      } catch (e) {
        msg.textContent = '요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
      }
      btn.disabled = false;
    });
  }

  window.DS_MEMBERSHIP = { ready: ready, PLANS: PLANS, ALL: ALL, LABEL: LABEL, CAT: CAT, ERR: ERR,
    renderPlanCards: renderPlanCards, renderServicePicker: renderServicePicker, renderRedeemPanel: renderRedeemPanel, sbClient: sbClient };

  var css = document.createElement('style');
  css.textContent = [
    '.lvp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;max-width:760px}',
    '.lvp-card{font:inherit;text-align:left;cursor:pointer;border:1px solid rgba(244,243,239,.16);background:transparent;color:inherit;padding:16px 14px;display:flex;flex-direction:column;gap:6px;white-space:normal;word-break:keep-all}',
    '.lvp-card.lvp-pick,.lvp-card:hover{border-color:currentColor}',
    '.lvp-card.lvp-info{cursor:default}',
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
