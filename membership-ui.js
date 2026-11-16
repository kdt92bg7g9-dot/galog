/* DATASMITH 플랜 공통 UI — 가입 마법사·계정 페이지가 함께 사용합니다.
   v3.54.0(2026-11-16 대표 지시 「Plan-As-You-Go」): 등급 이름(입문·견습·숙련·달인·명장) 없이 「필요한 서비스만 골라 쓰기」.
   · 처음 7일은 모든 서비스를 써 볼 수 있고, 그 뒤에는 이용 코드에 적힌 개수만큼 쓸 서비스를 고릅니다.
   · 서버 안의 등급 값(plus·premium·elite·master)은 그대로 두고 화면에서는 「서비스 n개」·「모든 서비스」로만 보여 줍니다. */
(function () {
  var ALL = ['asset', 'pet', 'cv', 'workout', 'envelope', 'business'];   /* 서버(tier_info)에서 받은 목록으로 자동 갱신됩니다 */
  var LABEL = { asset: '가계부 (Asset)', pet: '반려동물 (Pet)', cv: '이력서 (CV)', workout: '운동 (Workout)', envelope: '경조사 (Envelope)', business: '매출·손익 (Business)' };
  var CAT = {
    asset: '함께 사용하는 가계부',
    pet: '반려동물 라이프 · 케어 기록',
    cv: '이력서 · 포트폴리오',
    workout: '종합 운동 기록 · 분석 · 커뮤니티',
    envelope: '경조사 장부 · 주고받은 경조사비',
    business: '매출 · 손익 · 업종별 관리',
  };
  /* 화면에 보이는 이름: 등급 이름 대신 개수 */
  var PLANS = {
    free:    { name: '7일 체험', svc: 0, desc: '모든 서비스 · 7일 · 계정당 1번', price: '무료 · 7일' },
    plus:    { name: '서비스 1개', svc: 1, desc: '쓸 서비스 1개', price: '이용 코드로 시작' },
    premium: { name: '서비스 2개', svc: 2, desc: '쓸 서비스 2개', price: '이용 코드로 시작' },
    elite:   { name: '서비스 3개', svc: 3, desc: '쓸 서비스 3개', price: '이용 코드로 시작' },
    master:  { name: '모든 서비스', svc: 6, desc: '모든 서비스', price: '이용 코드로 시작' },
    business: { name: '매출·손익', svc: 1, desc: '매출·손익 서비스', price: '이용 코드로 시작' },
    super:   { name: '모든 서비스', svc: 0, desc: '모든 서비스', price: '관리팀 문의', info: true },
  };
  function tierName(t, n) { if (t === 'free') return '7일 체험'; if (t === 'master' || t === 'super') return '모든 서비스'; if (t === 'business') return '매출·손익'; return n ? '서비스 ' + n + '개' : '고른 서비스'; }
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
    ALL.length = 0; i.services.forEach(function (x) { ALL.push(x.key); LABEL[x.key] = ({ asset: '가계부 (Asset)', pet: '반려동물 (Pet)', cv: '이력서 (CV)', workout: '운동 (Workout)', envelope: '경조사 (Envelope)', business: '매출·손익 (Business)' })[x.key] || x.label; });
    PLANS.master.svc = i.n; if (i.max_pick) MAXPICK = i.max_pick;
  }
  var MAXPICK = 2;
  function errText(m) {
    var mm = /^SERVICE_COUNT_(\d+)$/.exec(m || '');
    if (mm) return '쓸 서비스를 ' + mm[1] + '개 골라 주시길 바랍니다.';
    if (/^SERVICE_COUNT_/.test(m || '')) return '코드에 맞는 개수만큼 서비스를 골라 주시길 바랍니다.';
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

  /* 시작 방법 두 가지: 7일 동안 모두 써 보기 / 이용 코드로 필요한 서비스만 */
  function renderPlanCards(el, opts) {
    opts = opts || {};
    var cur = opts.currentTier, C = [
      ['free', '7일 동안 모두 써 보기', '모든 서비스를 7일 동안 무료로 써 봅니다. 계정당 1번입니다.', cur === 'free' ? '이용 중' : '가입하면 바로'],
      ['code', '필요한 것만 골라 쓰기', '이용 코드가 있으면 딱 필요한 서비스만 골라 시작합니다.', '이용 코드']
    ];
    el.innerHTML = '<div class="pg-grid" role="radiogroup" aria-label="시작 방법">' + C.map(function (c) {
      return '<button type="button" class="pg-card" role="radio" aria-checked="false" data-plan="' + c[0] + '"><span class="pg-ck" aria-hidden="true"></span><b>' + c[1] + '</b><span>' + c[2] + '</span><i>' + c[3] + '</i></button>';
    }).join('') + '</div>';
    el.querySelectorAll('.pg-card').forEach(function (b) {
      b.addEventListener('click', function () {
        el.querySelectorAll('.pg-card').forEach(function (x) { x.setAttribute('aria-checked', 'false'); });
        b.setAttribute('aria-checked', 'true');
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
      }).join('') + '<p class="lvp-hint">' + (opts.max ? opts.max + '개를 골라 주시길 바랍니다.' : '') + '</p>';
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

  /* 이용 코드로 시작하기: 코드 확인 → 코드에 적힌 개수만큼 서비스 고르기 → 시작 */
  function renderRedeemPanel(el, tier, opts) {
    opts = opts || {};
    el.innerHTML =
      '<div class="lvp-redeem">'
      + '<p class="lvp-rd-title">필요한 서비스만 골라 쓰기</p>'
      + '<p class="lvp-rd-scope">이용 코드를 넣으면 그 코드로 쓸 수 있는 서비스 개수를 알려 드립니다. 필요한 서비스만 골라 쓰시면 됩니다.</p>'
      + '<label class="lvp-rd-label" for="lvp-code">이용 코드</label>'
      + '<input type="text" id="lvp-code" class="lvp-rd-input" placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false">'
      + '<div class="lvp-svcbox" hidden></div>'
      + '<button type="button" class="lvp-rd-btn">코드 확인</button>'
      + '<p class="lvp-rd-msg" role="status"></p>'
      + '<p class="lvp-rd-help">이용 코드가 필요하시면 <a href="mailto:admin@datasmith.co.kr?subject=%5B%EC%9D%B4%EC%9A%A9%20%EC%BD%94%EB%93%9C%20%EB%AC%B8%EC%9D%98%5D">관리팀에 문의</a>해 주시길 바랍니다.</p>'
      + '</div>';
    var box = el.querySelector('.lvp-svcbox'), msg = el.querySelector('.lvp-rd-msg'), btn = el.querySelector('.lvp-rd-btn'), input = el.querySelector('.lvp-rd-input');
    var info = null, get = function () { return null; };
    input.addEventListener('input', function () { if (info) { info = null; box.hidden = true; box.innerHTML = ''; btn.textContent = '코드 확인'; } });
    btn.addEventListener('click', async function () {
      var code = (input.value || '').trim();
      msg.textContent = '';
      if (!code) { msg.textContent = '이용 코드를 넣어 주시길 바랍니다.'; return; }
      btn.disabled = true;
      try {
        if (!info) {
          var c = await sbClient().rpc('redeem_code_info', { p_code: code });
          var d0 = (c && c.data) || {};
          if (c.error || !d0.ok) { msg.textContent = ERR[d0.reason] || '코드를 확인하지 못했습니다. 입력한 코드를 다시 확인해 주시길 바랍니다.'; btn.disabled = false; return; }
          info = d0;
          if (d0.count) {
            box.hidden = false; get = renderServicePicker(box, { max: d0.count }).get;
            msg.textContent = '이 코드로 서비스 ' + d0.count + '개를 쓸 수 있습니다. 쓸 서비스를 골라 주시길 바랍니다.';
            btn.textContent = '고른 서비스로 시작'; btn.disabled = false; return;
          }
          msg.textContent = d0.all ? '이 코드로 모든 서비스를 쓸 수 있습니다.' : '이 코드로 매출·손익 서비스를 쓸 수 있습니다.';
        }
        var svc = info.count ? get() : null;
        if (info.count && svc.length !== info.count) { msg.textContent = '쓸 서비스를 ' + info.count + '개 골라 주시길 바랍니다.'; btn.disabled = false; return; }
        var r = await sbClient().rpc('redeem_code', { p_code: code, p_services: svc });
        if (r.error) {
          msg.textContent = errText(r.error.message) || '코드를 적용하지 못했습니다. 입력한 코드를 다시 확인해 주시길 바랍니다.';
        } else {
          input.value = ''; box.hidden = true; info = null; btn.textContent = '코드 확인';
          msg.textContent = '시작했습니다. 고른 서비스를 바로 쓸 수 있습니다.';
          if (opts.onSuccess) opts.onSuccess(r.data || {});
        }
      } catch (e) {
        msg.textContent = '요청을 처리하지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다.';
      }
      btn.disabled = false;
    });
  }

  window.DS_MEMBERSHIP = { ready: ready, PLANS: PLANS, tierName: tierName, maxPick: function () { return MAXPICK; }, ALL: ALL, LABEL: LABEL, CAT: CAT, ERR: ERR,
    renderPlanCards: renderPlanCards, renderServicePicker: renderServicePicker, renderRedeemPanel: renderRedeemPanel, sbClient: sbClient };

  var css = document.createElement('style');
  css.textContent = [
    '.pg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}',
    '.pg-card{position:relative;font:inherit;text-align:left;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:16px 14px 14px;border-radius:16px;border:1.5px solid var(--u-hair2,var(--hair2,rgba(128,128,128,.35)));background:var(--u-surf,transparent);color:inherit;white-space:normal;word-break:keep-all}',
    '.pg-card b{font-size:15px;padding-right:26px}.pg-card span{font-size:12.5px;line-height:1.6;opacity:.75}.pg-card i{font-style:normal;font-size:11px;font-weight:700;width:fit-content;padding:3px 9px;border-radius:999px;border:1px solid currentColor;opacity:.7}',
    '.pg-card[aria-checked=true]{border-color:var(--u-acc,var(--os-accent,#C3B4F2));box-shadow:0 0 0 3px var(--u-soft,rgba(195,180,242,.18))}',
    '.pg-ck{position:absolute;top:12px;right:12px;width:18px;height:18px;border-radius:50%;border:1.5px solid currentColor;opacity:.5}.pg-card[aria-checked=true] .pg-ck{opacity:1;background:var(--u-acc,var(--os-accent,#C3B4F2));border-color:var(--u-acc,var(--os-accent,#C3B4F2))}',
    '.pg-card:focus-visible{outline:2px solid var(--u-acc,var(--os-accent,#C3B4F2));outline-offset:2px}',
    '@media (max-width:520px){.pg-grid{grid-template-columns:1fr}}',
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
    '.lvp-rd-input{width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:11px 12px;border:1px solid rgba(128,128,128,.4);background:transparent;color:inherit;outline:none}',
    '.lvp-rd-input:focus{border-color:currentColor}',
    '.lvp-rd-btn{font:inherit;font-size:12px;font-weight:700;letter-spacing:.1em;padding:11px 18px;margin-top:10px;border:1px solid #F4F3EF;background:#F4F3EF;color:#0A0A0B;cursor:pointer;white-space:normal;word-break:keep-all;text-align:center}',
    '.lvp-rd-btn:hover{background:transparent;color:inherit}',
    '.lvp-rd-input{word-break:break-all}',
    '.lvp-rd-btn:disabled{opacity:.5;cursor:default}',
    '.lvp-rd-msg{font-size:12px;line-height:1.7;margin-top:10px;min-height:1em}',
    '.lvp-rd-help{font-size:11.5px;opacity:.75;margin-top:10px;line-height:1.7}.lvp-rd-help a{color:inherit;font-weight:700}',
    '@media (max-width:700px){.lvp-grid{grid-template-columns:1fr}}',
  ].join('');
  document.head.appendChild(css);
})();
