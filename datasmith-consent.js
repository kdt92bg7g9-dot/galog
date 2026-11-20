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
    '서비스 이름을 DATASMITH에서 가록(家.log)으로 바꿨습니다. 운영자 · 계정 · 기록 · 이용 조건은 그대로입니다',
    '이력서와 스포츠는 2026년 12월 19일에 종료합니다. 종료일로부터 30일 동안은 요청하면 기록을 내려받을 수 있고, 그 뒤에는 두 서비스의 기록을 파기합니다',
    '2026년 11월 19일에 종료한 기능(플랜 · 공방 · 크레딧 · 칭호 · 기록 챌린지 · 친구 추천 · 커뮤니티 · 메모지 화면)의 정보는 2027년 1월 19일에 모두 삭제합니다. 그 전이라도 탈퇴하거나 요청하시면 삭제합니다',
    '돌봄 「육아」 기록을 원하는 분만 따로 동의하고 계정에 저장해 여러 기기 · 가족과 함께 쓸 수 있습니다(2026년 12월 20일부터, 선택). 동의하지 않으면 지금처럼 이 기기에만 저장됩니다',
    '2026년 12월 19일 이후 로그인하지 않아도 볼 수 있는 공개 화면에 광고가 표시될 수 있습니다. 기록 화면에는 광고를 넣지 않으며, 입력하신 기록은 광고에 쓰지 않습니다',
    '베타 기간에는 기능을 추가 · 변경 · 종료할 수 있고 화면이나 알림으로 안내합니다. 요금과 개인정보에 관한 변경은 30일 전에 알리고 다시 동의를 받습니다'
  ];
  void CHANGES_1216;
  var CHANGES = [
    '공방, 크레딧·상점, 칭호, 기록 챌린지, 친구 추천, 커뮤니티 화면, 메모지 화면을 2026년 11월 19일에 종료했습니다. 쌓인 기록은 탈퇴할 때까지 보관하며 요청하면 삭제합니다. 메모는 캘린더에서 봅니다',
    '베타 기간에는 기능을 추가·변경·종료할 수 있고 화면이나 알림으로 안내합니다. 요금과 개인정보에 관한 변경은 30일 전에 알리고 다시 동의를 받습니다',
    '시행일을 11월 21일로 늦췄습니다. 11월 12일과 14일에 보완한 내용도 7일 이상 미리 알려 드리기 위해서입니다. 이미 동의하신 분께도 보완된 내용을 한 번 더 확인받습니다',
    'Pet 산책 공간 Everwalk 추가: 「저장하기」를 누른 경우에만 반려동물 이름·모습·프로필을 계정에 저장(대화는 저장하지 않음). 친구를 맺으면 친구 관계·마지막 접속 시각·주고받은 선물을 저장. 「함께 쓰기」에서 두 사람이 모두 켜면 서로의 아이들이 함께 걸음',
    '베타 서비스 조항 신설: 동의 없이 유료로 전환하지 않음, 베타 종료 시 30일 전 안내와 종료 후 30일 백업 기간',
    '부정 이용 방지: 공격용 코드 입력 경고(3번이면 이용 제한), 접속 IP·이메일은 되돌릴 수 없는 값(해시)으로만 보관',
    '체험 종료 후 이용 코드 자동 발급(발급 계정 전용·숙련까지), 자동 발급 권한 회수 시 최소 30일 전 공지',
    'Asset: 가계부 추가 — 직접 적는 수입·지출 기록과 한 달 예산을 저장함(은행·카드와 연결하지 않음). 가계부 함께 보기는 내가 켠 사람에게만 보기 전용. 서비스 소개 말을 「함께 사용하는 가계부」로 바꿈',
    'Pet: 「그루밍」에 빗질·발톱 정리 기록 추가. 산책 코스 이미지는 기록한 본인이 산책마다 직접 켠 경우에만 같은 아이를 함께 돌보는 보호자에게 보임(언제든 끌 수 있음)',
    'Pet: 목욕·양치 기록 항목 추가(보호자가 직접 적는 참고 기록), 정해 둔 주기가 되면 알림(끌 수 있음)',
    '2단계 인증(선택)을 모든 회원이 켤 수 있음. 켜면 로그인할 때마다 인증 코드를 입력하며, 입력 전에는 서버도 기록을 내주지 않음. 운영팀의 서버 백업 사본은 30일 뒤 자동 삭제',
    '함께 쓰기: 연결된 상대에게 공유를 요청할 수 있음. 상대가 수락할 때만 공유가 켜짐',
    '홈 캘린더: 일정에 장소·끝나는 시각·링크·설명을 적을 수 있음(선택). 캘린더를 공유한 상대에게 장소와 시각도 보임',
    'Asset: 함께 보는 항목의 줄마다 코멘트를 남기고 함께 보는 사람을 @로 부를 수 있음. 탈퇴 통계는 누구인지 알 수 없는 형태로만 보관',
    '보내 주신 의견의 이용 범위를 분명히 적음(서비스 개선에 대가 없이 이용, 나를 알아볼 수 있게 공개하지 않음). 매시간 알림을 보내는 작업을 데이터 서버 업체로 옮김(처리하는 정보는 같음)',
    'CV 이력서 메일: 하루 전송 인원을 플랜별로 정함(30~300명, 줄어드는 플랜 없음)',
    '홈 캘린더 공유 추가: 내가 연결한 계정에 직접 켠 경우에만, 내가 직접 넣은 일정을 그 계정이 볼 수 있음(보기 전용, 메모와 서비스 내역은 제외, 언제든 끌 수 있음). 일정 제목에 「@이름」을 입력하면 그 계정에 알림이 감',
    '등급 제도를 부르는 말을 「멤버십」에서 「플랜」으로 통일(말만 바뀌고 내용은 그대로)',
    '플랜 등급 이름을 한글로 바꿈(입문·견습·숙련·달인·명장·장인 — 내용은 그대로), 홈 캘린더·이력서 메일 보내기·사업장 메일 초대 항목 추가, 무단 복제·도용 시 조치(제17조)를 분명히 적음',
    '개인정보 처리방침: 처리 근거 구분, 국외 이전 업체·국가(데이터 저장 위치: 아일랜드) 구체화, 광고성 정보는 야간에 보내지 않고 2년마다 수신 여부 확인',
    '운영자의 고의·중대한 과실로 인한 손해는 법령에 따라 책임진다는 내용 명시'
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
