/* 가록 약관 변경 다시 동의받기 (v3.12.17)
   · 로그인한 계정의 동의 버전(user_metadata.consent.ver)이 VER 보다 낮거나 없으면 창을 띄웁니다.
   · 시행일(EFF) 전: 「나중에」·「7일간 다시 보지 않기」 가능(공정위 반복 간섭 예외 기준).
   · 시행일부터: 동의해야 서비스 화면을 쓸 수 있습니다. 대신 「백업 받기·회원 탈퇴」(내 계정)와 「문의하기」는 언제든 가능,
     내 계정·약관·고객 지원 화면에서는 창을 띄우지 않아요(제12조의2 ③: 동의하지 않으면 위약금 없이 탈퇴, 탈퇴 전 백업 가능).
   · 저장은 이용자가 「동의하고 계속하기」를 눌렀을 때만, 이전 동의 기록은 지우지 않고 그대로 두고 새 날짜만 더해요(OPERATING_RULES 18).
   · 다음에 약관을 바꿀 때는 VER·EFF·CHANGES 만 고치면 됩니다. 가입 화면(login.html)의 CONSENT_VER 도 같은 값으로. */
(function () {
  'use strict';
  if (window.__dsConsent) return; window.__dsConsent = 1;
  var P = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  if (/^\/(admin-|policies\/|login|dormant|404|version)/.test(P)) return;
  var VER = '2026-11-21b', EFF = new Date('2026-11-21T00:00:00+09:00').getTime();   /* 2026-11-19 보완(공방·크레딧·커뮤니티 종료, 베타 변경 안내 기준) — 이미 동의한 분께도 한 번 더 확인받으려고 끝에 b 를 붙임(글자 순서 비교라 '2026-11-21' 보다 큼) */
  /* 이전 줄 설명: 11/14 에 보완한 Everwalk 내용도 7일 이상 미리 알리려고 시행일을 11/20 → 11/21 로 늦춤(v3.18.7). 이미 11/20판에 동의한 분께도 보완된 내용을 한 번 더 확인받습니다 */
  /* 2026-12-16 전환 때 쓸 「바뀐 점」(docs/PLAN-1216-SWITCH.md 12/16 당일 3번 — 그날 VER · EFF 를 2026-12-16 으로 올리고 CHANGES 를 이 목록으로 바꿉니다).
     2026-11-20 대표 지시: 11/21판 목록에 남은 체험 · 이용 코드 · Everwalk 설명은 12/16판에서 정리 — 이 목록은 12/16판 약관 · 처리방침 맨 위 「바뀐 점」과 같은 내용입니다. 지금은 쓰지 않습니다. */
  var CHANGES_1216 = [
    '서비스에 남긴 기록(접종 · 건강 · 주고받은 돈 등)은 본인 기록 관리를 위한 참고 자료이며 가록이 증명하지 않습니다. 기록을 위조 · 변조해 제출하거나 다른 사람을 속이는 데 쓰지 말아야 합니다(2026년 12월 26일부터)',
    '서비스 이름을 DATASMITH에서 가록으로 바꿨습니다. 운영자 · 계정 · 기록 · 이용 조건은 그대로입니다',
    '이력서와 스포츠는 2026년 12월 19일에 종료합니다. 종료일로부터 30일 동안은 요청하면 기록을 내려받을 수 있고, 그 뒤에는 두 서비스의 기록을 파기합니다',
    '2026년 11월 19일에 종료한 기능(플랜 · 공방 · 크레딧 · 칭호 · 기록 챌린지 · 친구 추천 · 커뮤니티 · 메모지 화면)의 정보는 2027년 1월 19일에 모두 삭제합니다. 그 전이라도 탈퇴하거나 요청하시면 삭제합니다',
    '가계부의 카드 혜택 정보(예전에 적어 둔 결제 수단 포함)와 연말정산 참고용 총급여 · 자녀 수를 원하는 분만 따로 동의하고 계정에 저장해 다른 기기에서도 볼 수 있습니다(2026년 12월 23일부터, 선택). 동의하지 않으면 지금처럼 기기에만 저장됩니다',
    '다이어리 「육아」 기록을 원하는 분만 따로 동의하고 계정에 저장해 여러 기기 · 가족과 함께 쓸 수 있습니다(2026년 12월 20일부터, 선택). 동의하지 않으면 지금처럼 이 기기에만 저장됩니다',
    '서비스 이름은 가계부 · 다이어리(반려동물 · 육아)입니다. 가계부의 내 자산 · 할부 새로 만들기 · 결제 수단 · 나눠 갚기 · 목표 · 함께 모으기 · 모임 · 사업 공간은 2026년 11월 28일부터 새로 제공하지 않으며, 이미 적어 둔 기록은 지우지 않고 보관합니다',
    'Apple 계정으로도 가입 · 로그인할 수 있습니다. Apple이 주는 식별자 · 이름 · 이메일만 받고 비밀번호는 받지 않습니다',
    '2026년 12월 19일 이후 로그인하지 않아도 볼 수 있는 공개 화면에 광고가 표시될 수 있습니다. 기록 화면에는 광고를 넣지 않으며, 입력하신 기록은 광고에 쓰지 않습니다',
    '2026년 12월 27일부터 가록 앱의 설정 화면처럼 기록 화면이 아닌 곳에 광고(맞춤형 아님)가 표시될 수 있고, 앱을 열 때 하루 한 번까지 화면 전체 광고가 표시될 수 있습니다(설치 뒤 7일 동안은 없음). 입력하신 기록은 광고에 쓰거나 Google에 제공하지 않습니다',
    '「오늘」의 「가족 이야기」를 원하는 분만 따로 동의하고 계정에 저장해 가족과 함께 쓸 수 있습니다(2026년 12월 28일부터, 선택). 건강에 관한 정보는 별도로 동의를 받으며, 동의하지 않으면 지금처럼 기기에만 저장됩니다',
    '육아의 「특별한 돌봄」 기록을 원하는 분만 따로 동의하고 계정에 저장해 함께 쓰는 가족과 볼 수 있습니다(2026년 12월 29일부터, 선택). 동의하지 않으면 지금처럼 기기에만 저장됩니다',
    '가록 앱에서 알림을 허용하시면 휴대폰 알림을 받을 수 있습니다(2026년 12월 23일부터). 이를 위해 휴대폰 알림 토큰을 저장하며, 알림을 끄거나 탈퇴하면 지웁니다',
    '가록 앱에서 위치를 「항상 허용」하시면 산책 중 화면이 꺼지거나 다른 앱으로 옮겨도 코스를 이어서 기록합니다(산책을 마치면 멈추고, 경로는 기기에만 저장합니다)',
    '베타 기간에는 기능을 추가 · 변경 · 종료할 수 있고 화면이나 알림으로 안내합니다. 요금과 개인정보에 관한 변경은 30일 전에 알리고 다시 동의를 받습니다'
  ];
  void CHANGES_1216;
  /* 창에 보이는 「바뀐 점」은 약관 · 처리방침 맨 위 요약(chg-sum)과 같은 말로(2026-11-21 점검 — 예전 목록에 이미 종료한 Everwalk · 이용 코드 · 체험 · 플랜 이름 항목이 남아 있었음). 판(VER)은 그대로라 다시 동의를 받지 않음. */
  var CHANGES = [
    '이력서(CV)와 스포츠(Workout)는 2026년 12월 19일에 종료합니다. 그때까지 지금처럼 쓸 수 있고 통합 백업으로 기록을 내려받을 수 있으며, 종료일로부터 30일 동안은 요청하면 기록을 내려받을 수 있습니다. 그 뒤에는 두 서비스의 기록을 파기합니다',
    '플랜 등급 · 7일 무료 체험 · 이용 코드를 2026년 11월 19일에 종료했습니다. 앞으로 플랜에 관한 사항을 새로 정하게 되면 미리 알려 드립니다',
    '공방, 크레딧·상점, 칭호, 기록 챌린지, 친구 추천, 커뮤니티 화면, 메모지 화면을 2026년 11월 19일에 종료했습니다. 이 기능들의 정보는 더 이상 새로 모으지 않으며, 쌓인 기록은 탈퇴할 때까지 보관하고 요청하면 삭제합니다',
    '베타 기간에는 기능을 추가·변경·종료할 수 있고 화면이나 알림으로 안내합니다. 요금과 개인정보에 관한 변경은 30일 전에 알리고 다시 동의를 받습니다',
    '새 기능: 가계부, 반려동물 그루밍, 홈 캘린더, 이력서 메일 보내기, 2단계 인증. 가계부 · 그루밍 · 체성분 기록 등 새 기능에 쓰는 정보를 추가했습니다',
    '탈퇴할 때 고른 이유(선택)와 가입 직후 고른 관심 서비스를 저장합니다. 탈퇴 통계는 누구인지 알 수 없는 형태로 보관합니다',
    '분석 보고서 정보를 저장합니다. 여러 서비스를 함께 보는 분석, 사진·카드 문자 글자 읽기는 이용자 기기 안에서만 처리하고 서버로 보내지 않습니다',
    '처리 근거, 국외 이전(데이터 저장 위치: 아일랜드), 광고성 정보 기준, 처리 업체를 더 분명히 적었습니다'
  ];
  var SB_URL = 'https://rnyfvhttbqkuaixotloc.supabase.co', SB_KEY = 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-';
  var sb, user, prev, root, SNZ = 'ds.consent.snooze.';
  /* 미리보기(대표 확인용): 주소 끝에 ?consent-preview=1 을 붙이면 이미 동의한 계정에서도 창을 보여 줍니다(=after 는 시행일 이후 모습). 미리보기에서는 아무것도 저장하지 않습니다. */
  var PV = (/[?&]consent-preview=([a-z0-9]+)/.exec(location.search) || [])[1] || '';
  var now = Date.now(), locked = PV === 'after' ? true : now >= EFF;
  if (locked && /^\/(account\.html|support\.html)/.test(P)) return;   /* 백업·탈퇴·문의는 늘 열어 둠 */

  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function snoozed() { try { return (+localStorage.getItem(SNZ + user.id) || 0) > Date.now(); } catch (e) { return false; } }
  function css() {
    if (document.getElementById('ds-cs-css')) return;
    var s = document.createElement('style'); s.id = 'ds-cs-css';
    s.textContent = '#ds-cs{position:fixed;inset:0;z-index:2147483640;background:rgba(10,10,11,.72);display:flex;align-items:center;justify-content:center;padding:16px;font:14px/1.6 system-ui,-apple-system,"Pretendard",sans-serif;word-break:keep-all} #ds-cs *{box-sizing:border-box}'
      + '#ds-cs .bx{width:min(560px,100%);max-height:92vh;overflow:auto;background:#141416;color:#F4F3EF;border:1px solid rgba(244,243,239,.14);border-radius:16px;padding:22px 20px}'
      + '#ds-cs h2{font-size:19px;margin:0 0 6px;letter-spacing:-.02em} #ds-cs .sub{color:#B4B3AF;font-size:13px;margin:0 0 12px}'
      + '#ds-cs ol{margin:0 0 12px;padding-left:20px;font-size:13px;opacity:.9} #ds-cs ol li{margin:4px 0}'
      + '#ds-cs .lk{font-size:13px;margin:0 0 12px} #ds-cs a{color:#DCD1FB}'
      + '#ds-cs .cg{border:1px solid rgba(244,243,239,.16);border-radius:14px;overflow:hidden} #ds-cs label{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;min-height:46px;border-top:1px solid rgba(244,243,239,.08);cursor:pointer} #ds-cs label>span{flex:1;min-width:0} #ds-cs label.all{font-weight:700;font-size:15px;border-top:0;background:rgba(195,180,242,.1)}'
      + '#ds-cs input[type=checkbox]{-webkit-appearance:none;appearance:none;width:22px;height:22px;margin:0;flex:none;border:1.5px solid rgba(244,243,239,.42);border-radius:999px;background:transparent;display:grid;place-content:center;cursor:pointer} #ds-cs input[type=checkbox]::after{content:"";width:6px;height:11px;border:solid #0A0A0B;border-width:0 2.5px 2.5px 0;transform:translateY(-1px) rotate(45deg) scale(0)} #ds-cs input[type=checkbox]:checked{background:#C3B4F2;border-color:#C3B4F2} #ds-cs input[type=checkbox]:checked::after{transform:translateY(-1px) rotate(45deg) scale(1)} #ds-cs input[type=checkbox]:focus-visible{outline:2px solid #C3B4F2;outline-offset:2px}'
      + '#ds-cs .tag{flex:none!important;font-size:11.5px;font-weight:700;line-height:1;padding:5px 9px;border-radius:999px;background:rgba(195,180,242,.2);color:#DCD1FB;margin-top:1px} #ds-cs .tag.op{background:rgba(244,243,239,.09);color:#B4B3AF}'
      + '#ds-cs .act{display:flex;flex-direction:column;gap:8px;margin-top:14px} #ds-cs .pri{min-height:46px;border:0;border-radius:12px;background:#F4F3EF;color:#0A0A0B;font:inherit;font-weight:700;cursor:pointer} #ds-cs .pri:disabled{background:rgba(244,243,239,.14);color:#8E8D8A;cursor:not-allowed}'
      + '#ds-cs .row{display:flex;gap:14px;justify-content:center;flex-wrap:wrap} #ds-cs .x{background:none;border:0;color:#B4B3AF;font:inherit;font-size:13px;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:6px}'
      + '#ds-cs .msg{font-size:13px;color:#FF9B8F;min-height:1em;margin-top:6px}'
      /* 가록 색(한지 · 먹 · 인주) — 2026-11-19 */
      + '#ds-cs{background:rgba(31,27,22,.5)} #ds-cs .bx{background:#FBF8F2;color:#1F1B16;border-color:rgba(31,27,22,.12)} #ds-cs .sub,#ds-cs .x{color:#685F56} #ds-cs a{color:#A8432F}'
      + '#ds-cs .cg{border-color:rgba(31,27,22,.14)} #ds-cs label{border-top-color:rgba(31,27,22,.08)} #ds-cs label.all{background:rgba(168,67,47,.05)}'
      + '#ds-cs input[type=checkbox]{border-color:rgba(31,27,22,.32)} #ds-cs input[type=checkbox]:checked{background:#A8432F;border-color:#A8432F} #ds-cs input[type=checkbox]::after{border-color:#FFFDF8} #ds-cs input[type=checkbox]:focus-visible{outline-color:#A8432F}'
      + '#ds-cs .tag{background:rgba(168,67,47,.11);color:#A8432F} #ds-cs .tag.op{background:rgba(31,27,22,.07);color:#685F56}'
      + '#ds-cs .pri{background:#1F1B16;color:#FFFDF8} #ds-cs .pri:disabled{background:rgba(31,27,22,.1);color:#8E857B} #ds-cs .msg{color:#B3261E}';
    document.head.appendChild(s);
  }
  function show() {
    css();
    var mk = !!(prev && prev.marketing);
    var dt = new Date(EFF), effTxt = (function (d) { return /^\/en(\/|$)/.test(location.pathname) ? d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; })(dt);
    root = document.createElement('div'); root.id = 'ds-cs'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'ds-cs-h');
    root.innerHTML = '<div class="bx"><h2 id="ds-cs-h">이용약관과 개인정보 처리방침이 바뀝니다</h2>'
      + '<p class="sub">' + effTxt + '부터 적용됩니다. ' + (locked ? '계속 이용하려면 아래 내용에 동의해 주시길 바랍니다.' : '미리 확인하고 동의해 주시길 바랍니다.') + '</p>'
      + '<ol>' + CHANGES.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ol>'
      + '<p class="lk">전문 보기: <a href="/policies/terms.html" target="_blank" rel="noopener">이용약관</a> · <a href="/policies/privacy.html" target="_blank" rel="noopener">개인정보 처리방침</a></p>'
      + '<div class="cg"><label class="all"><input type="checkbox" id="cs2-all"><span>전체 동의</span></label>'
      + '<label><input type="checkbox" class="cs2-r" id="cs2-age"><span>만 14세 이상입니다</span><span class="tag">필수</span></label>'
      + '<label><input type="checkbox" class="cs2-r" id="cs2-terms"><span>바뀐 이용약관에 동의합니다</span><span class="tag">필수</span></label>'
      + '<label><input type="checkbox" class="cs2-r" id="cs2-priv"><span>바뀐 개인정보 처리방침에 동의합니다</span><span class="tag">필수</span></label>'
      + '<label><input type="checkbox" id="cs2-mkt"' + (mk ? ' checked' : '') + '><span>새 기능·이벤트 소식을 이메일로 받겠습니다 (언제든 내 계정에서 끌 수 있습니다)</span><span class="tag op">선택</span></label></div>'
      + '<div class="act"><button class="pri" id="cs2-ok" disabled>동의하고 계속하기</button><p class="msg" id="cs2-msg" role="status"></p>'
      + (locked
        ? '<div class="row"><a class="x" href="/account.html">백업 받기·회원 탈퇴</a><button class="x" id="cs2-chat">문의하기</button></div><p class="sub" style="text-align:center;margin:4px 0 0">동의하지 않으면 위약금 없이 탈퇴할 수 있고, 탈퇴 전에 기록을 백업할 수 있습니다.</p>'
        : '<div class="row"><button class="x" id="cs2-later">나중에</button><button class="x" id="cs2-snz">7일간 다시 보지 않기</button></div>')
      + '</div></div>';
    document.body.appendChild(root);
    var req = [].slice.call(root.querySelectorAll('.cs2-r')), all = root.querySelector('#cs2-all'), mkt = root.querySelector('#cs2-mkt'), ok = root.querySelector('#cs2-ok');
    function sync() { ok.disabled = !req.every(function (x) { return x.checked; }); all.checked = req.every(function (x) { return x.checked; }) && mkt.checked; }
    all.onchange = function () { req.forEach(function (x) { x.checked = all.checked; }); mkt.checked = all.checked; sync(); };
    req.concat([mkt]).forEach(function (x) { x.onchange = sync; });
    ok.onclick = save;
    var l = root.querySelector('#cs2-later'); if (l) l.onclick = close;
    var z = root.querySelector('#cs2-snz'); if (z) z.onclick = function () { try { localStorage.setItem(SNZ + user.id, String(Math.min(Date.now() + 7 * 864e5, EFF))); } catch (e) {} close(); };
    var c = root.querySelector('#cs2-chat'); if (c) c.onclick = function () { try { if (window.DS_CHAT && window.DS_CHAT.open) { close(); window.DS_CHAT.open(); return; } } catch (e) {} location.href = '/support.html'; };
    try { ok.focus({ preventScroll: true }); } catch (e) {}
  }
  function close() { if (root) { root.remove(); root = null; } window.__dsCs = 'done'; }
  function mktAsk() {
    css();
    var d = new Date(Date.parse(prev.marketing_at)), dTxt = (function (d) { return /^\/en(\/|$)/.test(location.pathname) ? d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; })(d);
    root = document.createElement('div'); root.id = 'ds-cs'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'ds-cs-h');
    root.innerHTML = '<div class="bx"><h2 id="ds-cs-h">마케팅 정보 수신, 계속 받으시겠습니까?</h2>'
      + '<p class="sub">' + dTxt + '에 새 기능·이벤트 소식(광고성 정보) 수신에 동의하셨습니다. 법에 따라 2년마다 계속 받으실지 여쭤봅니다.</p>'
      + '<div class="act"><button class="pri" id="cs2-keep">계속 받겠습니다</button><button class="x" id="cs2-stop">이제 그만 받겠습니다</button><p class="msg" id="cs2-msg" role="status"></p></div></div>';
    document.body.appendChild(root);
    function put(m) {
      var t = new Date().toISOString(), c = {}; for (var k in prev) if (Object.prototype.hasOwnProperty.call(prev, k)) c[k] = prev[k];
      c.marketing = m; c.marketing_at = t; c.marketing_reconfirm_at = t;
      sb.auth.updateUser({ data: { consent: c } }).then(function (r) { if (r && r.error) { root.querySelector('#cs2-msg').textContent = '저장하지 못했습니다. 잠시 뒤 다시 눌러 주시길 바랍니다.'; return; } close(); });
    }
    root.querySelector('#cs2-keep').onclick = function () { put(true); };
    root.querySelector('#cs2-stop').onclick = function () { put(false); };
  }
  function save() {
    if (PV) { close(); return; }   /* 미리보기: 저장하지 않음 */
    var ok = root.querySelector('#cs2-ok'), msg = root.querySelector('#cs2-msg'); ok.disabled = true; msg.textContent = '';
    var t = new Date().toISOString(), m = root.querySelector('#cs2-mkt').checked, p = prev || {};
    var c = {};
    for (var k in p) if (Object.prototype.hasOwnProperty.call(p, k)) c[k] = p[k];   /* 이전 기록 그대로 두고 */
    c.ver = VER; c.age14 = true; c.age14_at = p.age14_at || t; c.terms_at = t; c.privacy_at = t;
    if (p.ver) c.prev_ver = p.ver; c.reconsent_at = t;
    if (m !== !!p.marketing || !p.marketing_at) { c.marketing = m; c.marketing_at = t; }
    sb.auth.updateUser({ data: { consent: c } }).then(function (r) {
      if (r && r.error) { ok.disabled = false; msg.textContent = '저장하지 못했습니다. 잠시 뒤 다시 눌러 주시길 바랍니다.'; return; }
      close();
    }, function () { ok.disabled = false; msg.textContent = '저장하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.'; });
  }
  function start() {
    if (!sb) { if (!window.supabase || !window.supabase.createClient) return setTimeout(start, 300); sb = window.__dsGateSb || window.supabase.createClient(SB_URL, SB_KEY); }
    sb.auth.getUser().then(function (r) {
      user = r && r.data && r.data.user; if (!user) return;
      prev = user.user_metadata && user.user_metadata.consent;
      if (PV) { if (!document.getElementById('ds-cs')) show(); return; }
      if (prev && prev.ver && prev.ver >= VER) {
        /* 정보통신망법 제50조 제8항: 광고성 정보 수신 동의는 2년마다 계속 받을지 확인 */
        var mAt = Date.parse(prev.marketing_at || '');
        if (prev.marketing === true && mAt && Date.now() - mAt > 730 * 864e5 && !document.getElementById('ds-cs')) mktAsk();
        return;
      }
      if (!locked && snoozed()) return;
      if (!document.getElementById('ds-cs')) show();
    }).catch(function () {}).then(function () { if (!document.getElementById('ds-cs')) window.__dsCs = 'done'; });
  }
  function boot() { window.__dsCs = 'checking'; setTimeout(start, 1500); }   /* v3.50.2: 튜토리얼은 동의 확인이 끝난 뒤에 뜹니다(대표 제보 「동의 창과 튜토리얼이 동시에」) */
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
