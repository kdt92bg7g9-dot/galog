/* DATASMITH 플랜 공통 UI — 가입 마법사·계정 페이지가 함께 사용합니다.
   현재는 결제 없음: 유료 플랜(견습/숙련/달인)은 이용 코드로만 활성화됩니다. */
(function () {
  var ALL = ['asset', 'pet', 'cv', 'workout'];   /* 서버(tier_info)에서 받은 목록으로 자동 갱신됩니다 */
  var LABEL = { asset: '가계부 (Asset)', pet: '반려동물 (Pet)', cv: '이력서 (CV)', workout: '운동 (Workout)', envelope: '경조사 (Envelope)', business: '매출·손익 (Business)', project: '계획서 (Project)' };   /* 2026-11-17 대표 지시: 계획서도 서비스 하나 — 체험에는 포함, 유료 플랜에서는 골라야 씀(서버 목록에 project 가 들어온 뒤부터 고르는 목록에 나옴) */
  var CAT = {
    asset: '함께 사용하는 가계부',
    pet: '반려동물 라이프 · 케어 기록',
    cv: '이력서 · 포트폴리오',
    workout: '종합 운동 기록 · 분석 · 커뮤니티',
    envelope: '경조사 장부 · 주고받은 경조사비',
    business: '매출 · 손익 · 업종별 관리',
    project: '계획서 · 큰 일 준비',
  };
  var PLANS = {
    free:    { name: '입문',    svc: 0, desc: 'Business 제외 모든 서비스 · 7일 · 계정당 1회', price: '무료 · 7일' },
    plus:    { name: '견습',    svc: 1, desc: '서비스 1개 선택', price: '이용 코드로 시작' },
    premium: { name: '숙련', svc: 2, desc: '서비스 2개 선택', price: '이용 코드로 시작' },
    elite:   { name: '달인',   svc: 3, desc: '서비스 3개 선택 (Business 제외)', price: '이용 코드로 시작' },
    master:  { name: '명장',  svc: 4, desc: '전체 서비스 이용 (Business 제외)', price: '이용 코드로 시작' },
    business: { name: 'Business', svc: 0, desc: 'Business 전용 · 별도 등급', price: '이용 코드로 시작' },
    super:   { name: '장인',   svc: 0, desc: '전체 서비스 이용 (Business 포함)', price: '관리팀 문의 후 시작', info: true },
  };
  var ERR = {
    CODE_INVALID: '쓸 수 없는 코드입니다. 입력한 코드를 다시 확인해 주시길 바랍니다.',
    CODE_EXPIRED: '만료된 코드입니다. 관리팀에 새 코드를 문의해 주시길 바랍니다.',
    CODE_USED_UP: '사용 횟수를 모두 쓴 코드입니다.',
    CODE_ALREADY_USED: '이미 사용한 코드입니다.',
    CODE_BOUND_OTHER: '이 코드는 다른 계정에서 자동 발급된 코드라 이 계정에는 적용할 수 없습니다. 발급받은 계정으로 로그인해 주시길 바랍니다.',
    SERVICE_SELECT_REQUIRED: '이용할 서비스를 골라 주시길 바랍니다.',
    INVALID_SERVICE: '서비스 선택이 맞지 않습니다.',
    LOGIN_REQUIRED: '로그인이 필요합니다.',
    MEMBERSHIP_EXISTS: '이미 유료 플랜을 이용 중입니다.',
  };

  function applyInfo(i) {
    if (!i || !i.services) return;
    PJ_SVC = i.services.some(function (x) { return x.key === 'project'; });
    ALL.length = 0; i.services.forEach(function (x) { ALL.push(x.key); LABEL[x.key] = ({ asset: '가계부 (Asset)', pet: '반려동물 (Pet)', cv: '이력서 (CV)', workout: '운동 (Workout)', envelope: '경조사 (Envelope)', business: '매출·손익 (Business)', project: '계획서 (Project)' })[x.key] || x.label; });
    var n = i.n;
    PLANS.plus.svc = i.plus; PLANS.plus.desc = '서비스 ' + i.plus + '개 선택';
    PLANS.premium.svc = i.premium; PLANS.premium.desc = '서비스 ' + i.premium + '개 선택';
    PLANS.elite.svc = i.elite; PLANS.elite.desc = '서비스 ' + i.elite + '개 선택 (Business 제외)';
    PLANS.master.svc = i.master; PLANS.master.desc = '전체 ' + n + '개 서비스 이용 (Business 제외)';
  }
  function errText(m) {
    var mm = /^SERVICE_COUNT_(PLUS|PREMIUM|ELITE)$/.exec(m || '');
    if (mm) return '이용할 서비스를 ' + PLANS[mm[1].toLowerCase()].svc + '개 골라 주시길 바랍니다.';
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

  /* 가입 화면용: welcome 의 등급 카드와 같은 모양. 눌러서 고릅니다. */
  var KO = true;   /* 2026-11-16: 계획서 안내는 영어판에도 */
  /* 계획서(Project, 2026-11-16 대표 지시): 무료 플랜을 포함한 모든 플랜에 기본 포함 — 일곱째 칸(남보라)은 늘 켜 둡니다. 한국어판만 */
  /* 2026-11-17 대표 지시: 계획서도 서비스 하나(체험에는 포함, 유료 플랜에서는 골라야 씀). 서버 서비스 목록에 project 가 들어온 뒤(PJ_SVC — sql/1196 운영 적용)부터 새 안내·새 막대로 바뀌고, 그 전에는 지금 약관대로(플랜 이용 중 함께) 보입니다 */
  var PJ_SVC = false;
  function pjNote() { return '<p class="lvp-pj" data-ds-new="2026-11-16" style="margin:10px 0 0;font-size:12.5px;line-height:1.6;color:var(--u-mid,var(--mid))"><i style="display:inline-block;width:9px;height:9px;border-radius:50%;background:#9AA6F2;margin-right:6px;vertical-align:0"></i>' + (PJ_SVC ? '계획서(Project)도 서비스 하나입니다. 7일 무료 체험에는 함께 들어 있고, 유료 플랜에서는 고른 서비스에 계획서가 있어야 쓸 수 있습니다. 적어 둔 기록은 그대로 보관됩니다. 기준은 이용약관을 따르며 바뀔 수 있습니다.' : '계획서(Project)는 7일 무료 체험 기간과 플랜을 이용하는 동안 쓸 수 있습니다. 체험이 끝난 뒤에는 플랜을 이용해야 하며, 적어 둔 기록은 그대로 보관됩니다. 기준은 이용약관을 따르며 바뀔 수 있습니다.') + '</p>'; }
  var TIER_LV = { free: 0, plus: 1, premium: 2, elite: 3, master: 4, business: 3, super: 5 };
  var TIER_ON6 = { free: [1,1,1,1,1,0], plus: [1,0,0,0,0,0], premium: [1,1,0,0,0,0], elite: [1,1,1,0,0,0], master: [1,1,1,1,1,0], business: [0,0,0,0,0,1], super: [1,1,1,1,1,1] };   /* 전환 전: 여섯 칸 + 늘 켜진 계획서 칸 */
  /* 전환 뒤 막대 일곱: 고를 수 있는 서비스 여섯(가계부·반려동물·이력서·운동·경조사·계획서) + Business. 개수만큼 켭니다 */
  var TIER_ON7 = { free: [1,1,1,1,1,1,0], plus: [1,0,0,0,0,0,0], premium: [1,1,0,0,0,0,0], elite: [1,1,1,0,0,0,0], master: [1,1,1,1,1,1,0], business: [0,0,0,0,0,0,1], super: [1,1,1,1,1,1,1] };
  function tierShort(k) {
    var p = PLANS[k];
    if (k === 'free') return 'Business 제외 · 7일 체험';
    if (k === 'master') return '전체 · Business 제외';
    if (k === 'business') return 'Business 전용';
    if (k === 'super') return '전체 · Business 포함';
    return '서비스 ' + p.svc + '개';
  }
  function tierChip(k) { return k === 'free' ? '가입하면 바로' : (k === 'super' ? '관리팀 문의' : '이용 코드'); }
  function renderTierCards(el, opts) {
    var html = '<div class="lvt-grid" role="radiogroup" aria-label="플랜 선택">';
    Object.keys(PLANS).forEach(function (k) {
      var p = PLANS[k], lv = TIER_LV[k];
      html += '<button type="button" class="lvt lvp-card' + (p.info ? ' lvp-info' : '') + '" role="radio" aria-checked="false" data-plan="' + k + '" data-lv="' + lv + '"' + (k === 'business' ? ' data-biz="1"' : '') + (p.info ? ' data-info="1" aria-disabled="true"' : '') + ' style="--lv:' + lv + '">'
        + '<span class="lvt-in">' + (lv >= 4 ? '<span class="lvt-sp" aria-hidden="true"><b></b><b></b><b></b></span>' : '')
        + '<span class="lvt-ck" aria-hidden="true"></span>'
        + '<span class="lvt-n">' + p.name + '</span>'
        + '<span class="lvt-m" aria-hidden="true">' + (PJ_SVC ? TIER_ON7 : TIER_ON6)[k].map(function (o) { return '<i' + (o ? ' class="on"' : '') + '></i>'; }).join('') + (KO && !PJ_SVC ? '<i class="on" style="background:#8E8E96;border-color:#8E8E96;box-shadow:none"></i>' : '') + '</span>'
        + '<span class="lvt-d">' + tierShort(k) + '</span>'
        + '<span class="lvt-h">' + tierChip(k) + '</span></span></button>';
    });
    el.innerHTML = html + '</div>' + (KO ? pjNote() : '');
    var grid = el.firstChild;
    el.querySelectorAll('.lvt').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-info')) return;
        el.querySelectorAll('.lvt').forEach(function (x) { x.classList.remove('lvp-pick'); x.setAttribute('aria-checked', 'false'); });
        b.classList.add('lvp-pick'); b.setAttribute('aria-checked', 'true'); grid.classList.add('has-pick');
        if (opts.onPick) opts.onPick(b.getAttribute('data-plan'));
      });
    });
  }

  function renderPlanCards(el, opts) {
    opts = opts || {};
    if (opts.style === 'tier') return renderTierCards(el, opts);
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
    html += '</div>' + (KO ? pjNote() : '');
    el.innerHTML = html;
    el.querySelectorAll('.lvp-card').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('data-info')) return;   /* 장인은 안내용 카드(코드로 가입하는 등급이 아님) */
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
            if (o.error) { var m = /SERVICE_COUNT_/.test(o.error.message || '') ? '이용할 서비스를 모두 골라 주시길 바랍니다.' : '주문을 만들지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.'; msg.textContent = m; return; }
            if (!window.DS_PAY) await new Promise(function (ok) { var t = document.createElement('script'); t.src = '/ds-pay.js'; t.onload = ok; t.onerror = ok; document.head.appendChild(t); });
            await window.DS_PAY.start(o.data);
          } catch (e) { msg.textContent = '결제를 준비하고 있습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.'; }
        });
      });
    }).catch(function () {});
  }

  /* 이용 코드 입력 화면 — 곧을 제공한 문구 그대로 */
  function renderRedeemPanel(el, tier, opts) {
    opts = opts || {};
    var p = PLANS[tier] || PLANS.plus;
    var scope = tier === 'business' ? 'Business (사업자용 전용 서비스)'
      : tier === 'master' ? '전체 ' + ALL.length + '개 서비스 (Business 제외) — 서비스를 따로 고르지 않아도 됩니다'
      : '서비스 ' + p.svc + '개 선택 (전체 ' + ALL.length + '개 중)';
    el.innerHTML =
      '<div class="lvp-redeem">'
      + '<p class="lvp-rd-title">' + p.name + ' 플랜 시작하기</p>'
      + '<p class="lvp-rd-scope">' + scope + '</p>'
      + (tier === 'master' || tier === 'business' ? '' : '<div class="lvp-svcbox"></div>')
      + '<label class="lvp-rd-label">이용 코드</label>'
      + '<input type="text" class="lvp-rd-input" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false">'
      + '<button type="button" class="lvp-rd-btn">코드 확인</button>'
      + '<p class="lvp-rd-msg" role="status"></p>'
      + '<p class="lvp-rd-help">플랜 이용 코드가 필요하십니까? <a href="mailto:admin@datasmith.co.kr?subject=%5B%EC%9D%B4%EC%9A%A9%20%EC%BD%94%EB%93%9C%20%EB%AC%B8%EC%9D%98%5D&body=%EC%9D%B4%EC%9A%A9%20%EC%BD%94%EB%93%9C%28%EB%A9%A4%EB%B2%84%EC%8B%AD%29%20%EA%B4%80%EB%A0%A8%20%EB%AC%B8%EC%9D%98%EC%9E%85%EB%8B%88%EB%8B%A4.%0A%0A%E2%80%94%20%EA%B0%80%EC%9E%85%ED%95%9C%20%EC%9D%B4%EB%A9%94%EC%9D%BC%3A%20%0A%E2%80%94%20%EC%9D%B4%EC%9A%A9%ED%95%98%EB%A0%A4%EB%8A%94%20%EC%84%9C%EB%B9%84%EC%8A%A4%C2%B7%EB%93%B1%EA%B8%89%3A%20%0A%E2%80%94%20%EB%AC%B8%EC%9D%98%20%EB%82%B4%EC%9A%A9%3A%20">관리팀에 문의하기</a></p>'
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
      if (!code) { msg.textContent = '이용 코드를 입력해 주시길 바랍니다.'; return; }
      btn.disabled = true;
      try {
        var r = await sbClient().rpc('redeem_code', { p_code: code, p_services: box ? get() : null });
        if (r.error) {
          msg.textContent = errText(r.error.message) || '코드를 확인하지 못했습니다. 입력한 코드를 다시 확인해 주시길 바랍니다.';
        } else {
          var d = r.data || {};
          input.value = '';
          msg.textContent = p.name + ' 플랜이 시작됐습니다.';
          if (opts.onSuccess) opts.onSuccess(d);
        }
      } catch (e) {
        msg.textContent = '요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.';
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
    '@media (max-width:700px){.lvp-grid{grid-template-columns:1fr}}',
    "@property --ltg{syntax:'<angle>';inherits:false;initial-value:0deg}",
    ".lvt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:10px}",
    ".lvt.lvp-card{position:relative;font:inherit;cursor:pointer;border:0;border-radius:20px;padding:1.5px;background:rgba(244,243,239,.14);min-height:150px;display:flex;isolation:isolate;color:#F4F3EF;text-align:center;white-space:normal;transition:transform .25s cubic-bezier(.2,1.3,.3,1),opacity .25s}",
    ".lvt-in{position:relative;flex:1;border-radius:18.5px;background:linear-gradient(180deg,#1A1A1E,#111113);padding:16px 8px 13px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:8px;overflow:hidden}",
    ".lvt-n{font-size:calc(15.5px + var(--lv)*.7px);font-weight:800;letter-spacing:-.02em}",
    ".lvt-m{display:flex;gap:4px;height:18px;align-items:center}",
    ".lvt-m i{width:4.5px;height:16px;border-radius:2px;background:rgba(244,243,239,.14);transform:skewX(-16deg)}",
    ".lvt-m i.on{background:#C3B4F2;box-shadow:0 0 calc(var(--lv)*3px) rgba(195,180,242,.8)}",
    ".lvt[data-lv='0'] .lvt-m i.on{background:#8E8E96;box-shadow:none}",
    ".lvt-d{font-size:11.5px;line-height:1.4;color:rgba(244,243,239,.72);min-height:2.8em;display:flex;align-items:center}",
    ".lvt-h{font-size:10.5px;font-weight:700;padding:4px 9px;border-radius:999px;border:1px solid rgba(244,243,239,.16);color:rgba(244,243,239,.6);white-space:nowrap}",
    ".lvt[data-lv='1']{background:rgba(195,180,242,.32)}",
    ".lvt[data-lv='2']{background:linear-gradient(160deg,rgba(195,180,242,.75),rgba(195,180,242,.18))}",
    ".lvt[data-lv='3']{background:linear-gradient(160deg,#C3B4F2,rgba(143,191,227,.55))}",
    ".lvt[data-biz]{background:linear-gradient(160deg,#E3C98F,rgba(227,201,143,.3))}.lvt[data-biz] .lvt-m i.on{background:#E3C98F;box-shadow:0 0 8px rgba(227,201,143,.7)}",
    ".lvt[data-lv='4']{background:conic-gradient(from var(--ltg),#C3B4F2,#8FBFE3,#7FD1B9,#C3B4F2,#F4F3EF,#C3B4F2);animation:lvtSpin 5s linear infinite}",
    ".lvt[data-lv='5']{background:conic-gradient(from var(--ltg),#C3B4F2,#8FBFE3,#7FD1B9,#C0CE7A,#E8B04B,#F0A58F,#D79AAE,#C3B4F2);animation:lvtSpin 2.8s linear infinite;cursor:default}",
    ".lvt[data-lv='5'] .lvt-n{background:linear-gradient(100deg,#C3B4F2,#8FBFE3,#7FD1B9,#E8B04B,#F0A58F,#C3B4F2);background-size:220% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:lvtHolo 3s linear infinite}",
    ".lvt[data-lv='5'] .lvt-h{border-color:rgba(195,180,242,.6);color:#C3B4F2}",
    ".lvt:is([data-lv='2'],[data-lv='3'],[data-lv='4'],[data-lv='5']) .lvt-in::after{content:'';position:absolute;inset:-20% auto -20% -60%;width:42%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.13),transparent);transform:skewX(-18deg);animation:lvtSheen calc(6.5s - var(--lv)*.9s) ease-in-out infinite}",
    ".lvt-sp{position:absolute;inset:0;pointer-events:none}",
    ".lvt-sp b{position:absolute;bottom:-6px;left:calc(18% + var(--i)*30%);width:3px;height:3px;border-radius:50%;background:#F4F3EF;box-shadow:0 0 8px 2px rgba(195,180,242,.9);opacity:0;animation:lvtSpark calc(2.6s + var(--i)*.35s) ease-in infinite;animation-delay:calc(var(--i)*-.6s)}",
    ".lvt-sp b:nth-child(1){--i:0}.lvt-sp b:nth-child(2){--i:1}.lvt-sp b:nth-child(3){--i:2}",
    ".lvt-ck{position:absolute;top:9px;right:9px;width:20px;height:20px;border-radius:50%;border:1.5px solid rgba(244,243,239,.28);display:grid;place-items:center}",
    ".lvt[data-info] .lvt-ck{display:none}",
    ".lvt.lvp-pick .lvt-ck{background:#F4F3EF;border-color:#F4F3EF}",
    ".lvt.lvp-pick .lvt-ck::after{content:'';width:9px;height:5px;border-left:2px solid #111113;border-bottom:2px solid #111113;transform:rotate(-45deg) translate(1px,-1px)}",
    ".lvt.lvp-pick{transform:translateY(-4px);box-shadow:0 0 0 2px #F4F3EF,0 12px 28px rgba(0,0,0,.35)}",
    ".lvt-grid.has-pick .lvt:not(.lvp-pick){opacity:.62}",
    ".lvt:focus-visible{outline:2px solid #F4F3EF;outline-offset:3px}",
    "@keyframes lvtSheen{0%,55%{left:-60%}85%,100%{left:130%}}@keyframes lvtSpin{to{--ltg:360deg}}@keyframes lvtHolo{to{background-position:220% 0}}@keyframes lvtSpark{0%{transform:translateY(0) scale(.6);opacity:0}15%{opacity:1}100%{transform:translateY(-140px) scale(1.2);opacity:0}}",
    "@media (max-width:560px){.lvt-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.lvt.lvp-card{min-height:138px}}",
    "@media (prefers-reduced-motion:reduce){.lvt,.lvt *,.lvt-in::after{animation:none!important}}"
  ].join('');
  document.head.appendChild(css);
})();
