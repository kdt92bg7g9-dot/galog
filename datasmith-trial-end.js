/* DATASMITH 7일 무료 체험 종료 안내 → 설문 → 플랜 추천 → Redeem Code 자동 발급 (v3.9.0, SQL 1085)
   · 체험이 끝났고 다른 이용 권한이 없는 Free 이용자에게만, 페이지를 열 때마다(새로고침 포함) 안내를 띄웁니다.
     「닫기」는 지금 보고 있는 화면에서만 닫히고, 며칠씩 숨기는 기능은 없습니다.
   · 표시 여부·추천·발급은 모두 서버(ds_trial_state · ds_trial_survey_submit · ds_trial_issue_code)가 정합니다. SQL 이 없으면 아무것도 표시하지 않습니다.
   · 코드 적용은 기존 redeem_code 를 그대로 씁니다. 외부 호출 없음(자사 Supabase 만).
   · 되돌리기: global-nav.js 의 "v3.9.0 TRIAL-END" 줄 삭제. */
(function () {
  'use strict';
  if (window.__DS_TRIAL_END__) return; window.__DS_TRIAL_END__ = true;
  if (/^\/(admin-|login|signup|dormant|policies\/|reset|auth)/.test(location.pathname)) return;
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co', SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var sb = null, st = null, rec = null, issued = null, root = null, sel = {}, busyNow = false;
  var TIER = { plus: 'Plus', premium: 'Premium', elite: 'Elite', master: 'Master', business: 'Business' };
  var BAND = [['free', '무료일 때만 쓸래요'], ['p1', '월 3천원 이하'], ['p2', '월 3천~5천원'], ['p3', '월 5천~1만원'], ['p4', '월 1만~2만원'], ['p5', '월 2만원 초과'], ['custom', '직접 입력']];
  var EASE = [[5, '전혀 없었어요'], [4, '거의 없었어요'], [3, '보통이에요'], [2, '조금 불편했어요'], [1, '많이 불편했어요']];
  var FAV = [['asset', 'Asset'], ['pet', 'Pet'], ['cv', 'CV'], ['workout', 'Workout'], ['envelope', 'Envelope'], ['business', 'Business']];
  var ERR = {
    NOT_ELIGIBLE: '지금은 요청할 수 없는 상태예요. 화면을 새로고침해 주세요.', AUTO_ISSUE_OFF: '지금은 자동 발급을 잠시 멈췄어요. 오른쪽 아래 문의나 메일로 요청해 주세요.',
    SERVICE_SELECT_REQUIRED: '이용할 서비스를 1개 이상 골라 주세요.', INVALID_SERVICE: '서비스 선택이 맞지 않아요.', SURVEY_REQUIRED: '설문을 먼저 제출해 주세요.',
    INVALID_EASE: '사용 편의를 골라 주세요.', INVALID_PRICE: '희망 금액을 골라 주세요(직접 입력이면 금액도 적어 주세요).', LOGIN_REQUIRED: '로그인이 필요해요.',
    CODE_INVALID: '쓸 수 없는 코드예요. 새로고침 후 다시 시도해 주세요.', CODE_EXPIRED: '코드 사용 기한이 지났어요. 문의로 알려 주세요.', CODE_ALREADY_USED: '이미 적용한 코드예요. 새로고침해 주세요.',
    CODE_USED_UP: '이미 사용된 코드예요. 문의로 알려 주세요.'
  };
  function errText(e) { var m = String((e && (e.message || e.details)) || e || ''); for (var k in ERR) if (m.indexOf(k) >= 0) return ERR[k]; if (/SERVICE_COUNT/.test(m)) return '이 등급에서 고를 수 있는 서비스 개수에 맞게 골라 주세요.'; return '잠시 후 다시 시도해 주세요. 계속 안 되면 문의로 알려 주세요.'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function label(k) { var x = (rec && rec.services || []).filter(function (s) { return s.key === k; })[0]; return x ? String(x.label).replace(/^DATASMITH\s+/, '') : (FAV.filter(function (f) { return f[0] === k; })[0] || [k, k])[1]; }
  function day(t) { try { var d = new Date(t); return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0'); } catch (e) { return ''; } }

  function css() {
    if (document.getElementById('ds-te-css')) return;
    var s = document.createElement('style'); s.id = 'ds-te-css';
    s.textContent = [
      '#ds-te{position:fixed;inset:0;z-index:2147483100;background:rgba(5,5,6,.62);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif}',
      '#ds-te .tb{width:100%;max-width:480px;max-height:calc(100dvh - 32px);overflow:auto;background:#121214;color:#F4F3EF;border:1px solid rgba(244,243,239,.16);border-radius:18px;padding:24px 22px 20px;box-shadow:0 30px 80px rgba(0,0,0,.5)}',
      'html[data-ds-theme="light"] #ds-te .tb{background:#fff;color:#1A1A1D;border-color:rgba(10,10,11,.12)}',
      '#ds-te .k{font-size:11px;letter-spacing:.18em;color:#C3B4F2;font-weight:700} html[data-ds-theme="light"] #ds-te .k{color:#6B57C9}',
      '#ds-te h2{font-size:21px;line-height:1.35;margin:8px 0 8px;font-weight:800;letter-spacing:-.02em}',
      '#ds-te p{font-size:14px;line-height:1.65;color:inherit;opacity:.82;margin:0 0 6px}',
      '#ds-te .q{margin-top:16px} #ds-te .q>b{display:block;font-size:14px;margin-bottom:8px}',
      '#ds-te .ch{display:flex;flex-wrap:wrap;gap:8px}',
      '#ds-te .ch button{font:inherit;font-size:13.5px;min-height:42px;padding:8px 14px;border-radius:21px;border:1px solid rgba(127,127,135,.45);background:transparent;color:inherit;cursor:pointer}',
      '#ds-te .ch button.on{background:#C3B4F2;border-color:#C3B4F2;color:#0A0A0B;font-weight:700} html[data-ds-theme="light"] #ds-te .ch button.on{background:#6B57C9;border-color:#6B57C9;color:#fff}',
      '#ds-te textarea,#ds-te input[type=number]{width:100%;box-sizing:border-box;font:inherit;font-size:14px;padding:11px 12px;border-radius:12px;border:1px solid rgba(127,127,135,.45);background:transparent;color:inherit}',
      '#ds-te textarea{min-height:84px;resize:vertical}',
      '#ds-te .act{display:flex;flex-direction:column;gap:8px;margin-top:20px}',
      '#ds-te .bt{font:inherit;font-size:15px;font-weight:700;min-height:50px;border-radius:14px;border:1px solid rgba(127,127,135,.45);background:transparent;color:inherit;cursor:pointer;padding:0 16px}',
      '#ds-te .bt.pri{background:#F4F3EF;color:#0A0A0B;border-color:#F4F3EF} html[data-ds-theme="light"] #ds-te .bt.pri{background:#1A1A1D;color:#fff;border-color:#1A1A1D}',
      '#ds-te .bt[disabled]{opacity:.5;cursor:default}',
      '#ds-te .x{background:none;border:0;font:inherit;font-size:13px;color:inherit;opacity:.6;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:8px;align-self:center}',
      '#ds-te .card{margin-top:14px;padding:14px 16px;border-radius:14px;border:1px solid rgba(195,180,242,.45);background:rgba(195,180,242,.08)}',
      '#ds-te .card b{font-size:17px} #ds-te .card span{display:block;font-size:13px;opacity:.75;margin-top:4px}',
      '#ds-te .code{font:800 22px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.06em;margin-top:6px;user-select:all}',
      '#ds-te .msg{font-size:13px;margin-top:10px;min-height:1em;color:#FF9B8F} #ds-te .msg.ok{color:#8FE3B0}',
      '#ds-te .fine{font-size:11.5px;opacity:.6;margin-top:12px;line-height:1.6}'
    ].join('\n');
    document.head.appendChild(s);
  }
  function open(html) {
    css();
    if (!root) {
      root = document.createElement('div'); root.id = 'ds-te'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'ds-te-h');
      root.addEventListener('click', onClick); root.addEventListener('input', onInput);
      document.body.appendChild(root);
    }
    root.innerHTML = '<div class="tb">' + html + '<p class="msg" id="ds-te-msg" role="status"></p></div>';
    var f = root.querySelector('.bt.pri,.ch button'); if (f) try { f.focus({ preventScroll: true }); } catch (e) {}
  }
  function close() { if (root) { root.remove(); root = null; } }
  function msg(t, good) { var m = document.getElementById('ds-te-msg'); if (m) { m.textContent = t || ''; m.className = 'msg' + (good ? ' ok' : ''); } }
  function chips(name, list, cur) { return '<div class="ch" data-name="' + name + '">' + list.map(function (x) { return '<button type="button" data-v="' + esc(x[0]) + '" class="' + (String(cur) === String(x[0]) ? 'on' : '') + '" aria-pressed="' + (String(cur) === String(x[0])) + '">' + esc(x[1]) + '</button>'; }).join('') + '</div>'; }
  function multi(list, on) { return '<div class="ch" data-multi="1">' + list.map(function (k) { var o = !!on[k]; return '<button type="button" data-m="' + esc(k) + '" class="' + (o ? 'on' : '') + '" aria-pressed="' + o + '">' + esc(label(k)) + '</button>'; }).join('') + '</div>'; }

  /* ===== 화면 ===== */
  function vIntro() {
    var already = issued && !issued.redeemed;
    open('<div class="k">FREE PLAN</div><h2 id="ds-te-h">7일 무료 체험이 끝났어요</h2>'
      + '<p>' + (st.ended_at ? day(st.ended_at) + '에 체험 기간이 끝났어요. ' : '') + '지금은 유료화 전이라, 짧은 설문에 답해 주시면 계속 쓸 수 있는 <b>Redeem Code</b>를 바로 드려요.</p>'
      + (already ? '<div class="card"><span>이미 받은 코드가 있어요</span><div class="code">' + esc(issued.code) + '</div><span>' + esc(TIER[issued.tier] || issued.tier) + ' · 아직 적용하지 않았어요</span></div>' : '')
      + '<div class="act">' + (already ? '<button class="bt pri" data-a="apply">코드 적용하기</button>' : st.survey_done && rec ? '<button class="bt pri" data-a="torec">Redeem Code 요청하기</button>' : '<button class="bt pri" data-a="survey">Redeem Code 요청하기</button>')
      + (!st.enabled && !already ? '<p class="fine" style="margin-top:4px">지금은 자동 발급을 잠시 멈췄어요. 요청하시면 안내해 드릴게요(오른쪽 아래 문의 또는 admin@datasmith.co.kr).</p>' : '')
      + '<button class="x" data-a="close">닫기</button></div>'
      + '<p class="fine">닫아도 페이지를 새로 열면 다시 보여요. 베타 기간의 무료 코드 제공 정책은 상시 변경되거나 종료될 수 있어요.</p>');
  }
  var form = { ease: null, band: null, krw: '', fav: null, improve: '' };
  function vSurvey() {
    open('<div class="k">설문 · 1분</div><h2 id="ds-te-h">써 보신 경험을 알려 주세요</h2><p>답변은 서비스 개선과 요금 정책을 정하는 데만 써요.</p>'
      + '<div class="q"><b>사용하면서 불편한 점은 없었나요?</b>' + chips('ease', EASE, form.ease) + '</div>'
      + '<div class="q"><b>유료가 되면 한 달에 얼마까지 낼 의향이 있나요?</b>' + chips('band', BAND, form.band)
      + (form.band === 'custom' ? '<div style="margin-top:8px"><input type="number" inputmode="numeric" min="0" max="1000000" step="500" id="ds-te-krw" placeholder="월 금액(원)" value="' + esc(form.krw) + '"></div>' : '') + '</div>'
      + '<div class="q"><b>가장 관심 있는 서비스는?</b>' + chips('fav', FAV, form.fav) + '</div>'
      + '<div class="q"><b>개선이 필요한 점 (선택)</b><textarea id="ds-te-imp" maxlength="500" placeholder="불편했던 점, 있었으면 하는 기능 등">' + esc(form.improve) + '</textarea></div>'
      + '<div class="act"><button class="bt pri" data-a="submit">제출하고 플랜 추천받기</button><button class="x" data-a="close">닫기</button></div>');
  }
  function vRec() {
    var used = (rec && rec.used) || [];
    if (!used.length || !rec.tier) { sel = {}; return vPick(true); }
    var slots = rec.slots[rec.tier] || used.length;
    open('<div class="k">플랜 추천</div><h2 id="ds-te-h">' + esc(TIER[rec.tier]) + ' 플랜을 추천해요</h2>'
      + '<p>체험 기간에 <b>' + used.map(label).map(esc).join(' · ') + '</b>' + (used.length > 1 ? '를' : '을') + ' 쓰셨어요. 이 서비스가 모두 열리는 가장 알맞은 플랜이에요.</p>'
      + '<div class="card"><b>' + esc(TIER[rec.tier]) + '</b><span>' + (rec.tier === 'master' ? 'Business를 뺀 전체 서비스' : '서비스 ' + slots + '개까지 선택') + '</span></div>'
      + '<div class="act"><button class="bt pri" data-a="yes">네, 이 플랜으로 할게요</button><button class="bt" data-a="no">아니요, 다른 서비스도 앞으로 써 볼래요</button><button class="x" data-a="close">닫기</button></div>');
  }
  function tierFor(k) { var n = (rec.services || []).length; if (k >= n) return 'master'; if (k <= rec.slots.plus) return 'plus'; if (k <= rec.slots.premium) return 'premium'; if (k <= rec.slots.elite) return 'elite'; return 'master'; }
  function vPick(none) {
    var keys = (rec.services || []).map(function (s) { return s.key; });
    if (!Object.keys(sel).length) (rec.used || []).forEach(function (k) { sel[k] = true; });
    var k = Object.keys(sel).filter(function (x) { return sel[x]; }).length, t = k ? tierFor(k) : null;
    open('<div class="k">서비스 선택</div><h2 id="ds-te-h">' + (none ? '앞으로 쓰고 싶은 서비스를 골라 주세요' : '쓰고 싶은 서비스를 모두 골라 주세요') + '</h2>'
      + '<p>고른 서비스가 모두 열리는 플랜으로 코드를 만들어 드려요. 여러 개 고를 수 있어요.</p>'
      + '<div class="q">' + multi(keys, sel) + '</div>'
      + '<div class="card"><b>' + (t ? esc(TIER[t]) + ' 플랜' : '서비스를 골라 주세요') + '</b><span>' + (t ? (t === 'master' ? 'Business를 뺀 전체 서비스' : '서비스 ' + rec.slots[t] + '개까지') + ' · ' + k + '개 선택' : '1개 이상') + '</span></div>'
      + '<p class="fine">Business(사업자용)는 별도 등급이라 문의로 요청해 주세요.</p>'
      + '<div class="act"><button class="bt pri" data-a="issue"' + (k ? '' : ' disabled') + '>이 서비스들로 코드 받기</button><button class="bt" data-a="back">뒤로</button><button class="x" data-a="close">닫기</button></div>');
  }
  var applySel = {};
  function vIssued() {
    var need = issued.tier === 'master' ? 0 : (issued.slots || 0), have = (issued.services || []).length;
    applySel = {}; (issued.services || []).forEach(function (k) { applySel[k] = true; });
    var extra = need > have;
    open('<div class="k">코드 발급 완료</div><h2 id="ds-te-h">' + esc(TIER[issued.tier] || issued.tier) + ' 코드를 드렸어요</h2>'
      + '<div class="card"><span>Redeem Code</span><div class="code">' + esc(issued.code) + '</div><span>' + (issued.duration_days ? issued.duration_days + '일 이용' : '기간 제한 없음') + (issued.code_expires_at ? ' · ' + day(issued.code_expires_at) + '까지 적용 가능' : '') + '</span></div>'
      + (extra ? '<div class="q"><b>' + esc(TIER[issued.tier]) + '는 서비스 ' + need + '개를 고를 수 있어요. ' + (need - have) + '개 더 골라 주세요.</b>' + multi((rec && rec.services || []).map(function (s) { return s.key; }), applySel) + '</div>' : '')
      + '<div class="act"><button class="bt pri" data-a="redeem">지금 바로 적용하기</button><button class="bt" data-a="copy">코드 복사</button><button class="x" data-a="close">나중에 적용할게요</button></div>'
      + '<p class="fine">이 코드는 1회용이에요. 다른 사람에게 주지 마세요. 내 계정 ▸ 멤버십에서도 입력할 수 있어요.</p>');
  }
  function vDone() {
    open('<div class="k">적용 완료</div><h2 id="ds-te-h">' + esc(TIER[issued.tier] || '') + ' 플랜이 시작됐어요</h2><p>이제 고른 서비스를 계속 쓸 수 있어요. 의견 주셔서 고마워요!</p>'
      + '<div class="act"><button class="bt pri" data-a="reload">새로고침하고 계속하기</button></div>');
  }

  /* ===== 동작 ===== */
  function onInput(e) {
    if (e.target.id === 'ds-te-krw') form.krw = e.target.value;
    if (e.target.id === 'ds-te-imp') form.improve = e.target.value;
  }
  function onClick(e) {
    var b = e.target.closest('button'); if (!b || busyNow) return;
    var grp = b.parentNode && b.parentNode.getAttribute('data-name');
    if (grp) { form[grp] = grp === 'ease' ? Number(b.getAttribute('data-v')) : b.getAttribute('data-v'); keepText(); return vSurvey(); }
    if (b.hasAttribute('data-m')) {
      var k = b.getAttribute('data-m');
      if (document.querySelector('#ds-te [data-a="redeem"]')) { applySel[k] = !applySel[k]; msg(''); b.classList.toggle('on', !!applySel[k]); b.setAttribute('aria-pressed', String(!!applySel[k])); return; }
      sel[k] = !sel[k]; return vPick(!(rec.used || []).length);
    }
    var a = b.getAttribute('data-a');
    if (a === 'close') return close();
    if (a === 'survey') return vSurvey();
    if (a === 'torec') return vRec();
    if (a === 'submit') return submit();
    if (a === 'yes') return issue('recommended', null);
    if (a === 'no') { sel = {}; (rec.used || []).forEach(function (k) { sel[k] = true; }); return vPick(false); }
    if (a === 'back') return (rec.used || []).length ? vRec() : vSurvey();
    if (a === 'issue') return issue('custom', Object.keys(sel).filter(function (k) { return sel[k]; }));
    if (a === 'apply') return vIssued();
    if (a === 'redeem') return redeem();
    if (a === 'copy') { try { navigator.clipboard.writeText(issued.code).then(function () { msg('코드를 복사했어요.', true); }); } catch (x) { msg('코드를 길게 눌러 복사해 주세요.'); } return; }
    if (a === 'reload') return location.reload();
  }
  function keepText() { var t = document.getElementById('ds-te-imp'); if (t) form.improve = t.value; var n = document.getElementById('ds-te-krw'); if (n) form.krw = n.value; }
  function lock(on, btn) { busyNow = on; if (btn) { btn.disabled = on; if (on) { btn.dataset.t = btn.textContent; btn.textContent = '잠시만요…'; } else if (btn.dataset.t) btn.textContent = btn.dataset.t; } }
  function submit() {
    keepText();
    if (!form.ease) return msg('사용 편의를 골라 주세요.');
    if (!form.band) return msg('희망 금액을 골라 주세요.');
    var krw = form.band === 'custom' ? Math.round(Number(form.krw)) : null;
    if (form.band === 'custom' && !(krw >= 0 && krw <= 1000000)) return msg('월 금액을 0~1,000,000원 사이로 적어 주세요.');
    if (!form.fav) return msg('가장 관심 있는 서비스를 골라 주세요.');
    var btn = root.querySelector('[data-a="submit"]'); lock(true, btn);
    sb.rpc('ds_trial_survey_submit', { p_ease: form.ease, p_price_band: form.band, p_price_krw: krw, p_fav: form.fav, p_improve: (form.improve || '').slice(0, 500) || null, p_app_version: String(window.DATASMITH_VERSION || '').slice(0, 20) || null })
      .then(function (r) { lock(false, btn); if (r.error) return msg(errText(r.error)); rec = r.data; if (rec && rec.already_issued) return refresh(); vRec(); }, function (x) { lock(false, btn); msg(errText(x)); });
  }
  function issue(choice, svcs) {
    var btn = root.querySelector('[data-a="' + (choice === 'recommended' ? 'yes' : 'issue') + '"]'); lock(true, btn);
    sb.rpc('ds_trial_issue_code', { p_choice: choice, p_services: svcs })
      .then(function (r) { lock(false, btn); if (r.error) return msg(errText(r.error)); issued = r.data; vIssued(); }, function (x) { lock(false, btn); msg(errText(x)); });
  }
  function redeem() {
    var need = issued.tier === 'master' ? 0 : (issued.slots || 0);
    var svcs = Object.keys(applySel).filter(function (k) { return applySel[k]; });
    if (need && svcs.length !== need) return msg(TIER[issued.tier] + ' 플랜은 서비스를 정확히 ' + need + '개 골라야 해요. 지금 ' + svcs.length + '개예요.');
    var btn = root.querySelector('[data-a="redeem"]'); lock(true, btn);
    sb.rpc('redeem_code', { p_code: issued.code, p_services: need ? svcs : (issued.services || []) })
      .then(function (r) { lock(false, btn); if (r.error) return msg(errText(r.error)); vDone(); }, function (x) { lock(false, btn); msg(errText(x)); });
  }
  function refresh() {
    return sb.rpc('ds_trial_state').then(function (r) {
      if (!r || r.error || !r.data || !r.data.show) { if (root) close(); return; }
      st = r.data; rec = st.rec || rec; issued = st.issued && !st.issued.redeemed ? st.issued : null;
      if (issued && rec) return vIssued();
      vIntro();
    });
  }
  function rpcSafe() {
    if (!sb) { if (!window.supabase || !window.supabase.createClient) return setTimeout(rpcSafe, 300); sb = window.__dsGateSb || window.supabase.createClient(SB_URL, SB_KEY); }
    sb.auth.getSession().then(function (r) {
      if (!(r && r.data && r.data.session)) return;
      return sb.rpc('ds_trial_state').then(function (x) {
        if (!x || x.error || !x.data || !x.data.show) return;           /* SQL 1085 미적용·대상 아님 → 표시 안 함 */
        st = x.data; rec = st.rec || null; issued = st.issued && !st.issued.redeemed ? st.issued : null;
        if (st.issued && st.issued.redeemed) return;
        vIntro();
      });
    }).catch(function () {});
  }
  function boot() { setTimeout(rpcSafe, 1200); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
