/* 가록 말로 명령하기(2026-11-27 대표 「오른쪽 가운데 마이크 단추 · 말을 글자로 바꿔 명령어처럼 · 기록 · 수정 · 삭제 모두 ·
   최종 등록 전에 「다음과 같이 읽었습니다 — 등록하시겠습니까?」 · 취소 · 등록 단추 · 말로 「등록」 「취소」도」)
   · 마이크 단추(화면 오른쪽 가운데)를 누르면 듣고, 들은 말을 이 화면의 한 줄 기록(#ds-qa)에 넣어 그대로 읽힙니다.
     한 줄 기록이 칸을 채운 창(지출 · 산책 · 수유 · 혈압 등)을 열면, 그 창의 칸을 모아 「다음과 같이 읽었습니다」 확인 창을 띄웁니다.
   · 「등록」을 누르거나 말하면 그 창의 저장 단추를, 「취소」면 창을 닫습니다. 지우는 명령이면 「삭제」로 묻고 삭제 단추를 누릅니다.
     확인 없이 저절로 저장하지 않습니다(CLAUDE.md 「최종 등록 전에 한 번 확인」).
   · 말을 글자로 바꾸는 일은 브라우저(웹) 또는 휴대폰(가록 앱 — 애플 · 구글 음성 인식, 되면 기기 안에서)이 합니다.
     가록은 말소리를 받거나 저장하지 않고, 바뀐 글자는 한 줄 기록처럼 이 기기에서 읽습니다(처리방침 「말로 적기」).
   · 쓸 수 없는 곳(음성 인식이 없는 브라우저 · 아직 음성 기능이 없는 앱 판)에서는 단추를 보이지 않습니다. */
(function () {
  'use strict';
  if (window.DS_VOICE) return;
  var APP = /GalogApp\//.test(navigator.userAgent || '');
  function nat() { var C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.GalogSpeech; }
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  function can() { return !!(nat() || (!APP && SR)); }   /* 앱 안 웹 화면(WKWebView)의 웹 음성 인식은 보이기만 하고 돌지 않음 — 앱은 자체 기능만 */
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var MIC = '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/></svg>';

  function css() {
    if (document.getElementById('ds-voice-css')) return;
    var s = document.createElement('style'); s.id = 'ds-voice-css';
    s.textContent = '#ds-vfab{position:fixed;right:0;top:50%;transform:translateY(-50%);z-index:2147483050;width:46px;height:58px;border-radius:18px 0 0 18px;border:0;padding:0 0 0 4px;display:grid;place-items:center;background:var(--u-acc,#A8432F);color:#fff;box-shadow:-6px 8px 22px -10px rgba(31,27,22,.45),inset 0 0 0 1px rgba(255,255,255,.18);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:top .25s ease,opacity .2s ease}'
      + '#ds-vfab::before{content:"";position:absolute;left:7px;top:50%;width:3px;height:18px;margin-top:-9px;border-radius:2px;background:rgba(255,255,255,.35)}'
      + '#ds-vfab:active{width:52px}#ds-vfab[hidden]{display:none}@media (min-width:900px){#ds-vfab{width:50px;height:62px}}'
      + '.dsv-ov{position:fixed;inset:0;z-index:2147483200;display:flex;align-items:flex-end;justify-content:center;background:rgba(31,27,22,.38);font-family:"Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo",sans-serif}'
      + '.dsv-card{width:min(480px,100%);background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:22px 22px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;box-shadow:0 -12px 34px -18px rgba(31,27,22,.5)}'
      + '@media (min-width:700px){.dsv-ov{align-items:center}.dsv-card{border-radius:22px}}'
      + '.dsv-card h3{margin:0;font-size:18px;font-weight:800;letter-spacing:-.02em}.dsv-card .sub{font-size:13.5px;line-height:1.55;color:var(--u-mid,#685F56)}'
      + '.dsv-heard{font-size:17px;font-weight:700;line-height:1.5;min-height:26px;padding:12px 14px;border-radius:14px;background:var(--u-bg,#F3EEE3)}'
      + '.dsv-dot{width:68px;height:68px;border-radius:50%;margin:4px auto 0;display:grid;place-items:center;background:var(--u-acc,#A8432F);color:#fff;animation:dsvP 1.4s ease-in-out infinite}'
      + '@keyframes dsvP{0%,100%{box-shadow:0 0 0 0 rgba(168,67,47,.45)}50%{box-shadow:0 0 0 16px rgba(168,67,47,0)}}@media (prefers-reduced-motion:reduce){.dsv-dot{animation:none}}'
      + '.dsv-list{display:flex;flex-direction:column;gap:6px;margin:0;padding:0;list-style:none}.dsv-list li{display:flex;gap:10px;font-size:15px;line-height:1.45}.dsv-list b{flex:none;min-width:72px;color:var(--u-mid,#685F56);font-weight:600}'
      + '.dsv-bt{display:grid;grid-template-columns:1fr 1fr;gap:10px}.dsv-bt button{min-height:50px;border-radius:14px;font:inherit;font-size:16px;font-weight:800;cursor:pointer}'
      + '.dsv-bt .no{background:var(--u-bg,#F3EEE3);color:var(--u-ink,#1F1B16);border:1px solid var(--u-hair,rgba(31,27,22,.14))}.dsv-bt .yes{background:var(--u-acc,#A8432F);color:#fff;border:0}.dsv-bt .yes.del{background:#8A2B1E}'
      + '.dsv-hint{font-size:12.5px;color:var(--u-mid,#685F56);text-align:center}.dsv-hint i{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--u-acc,#A8432F);margin-right:6px;animation:dsvB 1s ease-in-out infinite}@keyframes dsvB{50%{opacity:.25}}';
    document.head.appendChild(s);
  }

  /* ---------- 듣기(웹 · 앱 공통) ---------- */
  var cur = null;
  function listen(onPart, onDone, opt) {
    opt = opt || {}; stopListen();
    var me = { got: '', done: false, h: [] }; cur = me;
    function fin(err) { if (me.done) return; me.done = true; clearTimeout(me.tq); clearTimeout(me.ti); if (cur === me) cur = null; me.h.forEach(function (h) { try { h.remove(); } catch (e) {} }); onDone(me.got, err); }
    function quiet(ms) { clearTimeout(me.tq); me.tq = setTimeout(function () { stopListen(); }, ms); }
    me.ti = setTimeout(function () { if (!me.got) stopListen(); }, opt.idle || 9000);
    var N = nat();
    if (N) {
      try {
        Promise.resolve(N.addListener('partial', function (d) { var t = String((d && d.text) || '').trim(); if (t) { me.got = t; onPart(t); quiet(opt.quiet || 1800); } })).then(function (h) { me.h.push(h); });
        Promise.resolve(N.addListener('final', function (d) { var t = String((d && d.text) || '').trim(); if (t) me.got = t; fin(); })).then(function (h) { me.h.push(h); });
        Promise.resolve(N.addListener('error', function (d) { fin((d && d.code) || 'error'); })).then(function (h) { me.h.push(h); });
        me.stop = function () { try { N.stop(); } catch (e) {} setTimeout(function () { fin(); }, 900); };
        N.start({ lang: 'ko-KR' }).catch(function (e) { fin(String((e && (e.code || e.message)) || 'error')); });
      } catch (e) { fin('error'); }
      return me;
    }
    var rec; try { rec = new SR(); } catch (e) { fin('error'); return me; }
    rec.lang = 'ko-KR'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
    rec.onresult = function (e) {
      var parts = []; for (var i = 0; i < e.results.length; i++) parts.push(String(e.results[i][0].transcript || '').trim());
      parts = parts.filter(Boolean); if (!parts.length) return;
      var lg = parts.reduce(function (a, b) { return b.length >= a.length ? b : a; }, ''), cum = parts.length > 1 && parts.every(function (x) { return lg.indexOf(x) === 0; });
      me.got = (cum ? lg : parts.join(' ')).replace(/\s+/g, ' ').replace(/[.。!?]+$/, '').trim(); onPart(me.got); quiet(opt.quiet || 1800);
    };
    rec.onerror = function (e) { var c = e && e.error; if (c === 'aborted') return; fin(c || 'error'); };
    rec.onend = function () { fin(); };
    me.stop = function () { try { rec.stop(); } catch (e) {} };
    try { rec.start(); } catch (e) { fin('error'); }
    return me;
  }
  function stopListen() { var c = cur; if (c && c.stop) c.stop(); }
  function errMsg(c) {
    return /not-allowed|denied|permission/i.test(c) ? '마이크를 쓸 수 없습니다. 기기 설정에서 가록(또는 이 브라우저)의 마이크를 허용해 주시길 바랍니다.'
      : /service-not-allowed|unavailable/i.test(c) ? '이 기기에서는 음성 인식을 쓸 수 없습니다. 기기의 받아쓰기(음성 인식) 설정을 확인해 주시길 바랍니다.'
      : /audio-capture/i.test(c) ? '마이크를 찾지 못했습니다.' : /network/i.test(c) ? '음성 인식에 연결하지 못했습니다. 인터넷 연결을 확인해 주시길 바랍니다.'
      : '말소리를 알아듣지 못했습니다. 다시 눌러 말씀해 주시길 바랍니다.';
  }

  /* ---------- 창(오버레이) ---------- */
  var ov = null;
  function close() { stopListen(); if (ov && ov.parentNode) ov.parentNode.removeChild(ov); ov = null; }
  function show(html) { css(); close(); ov = document.createElement('div'); ov.className = 'dsv-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '말로 기록'); ov.innerHTML = '<div class="dsv-card">' + html + '</div>'; document.body.appendChild(ov); ov.addEventListener('click', function (e) { if (e.target === ov) close(); }); return ov; }

  function consent(go) {
    if (ls('ds.voice.ok') === '1') return go();
    var o = show('<h3>말로 기록하기</h3><span class="sub">마이크 단추를 누른 동안만 ' + (nat() ? '휴대폰의 음성 인식(애플 · 구글)' : '이 브라우저의 음성 인식') + '이 말을 글자로 바꿉니다. 가록은 말소리를 받거나 저장하지 않으며, 바뀐 글자는 한 줄 기록처럼 이 기기에서 읽습니다. 음성 인식은 그 회사의 방식에 따라 처리됩니다.</span>'
      + '<span class="sub">등록 · 삭제 전에는 언제나 읽은 내용을 보여 드리고 한 번 더 묻습니다.</span><div class="dsv-bt"><button type="button" class="no" data-v="no">나중에</button><button type="button" class="yes" data-v="yes">시작하기</button></div>');
    o.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-v]'); if (!b) return; if (b.getAttribute('data-v') === 'yes') { ls('ds.voice.ok', '1'); go(); } else close(); });
  }

  /* 예시(2026-11-28 대표 「예시도 지금에 맞게」): 돌봄 먼저 — 이 기기에 있는 내 반려동물 · 아이 이름을 앞에 붙임(없으면 이름 없이) */
  function exText() {
    var pet = '', kid = ''; try { (window.GS && GS.targets ? GS.targets() : []).forEach(function (t) { if (t.svc === 'pet' && !pet) pet = t.name; if (t.svc === 'baby' && !kid && !/^preg/.test(t.kind || '')) kid = t.name; }); } catch (e) {}
    var esc2 = function (x) { return String(x || '').replace(/[&<>"']/g, ''); };
    return '예: ' + (pet ? esc2(pet) + ' ' : '') + '산책 30분 · ' + (kid ? esc2(kid) + ' ' : '') + '분유 120 · 기저귀 대변';
  }
  function start() {
    if (!hasQa()) return;
    consent(function () {
      var o = show('<h3>듣고 있습니다</h3><div class="dsv-dot">' + MIC + '</div><div class="dsv-heard" id="dsvHeard" aria-live="polite"><span class="sub">' + exText() + '</span></div><span class="dsv-hint">말을 마치면 잠시 뒤 저절로 읽습니다</span><div class="dsv-bt" style="grid-template-columns:1fr"><button type="button" class="no" data-v="stop">그만 듣기</button></div>');
      o.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-v="stop"]'); if (b) close(); });
      listen(function (t) { var h = document.getElementById('dsvHeard'); if (h) h.textContent = t; }, function (t, err) {
        if (!ov) return;
        if (!t) { show('<h3>다시 해 주시길 바랍니다</h3><span class="sub">' + esc(errMsg(err || '')) + '</span><div class="dsv-bt" style="grid-template-columns:1fr"><button type="button" class="no" data-v="x">닫기</button></div>').addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-v]')) close(); }); return; }
        close(); run(t);
      });
    });
  }

  /* ---------- 한 줄 기록으로 넘기고, 열린 창을 확인 받기 ---------- */
  function openDialog() {
    var w = document.getElementById('sheetWrap'), sh = document.getElementById('sheet');
    if (w && !w.hidden && sh && sh.children.length) return { box: sh, kind: 'sheet' };
    var m = document.getElementById('modal'); if (m && m.classList.contains('on')) return { box: document.getElementById('modalIn') || m, kind: 'modal' };
    if (sh && /\bon\b/.test(sh.className) && sh.children.length) return { box: sh, kind: 'psheet' };
    return null;
  }
  function vis(el) { return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length)) && getComputedStyle(el).visibility !== 'hidden'; }
  function labelOf(el, box) {
    var t = '';
    if (el.id) { var l = box.querySelector('label[for="' + el.id + '"]'); if (l) t = l.textContent; }
    if (!t) { var f = el.closest('.fld, .fm, label, .row, .field'); if (f) { var lb = f.querySelector('.lbl, label, b, span.l, .k'); if (lb && lb !== el) t = lb.textContent; } }
    if (!t) t = el.getAttribute('aria-label') || el.getAttribute('placeholder') || '';
    return String(t).replace(/\s*\(선택\)\s*/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
  }
  function fieldsOf(box) {
    var out = [], seen = {};
    [].forEach.call(box.querySelectorAll('input, select, textarea'), function (el) {
      if (!vis(el) || el.type === 'hidden' || el.type === 'file' || el.type === 'button' || el.type === 'submit') return;
      var v = '';
      if (el.type === 'checkbox' || el.type === 'radio') { if (!el.checked) return; v = '예'; }
      else if (el.tagName === 'SELECT') { var op = el.options[el.selectedIndex]; v = op ? op.textContent : ''; }
      else v = el.value;
      v = String(v || '').trim(); if (!v) return;
      var dm = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?$/.exec(v); if (dm) v = (+dm[2]) + '월 ' + (+dm[3]) + '일' + (dm[4] ? ' ' + dm[4] : '');
      var k = labelOf(el, box) || '항목'; if (seen[k + v]) return; seen[k + v] = 1;
      if (/금액|원\)?$|₩/.test(k) && /^[\d,]+$/.test(v)) v = v + '원';
      out.push([k, v.slice(0, 60)]);
    });
    var chips = [].map.call(box.querySelectorAll('.on, [aria-pressed="true"], [aria-checked="true"]'), function (x) { return x.textContent.replace(/\s+/g, ' ').trim(); }).filter(function (x, i, a) { return x && x.length <= 14 && !/^[+-]/.test(x) && a.indexOf(x) === i; });
    if (chips.length) out.push(['선택', chips.slice(0, 6).join(' · ')]);
    return out.slice(0, 9);
  }
  var SAVE_RX = /^(?:✓\s*)?(?:저장|등록|기록|기록하기|저장하기|이대로 저장|그래도 저장|추가|수정 저장|넣기|확인 후 입력|.*\s(?:저장|기록)하기)$/;
  function saveBtn(box) {
    var bs = [].filter.call(box.querySelectorAll('button, a.btn'), function (b) { return vis(b) && !b.disabled; });
    var pri = bs.filter(function (b) { return b.hasAttribute('data-save') && !/삭제/.test(b.textContent); })[0];
    return pri || bs.filter(function (b) { return SAVE_RX.test(b.textContent.replace(/\s+/g, ' ').trim()); }).pop() || null;
  }
  function delBtn(box) { return [].filter.call(box.querySelectorAll('button'), function (b) { return vis(b) && /삭제/.test(b.textContent) && !/취소/.test(b.textContent); })[0] || null; }
  function closeDialog(d) {
    if (!d) return;
    var x = d.box.closest('#sheetWrap, #modal, #sheet') || d.box;
    var c = x.querySelector('[data-close], .x, [aria-label="닫기"], .icon-btn[aria-label*="닫"]');
    if (c) c.click(); else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  }
  var YES = /등록|저장|기록해|네|예|응|좋아|확인|그래|맞아|삭제해|지워/, NO = /취소|아니|아뇨|그만|닫아|멈춰|안\s*해/;

  var runTok = 0;
  function run(text) {
    var inp = document.getElementById('ds-qa-in'), form = document.getElementById('ds-qa');
    var before = openDialog(), msg = document.getElementById('ds-qa-msg');
    window.__dsQaAt = Date.now();   /* 최근 값 채우기(datasmith-lastval.js)가 말로 채운 창을 건드리지 않게 */
    if (inp && form) {
      inp.value = text; try { inp.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      try { if (form.requestSubmit) form.requestSubmit(); else form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); } catch (e) {}
    } else if (window.DS_LOCAL_CMD) {   /* 한 줄 기록 칸이 없는 가계부 화면: 가계부가 바로 알아듣는 명령으로 */
      var lc = false; try { lc = window.DS_LOCAL_CMD(text, false); } catch (e) { lc = false; }
      if (!lc && window.DS_QA && DS_QA.go) { try { DS_QA.go(text); } catch (e) {} }   /* 가계부가 모르는 말(반려동물 · 태아 · 영유아 · 일정)은 한 줄 기록 읽기로 — 그 화면으로 넘어감(2026-11-29, 예전에는 홈으로만 갔음) */
      else if (!lc) { try { localStorage.setItem('ds.qa.cmd', JSON.stringify({ t: text, at: Date.now() })); } catch (e) {} location.href = '/ledger/?go=glance'; return; }
    } else return;
    var wantDel = /지워|지우|삭제|없애/.test(text), t0 = Date.now(), tok = ++runTok;
    (function wait() {
      if (tok !== runTok) return;   /* 새 명령이 들어오면 앞의 기다림은 그만 */
      var d = openDialog();
      if (d && (!before || d.box.innerHTML !== before.box.innerHTML || Date.now() - t0 > 900)) return setTimeout(function () { confirm(text, openDialog() || d, wantDel); }, 350);
      if (Date.now() - t0 > 6500) { try { if (msg && msg.textContent) msg.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} return; }   /* 창 없이 끝난 명령(화면 이동 · 고르기 목록)은 한 줄 기록의 안내를 그대로 둡니다 */
      setTimeout(wait, 200);
    })();
  }
  function confirm(text, d, wantDel) {
    if (!d) return;
    var sb = wantDel ? delBtn(d.box) : saveBtn(d.box);
    var head = (d.box.querySelector('.sh-h b, h3, .m-head h3, .m-head b') || {}).textContent || '';
    var F = fieldsOf(d.box);
    var list = F.map(function (f) { return '<li><b>' + esc(f[0]) + '</b><span>' + esc(f[1]) + '</span></li>'; }).join('');
    var act = wantDel ? '삭제' : '등록';
    var o = show('<h3>명령어를 다음과 같이 읽었습니다</h3><div class="dsv-heard">「' + esc(text) + '」</div>'
      + (head ? '<span class="sub">' + esc(head.replace(/\?$/, '')) + '</span>' : '') + (list ? '<ul class="dsv-list">' + list + '</ul>' : '')
      + (sb ? '<b style="font-size:16px">최종적으로 ' + act + '하시겠습니까?</b>' + (wantDel ? '<span class="sub">지운 기록은 이 기기의 휴지통에서 30일 동안 되살릴 수 있습니다.</span>' : '') : '<span class="sub">이 창에서는 바로 ' + act + '할 단추를 찾지 못했습니다. 아래 창에서 직접 확인해 주시길 바랍니다.</span>')
      + '<div class="dsv-bt"><button type="button" class="no" data-v="no">취소</button>' + (sb ? '<button type="button" class="yes' + (wantDel ? ' del' : '') + '" data-v="yes">' + act + '</button>' : '<button type="button" class="yes" data-v="look">창 보기</button>') + '</div>'
      + (sb ? '<span class="dsv-hint" id="dsvHint"><i></i>「' + act + '」 또는 「취소」라고 말씀하셔도 됩니다</span>' : ''));
    function yes() {
      close(); var b = wantDel ? delBtn(d.box) : saveBtn(d.box); if (!b) return;
      b.click();
      if (wantDel) setTimeout(function () { var b2 = delBtn(d.box); if (b2 && /한 번 더|다시 누르|확인/.test(b2.textContent)) b2.click(); }, 350);   /* 두 번 눌러 지우는 단추 — 이용자가 「삭제」로 확인함 */
    }
    function no() { close(); closeDialog(d); }
    o.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-v]'); if (!b) return; var v = b.getAttribute('data-v'); if (v === 'yes') yes(); else if (v === 'no') no(); else close(); });
    if (sb && can()) setTimeout(function () {   /* 말로 「등록」 「취소」 */
      if (!ov) return;
      listen(function () {}, function (t) {
        if (!ov) return;
        var h = document.getElementById('dsvHint');
        if (t && NO.test(t)) return no();
        if (t && YES.test(t)) return yes();
        if (h) h.innerHTML = t ? '「' + esc(t) + '」 — 단추를 눌러 주시길 바랍니다' : '단추를 눌러 주시길 바랍니다';
      }, { idle: 7000, quiet: 900 });
    }, 450);
  }

  /* ---------- 단추 ---------- */
  function mount() {
    if (!can() || document.getElementById('ds-vfab')) return;
    if (!hasQa()) return;
    css();
    var b = document.createElement('button'); b.type = 'button'; b.id = 'ds-vfab'; b.setAttribute('aria-label', '말로 기록 · 수정 · 삭제'); b.innerHTML = MIC;
    b.addEventListener('click', function (e) { e.preventDefault(); start(); });
    document.body.appendChild(b);
  }
  var TOPS = [50, 58, 42, 66, 34, 74, 28];
  function blocked(b, pct) {   /* 단추가 놓일 자리 바로 아래(왼쪽 가장자리 쪽)에 누르는 것이 있으면 피함 */
    var y = innerHeight * pct / 100;
    for (var dy = -30; dy <= 30; dy += 10) for (var dx = 6; dx <= 46; dx += 20) {
      var els = document.elementsFromPoint ? document.elementsFromPoint(innerWidth - dx, y + dy) : [];
      for (var i = 0; i < els.length; i++) { var e = els[i]; if (e === b || b.contains(e)) continue; if (e.closest && e.closest('button, a, input, select, textarea, form, [role=button], .qc, summary, #ds-qa-slot')) return true; break; }
    }
    return false;
  }
  function place(b) {
    if (b.hidden) return; var cur = +(b.getAttribute('data-top') || 50);
    if (!blocked(b, cur)) return;
    for (var i = 0; i < TOPS.length; i++) if (TOPS[i] !== cur && !blocked(b, TOPS[i])) { b.style.top = TOPS[i] + '%'; b.setAttribute('data-top', TOPS[i]); return; }
  }
  /* 검색창이 이 파일보다 먼저 그려져 마이크가 빠졌으면 붙임(2026-11-28 — 누르면 말로 기록, 동작은 datasmith-qa.js 의 [data-qa-mic]) */
  function micIn() { if (!can()) return; var f = document.querySelector('#ds-qa-slot #ds-qa'); if (!f || f.querySelector('[data-qa-mic]')) return; var sb = f.querySelector('button[type=submit]'); var m = document.createElement('button'); m.type = 'button'; m.className = 'ic'; m.setAttribute('data-qa-mic', '1'); m.setAttribute('aria-label', '말로 기록'); m.innerHTML = MIC; f.insertBefore(m, sb || null); }
  function sync() { try { micIn(); } catch (e) {} var b = document.getElementById('ds-vfab'); if (!b) return mount(); b.hidden = !hasQa() || !!openDialog() || !!ov || slotMic() || !!document.querySelector('#fam-sh, #ds-acsh, #ds-skin-sh'); place(b); }   /* 가족 · 내 계정 · 서비스 바꾸기 창이 열려 있으면 숨김(2026-11-28) */
  /* 「오늘」 · 서비스 첫 화면의 검색창에 마이크가 보이는 동안은 옆 단추를 숨김(2026-11-28 대표 「마이크도 위젯처럼」) — 스크롤로 검색창이 가려지면 다시 보임 */
  function slotMic() { var m = document.querySelector('#ds-qa-slot [data-qa-mic]') && document.querySelector('#ds-qa-slot #ds-qa'); if (!m || !m.offsetParent) return false; var r = m.getBoundingClientRect(); return r.bottom > 60 && r.top < innerHeight - 40; }
  function hasQa() { return !!(document.getElementById('ds-qa') || window.DS_LOCAL_CMD); }
  window.DS_VOICE = { start: start, run: run, can: can };
  function boot() { mount(); setInterval(sync, 700); window.addEventListener('scroll', function () { clearTimeout(boot.t); boot.t = setTimeout(sync, 120); }, { passive: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
