window.DS_NUDGE = window.DS_NUDGE || (function () { var who = null; return { take: function (n) { if (!who) who = n; return who === n; }, who: function () { return who; } }; })();   /* 한 번 들어올 때 안내는 하나 — global-nav.js 와 같은 것(그 파일이 없는 화면용) */
/* 기능 도움말(2026-11-20 대표 지시 「컨텍스트 기반 기능 가이드」) — 기능 옆 작은 ⓘ를 누르면
   그 기능의 쓰는 법 · 이어지는 기능(연계 경로) · 바로가기를 한 창에서 보여 줍니다.
   · 내용은 help/ledger.js · help/pet.js · help/baby.js (기능 하나 = 항목 하나). 이 파일은 그리는 일만 합니다.
   · 바로가기는 화면에 실제로 있는 단추와 같은 값을 눌러 엽니다(새 주소 · 새 화면을 만들지 않음).
   · 기능을 더하거나 바꾸면 그 서비스 파일의 항목도 같은 판에서 고치고 `node scripts/check-help.js` 로 점검합니다.
   · 별도 매뉴얼 단추 · 늘 떠 있는 안내판은 두지 않습니다. 한국어판에서만 엽니다. */
(function () {
  'use strict';
  if (window.DS_HELP_CTX) return;
  var path = location.pathname.replace(/^\/(?:kr|en)(?=\/|$)/, '');
  /* 2026-11-25: 영어판에도 엶(번역 끝) */
  var SVC = /^\/(semteo|ledger)(\/|$)/.test(path) ? 'ledger' : /^\/(pet|care\/pet)(\/|$)/.test(path) ? 'pet' : /^\/(baby|care\/baby)(\/|$)/.test(path) ? 'baby' : /^\/(senior|care\/senior)(\/|$)/.test(path) ? 'senior' : '';
  var GUEST = !SVC && /^\/account(\.html)?$/.test(path);   /* 내 계정 화면: 가이드에서 「백업」 등으로 왔을 때 돌아가기 단추만 */
  if (!SVC && !GUEST) return;
  var NAME = { ledger: '가계부', pet: '다이어리 · 반려동물', baby: '다이어리 · 육아', senior: '돌봄 · 어르신' };
  var PAGE = { ledger: '/ledger/', pet: '/pet/', baby: '/baby/', senior: '/senior/' };
  var DATA = window.DS_HELP_DATA = window.DS_HELP_DATA || {};
  var RET = 'ds.help.ret', PEND = 'ds.help.pend';
  /* 다른 서비스 내용 파일은 이 파일과 같은 폴더 · 같은 판(?v=)에서 읽습니다(배포 때 /kr/help/ 로 바뀌어도 맞게) */
  var ME = (document.currentScript && document.currentScript.src) || '', BASE = ME ? ME.replace(/[?#].*$/, '').replace(/[^/]*$/, '') : '/help/', VQ = (ME.match(/\?v=[\w]+/) || [''])[0];

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function seen(e) { if (!e) return false; var r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none'; }
  function ss(k, v) { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(k) || 'null'); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }

  /* ---------- 항목 찾기 (다른 서비스 항목은 「서비스:이름」) ---------- */
  function split(id) { var i = String(id).indexOf(':'); return i > 0 ? [id.slice(0, i), id.slice(i + 1)] : [SVC, id]; }
  function full(id, from) { return String(id).indexOf(':') > 0 ? id : (from || SVC) + ':' + id; }
  function node(id) { var p = split(id), d = DATA[p[0]]; return d && d.nodes && d.nodes[p[1]] ? d.nodes[p[1]] : null; }
  function loadSvc(s) {
    if (DATA[s]) return Promise.resolve();
    return new Promise(function (ok) { var sc = document.createElement('script'); sc.src = BASE + s + '.js' + VQ; sc.onload = sc.onerror = function () { ok(); }; document.head.appendChild(sc); });
  }
  /* 거꾸로 잇기: 이 기능으로 오는 앞 단계 */
  function prevOf(fid) {
    var out = [], p = split(fid);
    Object.keys(DATA).forEach(function (s) { var ns = DATA[s].nodes || {}; Object.keys(ns).forEach(function (k) { (ns[k].next || []).forEach(function (n) { if (full(n, s) === fid && out.indexOf(s + ':' + k) < 0) out.push(s + ':' + k); }); }); });
    var me = node(fid); if (me && me.prev) { var pv = full(me.prev, p[0]); out = [pv].concat(out.filter(function (x) { return x !== pv; })); }
    return out;
  }

  /* ---------- 조건(권한 · 필요한 기록) — 맞지 않으면 그 이유를 보여 주고 이동하지 않음 ---------- */
  function needMsg(n, svc) {
    if (svc !== SVC) return '';   /* 다른 화면의 조건은 그 화면에 간 뒤 확인합니다 */
    var ks = [].concat(n.need || []), C = (DATA[svc] && DATA[svc].need) || {};
    for (var i = 0; i < ks.length; i++) { var f = C[ks[i]]; if (!f) continue; var m = ''; try { m = f(); } catch (e) { m = ''; } if (m) return m; }
    return '';
  }

  /* ---------- 모양 ---------- */
  function css() {
    if ($('#ds-help-css')) return;
    var s = document.createElement('style'); s.id = 'ds-help-css';
    s.textContent =
      '.ds-chi{all:unset;box-sizing:border-box;display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;border:1.3px solid var(--u-hair2,rgba(31,27,22,.3));color:var(--u-mid,#6B6359);background:var(--u-surf,#FBF8F2);font:800 11.5px/1 inherit;cursor:pointer;flex:0 0 auto;vertical-align:middle;position:relative;opacity:.78;transition:opacity .15s,color .15s,border-color .15s}' +
      '.ds-chi::after{content:"";position:absolute;inset:-9px}' +
      '.ds-chi:hover,.ds-chi:focus-visible{opacity:1;color:var(--u-acc,#A8432F);border-color:var(--u-acc,#A8432F)}.ds-chi:focus-visible{outline:2px solid var(--u-acc,#A8432F);outline-offset:2px}' +
      '.ds-chi.a{margin-left:6px}.ds-chi.c{position:absolute;top:5px;right:5px;z-index:2}.ds-chi-host{position:relative}' +
      '@media print{.ds-chi,#ds-hp,#ds-hret{display:none!important}}' +
      '#ds-hp{position:fixed;inset:0;z-index:2147483300;display:flex;align-items:flex-end;justify-content:center}' +
      '#ds-hp .bk{position:absolute;inset:0;background:rgba(20,16,12,.42)}' +
      '#ds-hp .pn{position:relative;display:flex;flex-direction:column;width:min(560px,100%);max-height:88vh;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:24px 24px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.18);animation:dshUp .22s ease}' +
      '@media (min-width:900px){#ds-hp{justify-content:flex-end;align-items:stretch}#ds-hp .bk{background:rgba(20,16,12,.18)}#ds-hp .pn{width:420px;max-height:none;height:100%;border-radius:24px 0 0 24px;animation:dshIn .22s ease}}' +
      '@keyframes dshUp{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}@keyframes dshIn{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}' +
      '@media (prefers-reduced-motion:reduce){#ds-hp .pn{animation:none}}' +
      '#ds-hp .hd{display:flex;align-items:center;gap:6px;padding:14px 14px 8px;border-bottom:1px solid var(--u-hair,rgba(31,27,22,.1))}' +
      '#ds-hp .hd .ib{all:unset;box-sizing:border-box;display:grid;place-items:center;width:40px;height:40px;border-radius:50%;cursor:pointer;color:var(--u-ink2,#3D362E);flex:0 0 auto}' +
      '#ds-hp .hd .ib.x{border:1.5px solid var(--u-hair2,rgba(31,27,22,.28))}#ds-hp .hd .ib:focus-visible{outline:2px solid var(--u-acc,#A8432F)}#ds-hp .hd .ib[disabled]{opacity:.3;cursor:default}' +
      '#ds-hp .cr{flex:1;min-width:0;display:flex;align-items:center;gap:2px;overflow-x:auto;scrollbar-width:none;white-space:nowrap;font-size:13px;color:var(--u-mid,#6B6359)}#ds-hp .cr::-webkit-scrollbar{display:none}' +
      '#ds-hp .cr button{all:unset;cursor:pointer;padding:6px 4px;border-radius:8px;color:inherit}#ds-hp .cr button:hover{color:var(--u-ink,#1F1B16);text-decoration:underline}#ds-hp .cr b{color:var(--u-ink,#1F1B16);padding:6px 4px}#ds-hp .cr i{font-style:normal;opacity:.5}' +
      '#ds-hp .bd{flex:1;overflow:auto;overscroll-behavior:contain;padding:16px 20px 8px}' +
      '#ds-hp .kk{font-size:12.5px;font-weight:700;color:var(--u-acc,#A8432F);margin-bottom:4px}' +
      '#ds-hp h3:focus{outline:none}#ds-hp h3{margin:0 0 6px;font-size:20px;font-weight:800;letter-spacing:-.01em;line-height:1.35;word-break:keep-all}' +
      '#ds-hp .in{margin:0;font-size:15px;line-height:1.7;color:var(--u-ink2,#3D362E);word-break:keep-all}' +
      '#ds-hp .nd{margin:12px 0 0;padding:12px 14px;border-radius:14px;background:var(--u-soft,rgba(168,67,47,.1));font-size:14px;line-height:1.6;word-break:keep-all}' +
      '#ds-hp .clip{margin:12px 0 4px;border-radius:16px;overflow:hidden;border:1px solid var(--u-hair,rgba(31,27,22,.1));background:var(--u-bg,#F4EFE6);display:flex;justify-content:center;max-height:46vh}#ds-hp .clip video{max-height:46vh;width:auto;max-width:100%;display:block}' +
      /* 그림 가이드(2026-11-23 대표 「홈 화면 추가 애니메이션처럼 — 화면 그대로 말고 핵심 단추만」): 사용 순서(how)로 만든 휴대폰 그림 */
      '#ds-hp .gd{margin:14px 0 6px;padding:14px 12px 12px;border-radius:18px;background:var(--u-bg,#F4EFE6);border:1px solid var(--u-hair,rgba(31,27,22,.1));display:flex;flex-direction:column;align-items:center;gap:10px}' +
      '#ds-hp .gd-c{align-self:stretch;min-height:64px;display:flex;flex-direction:column;gap:2px}#ds-hp .gd-c small{font-size:11.5px;font-weight:800;letter-spacing:.06em;color:var(--u-acc,#A8432F)}#ds-hp .gd-c b{font-size:15px;line-height:1.45;word-break:keep-all;color:var(--u-ink,#1F1B16)}' +
      '#ds-hp .gp{all:unset;box-sizing:border-box;cursor:pointer;position:relative;width:210px;height:290px;border-radius:28px;border:6px solid var(--u-ink,#1F1B16);background:var(--u-surf,#FBF8F2);overflow:hidden;display:block;font-size:11px;color:var(--u-ink,#1F1B16)}' +
      '#ds-hp .gp:focus-visible{outline:3px solid var(--u-acc,#A8432F);outline-offset:3px}' +
      '#ds-hp .gs{position:absolute;inset:0;display:flex;flex-direction:column;gap:7px;padding:10px 10px 0;animation:gdIn .35s ease both}' +
      '#ds-hp .g-hd{display:flex;align-items:center;gap:5px;font-weight:800;font-size:11.5px;min-height:20px}#ds-hp .g-hd i{width:7px;height:7px;border-radius:50%;background:var(--u-acc,#A8432F)}#ds-hp .g-hd span{flex:1}#ds-hp .g-hd em{width:16px;height:16px;border-radius:50%;border:1.5px solid var(--u-hair2,rgba(31,27,22,.28));box-sizing:border-box}' +
      '#ds-hp .g-tb{display:flex;justify-content:space-between;border-bottom:1px solid var(--u-hair,rgba(31,27,22,.12));font-size:10.5px;color:var(--u-mid,#6B6359)}#ds-hp .g-tb span{padding:4px 2px 5px;border-bottom:2px solid transparent}#ds-hp .g-tb span.cur{color:var(--u-ink,#1F1B16);font-weight:800;border-color:var(--u-ink,#1F1B16)}' +
      '#ds-hp .g-bl{height:30px;border-radius:9px;background:var(--u-hair,rgba(31,27,22,.08));flex:none}#ds-hp .g-bl.s{height:18px;width:60%}#ds-hp .g-bl.t{height:46px}' +
      '#ds-hp .g-b{position:relative;align-self:center;display:inline-flex;align-items:center;justify-content:center;min-height:30px;max-width:92%;padding:4px 14px;border-radius:999px;border:1.5px solid var(--u-acc,#A8432F);background:var(--u-surf,#FBF8F2);color:var(--u-acc,#A8432F);font-weight:800;font-size:11.5px;text-align:center;word-break:keep-all;box-sizing:border-box}' +
      '#ds-hp .g-b.pri{align-self:stretch;max-width:none;border-radius:12px;min-height:34px;background:var(--u-acc,#A8432F);color:var(--u-on,#fff)}' +
      '#ds-hp .g-sh{position:absolute;left:0;right:0;bottom:0;top:34%;border-radius:18px 18px 0 0;background:var(--u-surf,#FBF8F2);box-shadow:0 -6px 18px -10px rgba(0,0,0,.35);padding:12px 10px 12px;display:flex;flex-direction:column;gap:8px;animation:gdUp .4s ease both;box-sizing:border-box}#ds-hp .g-sh>b{font-size:12px}' +
      '#ds-hp .g-dim{position:absolute;inset:0;background:rgba(0,0,0,.18)}' +
      '#ds-hp .g-in{height:28px;border-radius:9px;border:1.5px solid var(--u-acc,#A8432F);display:flex;align-items:center;padding:0 8px;font-weight:700;overflow:hidden;white-space:nowrap}#ds-hp .g-in span{display:inline-block;overflow:hidden;width:0;animation:gdType 1.1s steps(12) .5s forwards;border-right:1.5px solid var(--u-acc,#A8432F)}' +
      '#ds-hp .g-ch{display:flex;gap:5px;flex-wrap:wrap}#ds-hp .g-ch span{padding:4px 9px;border-radius:999px;border:1px solid var(--u-hair2,rgba(31,27,22,.28));font-size:10.5px}#ds-hp .g-ch span.pk{animation:gdPick .3s ease .8s forwards}' +
      '#ds-hp .g-top{position:absolute;top:8px;right:8px;width:24px;height:24px;border-radius:50%;border:2px solid var(--u-acc,#A8432F)}' +
      '#ds-hp .g-done{align-self:center;margin-top:30px;width:64px;height:64px;border-radius:50%;background:var(--u-acc,#A8432F);color:var(--u-on,#fff);display:flex;align-items:center;justify-content:center;animation:gdPop .45s cubic-bezier(.3,1.6,.5,1) both}' +
      '#ds-hp .tp::after{content:"";position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:var(--u-acc,#A8432F);opacity:0;animation:gdTap 1.1s ease .75s 2;pointer-events:none}' +
      '#ds-hp .tp{animation:gdPress .25s ease 1.05s 2 alternate}' +
      '#ds-hp .gd-d{display:flex;gap:6px}#ds-hp .gd-d i{width:7px;height:7px;border-radius:50%;background:var(--u-hair2,rgba(31,27,22,.28))}#ds-hp .gd-d i.on{background:var(--u-acc,#A8432F);width:18px;border-radius:4px}' +
      '#ds-hp .gd-n{font-size:11.5px;color:var(--u-mid,#6B6359)}' +
      '@keyframes gdIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@keyframes gdUp{from{transform:translateY(100%)}to{transform:none}}@keyframes gdType{to{width:7.5em}}@keyframes gdPick{to{background:var(--u-acc,#A8432F);color:var(--u-on,#fff);border-color:var(--u-acc,#A8432F)}}' +
      '@keyframes gdTap{0%{opacity:.45;transform:scale(.4)}70%{opacity:.18;transform:scale(1.5)}100%{opacity:0;transform:scale(1.7)}}@keyframes gdPress{to{transform:scale(.93)}}@keyframes gdPop{from{transform:scale(.2);opacity:0}to{transform:none;opacity:1}}' +
      '@media (prefers-reduced-motion:reduce){#ds-hp .gs,#ds-hp .g-sh,#ds-hp .g-done,#ds-hp .tp{animation:none}#ds-hp .tp::after{animation:none;opacity:.25;transform:scale(1.3)}#ds-hp .g-in span{animation:none;width:7.5em}#ds-hp .g-ch span.pk{animation:none;background:var(--u-acc,#A8432F);color:var(--u-on,#fff)}}' +
      '#ds-hp ol.steps{margin:14px 0 6px;padding-left:22px;font-size:15px;line-height:1.65}#ds-hp ol.steps li{margin:4px 0}#ds-hp details.more{margin-top:14px}' +
      '#ds-hp h4{margin:20px 0 10px;font-size:14px;font-weight:800;color:var(--u-ink,#1F1B16)}' +
      /* 연계 경로 */
      '#ds-hp .fl{display:block}' +
      '#ds-hp .hx-pv{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:0 0 8px;font-size:12.5px;color:var(--u-mid,#6B6359)}#ds-hp .hx-pv .pc{min-height:30px;padding:3px 10px;font-size:12.5px}' +
      '#ds-hp .pc{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:6px;min-height:36px;padding:6px 12px;border-radius:999px;border:1px solid var(--u-hair2,rgba(31,27,22,.28));background:var(--u-surf,#FBF8F2);font-size:13.5px;font-weight:600;color:var(--u-ink2,#3D362E);word-break:keep-all}' +
      '#ds-hp .pc:hover,#ds-hp .pc:focus-visible{border-color:var(--u-acc,#A8432F);color:var(--u-acc,#A8432F)}#ds-hp .pc:focus-visible{outline:2px solid var(--u-acc,#A8432F);outline-offset:1px}' +
      '#ds-hp .pc .sv,#ds-hp .hx-tw .sv{font-size:11px;font-weight:700;padding:1px 6px;border-radius:999px;background:var(--u-soft,rgba(168,67,47,.1));color:var(--u-acc,#A8432F);margin-right:6px;white-space:nowrap}' +
      /* 트리 */
      '#ds-hp .hx-tw{display:flex;align-items:center;gap:6px;min-height:42px;padding:4px 6px 4px 8px;border-radius:12px;border:1px solid var(--u-hair,rgba(31,27,22,.12));background:var(--u-surf,#FBF8F2)}' +
      '#ds-hp .hx-tw.rt{background:var(--u-soft,rgba(168,67,47,.1));border-color:var(--u-acc,#A8432F);color:var(--u-acc,#A8432F);font-weight:800;font-size:15px;padding:8px 12px}#ds-hp .hx-tw.rt small{margin-left:auto;font-size:12px;font-weight:700}' +
      '#ds-hp .hx-tw.k2{min-height:36px;background:var(--u-bg,#F3EEE3)}' +
      '#ds-hp .hx-tw .nm{all:unset;cursor:pointer;flex:1;min-width:0;font-size:14.5px;font-weight:700;line-height:1.4;word-break:keep-all;display:flex;align-items:center}#ds-hp .hx-tw.k2 .nm{font-size:13.5px;font-weight:600}#ds-hp .hx-tw .nm:hover{text-decoration:underline}#ds-hp .hx-tw .nm:focus-visible{outline:2px solid var(--u-acc,#A8432F)}' +
      '#ds-hp .hx-tg{all:unset;cursor:pointer;flex:0 0 28px;height:28px;display:inline-flex;align-items:center;justify-content:center;border-radius:8px;color:var(--u-mid,#6B6359)}#ds-hp .hx-tg:focus-visible{outline:2px solid var(--u-acc,#A8432F)}#ds-hp .hx-tg::before{content:"";width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg);transition:transform .15s}#ds-hp .hx-tg[aria-expanded=true]::before{transform:rotate(45deg) translate(-2px,-2px)}#ds-hp .hx-tg.no{cursor:default}#ds-hp .hx-tg.no::before{content:none}' +
      '#ds-hp .hx-tr ul{list-style:none;margin:0;padding:0 0 0 20px;position:relative}#ds-hp .hx-tr ul ul{margin-left:4px}' +
      '#ds-hp .hx-tr ul::before{content:"";position:absolute;left:7px;top:0;bottom:20px;border-left:1.5px solid var(--u-hair2,rgba(31,27,22,.28))}' +
      '#ds-hp .hx-tr li{position:relative;padding:4px 0;display:block}#ds-hp .hx-tr li::before{content:"";position:absolute;left:-13px;top:24px;width:11px;border-top:1.5px solid var(--u-hair2,rgba(31,27,22,.28))}#ds-hp .hx-tr ul ul li::before{top:22px}' +
      '#ds-hp .hx-tr .ds{margin:4px 0 2px 8px;font-size:12.5px;line-height:1.55;color:var(--u-mid,#6B6359);word-break:keep-all}' +
      '#ds-hp .hx-tr li.cl>ul,#ds-hp .hx-tr li.cl>.ds{display:none}' +
      '#ds-hp .hx-tr ul.up{padding-left:16px}#ds-hp .hx-tr ul.up>li::before{left:-9px}#ds-hp .hx-tr ul.up::before{left:6px;bottom:auto;height:26px}' +
      '#ds-hp .hx-tw.an{min-height:38px;background:var(--u-bg,#F3EEE3);border-style:dashed}#ds-hp .hx-tw.an .nm{font-size:13.5px;font-weight:600;color:var(--u-ink2,#3D362E)}#ds-hp .hx-tw small{margin-left:auto;font-size:11.5px;font-weight:700;color:var(--u-mid,#6B6359);white-space:nowrap;padding-right:6px}#ds-hp .hx-tw.rt small{color:var(--u-acc,#A8432F);padding:0}' +
      '#ds-hp .hx-more{margin:0 0 6px;font-size:12px;color:var(--u-mid,#6B6359)}' +
      '#ds-hi{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147483100;width:min(440px,calc(100vw - 24px));box-sizing:border-box;display:flex;align-items:flex-start;gap:12px;padding:14px 14px 14px 16px;border-radius:18px;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border:1px solid var(--u-hair2,rgba(31,27,22,.2));box-shadow:0 12px 32px rgba(31,27,22,.18);flex-wrap:wrap;animation:dsHiIn .3s ease}' +
      '#ds-hi .ic{flex:0 0 28px;height:28px;border-radius:50%;display:grid;place-items:center;border:1.5px solid var(--u-acc,#A8432F);color:var(--u-acc,#A8432F);font:800 15px/1 inherit}' +
      '#ds-hi .tx{flex:1 1 calc(100% - 44px);min-width:0}#ds-hi b{display:block;font-size:15px;font-weight:800;line-height:1.45;word-break:keep-all}#ds-hi p{margin:4px 0 0;font-size:13.5px;line-height:1.6;color:var(--u-ink2,#3D362E);word-break:keep-all}' +
      '#ds-hi .ok{all:unset;box-sizing:border-box;cursor:pointer;margin-left:auto;margin-top:2px;min-height:40px;padding:0 18px;border-radius:999px;background:var(--u-acc,#A8432F);color:var(--u-on,#fff);font-size:14px;font-weight:800;display:inline-flex;align-items:center}#ds-hi .ok:focus-visible{outline:2px solid var(--u-ink,#1F1B16);outline-offset:2px}' +
      '.ds-chi.ds-chi-pulse{border-color:var(--u-acc,#A8432F)!important;color:var(--u-acc,#A8432F)!important;animation:dsChiP 1.2s ease-in-out infinite}' +
      '@keyframes dsChiP{0%,100%{transform:scale(1)}50%{transform:scale(1.35)}}@keyframes dsHiIn{from{opacity:0;transform:translate(-50%,12px)}to{opacity:1;transform:translate(-50%,0)}}' +
      '@media (prefers-reduced-motion:reduce){.ds-chi.ds-chi-pulse,#ds-hi{animation:none}}' +
      '#ds-hp .hx-tw .gb{min-height:32px;padding:0 10px;font-size:12px}' +
      '#ds-hp .gb{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:36px;padding:0 12px;border-radius:999px;background:var(--u-ink,#1F1B16);color:var(--u-surf,#FBF8F2);font-size:13px;font-weight:700;flex:0 0 auto}' +
      '#ds-hp .gb:focus-visible{outline:2px solid var(--u-acc,#A8432F);outline-offset:2px}#ds-hp .gb[aria-disabled=true]{opacity:.4;cursor:not-allowed}' +
      '#ds-hp .pn2{display:flex;gap:8px;margin-top:12px}#ds-hp .pn2 .pc{flex:1 1 0;min-width:0;flex-direction:column;align-items:flex-start;justify-content:center;gap:1px;padding:8px 14px;border-radius:14px}#ds-hp .pn2 .nx2{align-items:flex-end;text-align:right}' +
      '#ds-hp .pn2 small{font-size:11.5px;font-weight:700;color:var(--u-mid,#6B6359)}#ds-hp .pn2 b{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px;font-weight:700}' +
      /* 접고 펼치기 */
      '#ds-hp details{border-top:1px solid var(--u-hair,rgba(31,27,22,.1))}#ds-hp details:last-of-type{border-bottom:1px solid var(--u-hair,rgba(31,27,22,.1))}' +
      '#ds-hp summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;min-height:48px;font-size:15px;font-weight:700}#ds-hp summary::-webkit-details-marker{display:none}' +
      '#ds-hp summary::after{content:"";width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(45deg);margin:0 6px 4px;transition:transform .15s}#ds-hp details[open] summary::after{transform:rotate(225deg);margin-bottom:-2px}' +
      '#ds-hp summary:focus-visible{outline:2px solid var(--u-acc,#A8432F);outline-offset:2px;border-radius:8px}' +
      '#ds-hp .dc{padding:0 0 14px;font-size:14.5px;line-height:1.7;color:var(--u-ink2,#3D362E);word-break:keep-all}#ds-hp .dc ol,#ds-hp .dc ul{margin:0;padding-left:22px}#ds-hp .dc ol{list-style:decimal}#ds-hp .dc ul{list-style:disc}#ds-hp .dc li{display:list-item}#ds-hp .dc li{margin:3px 0}' +
      '#ds-hp .dc dl{margin:0;display:grid;grid-template-columns:auto 1fr;gap:6px 12px}#ds-hp .dc dt{font-weight:700;color:var(--u-ink,#1F1B16)}#ds-hp .dc dd{margin:0}' +
      '#ds-hp .dc .lk{display:flex;align-items:flex-start;gap:8px;margin:6px 0}#ds-hp .dc .lk span{flex:1;font-size:13.5px;color:var(--u-mid,#6B6359);padding-top:7px}' +
      '#ds-hp .dc .q{font-weight:700;color:var(--u-ink,#1F1B16);margin-top:8px}#ds-hp .dc .q:first-child{margin-top:0}' +
      '#ds-hp .ft{padding:12px 20px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--u-hair,rgba(31,27,22,.1));display:flex;gap:8px}' +
      '#ds-hp .ft .go{all:unset;box-sizing:border-box;cursor:pointer;flex:1;display:flex;align-items:center;justify-content:center;min-height:50px;border-radius:14px;background:var(--u-acc,#A8432F);color:var(--u-on,#fff);font-size:16px;font-weight:800}' +
      '#ds-hp .ft .go:focus-visible{outline:2px solid var(--u-ink,#1F1B16);outline-offset:2px}#ds-hp .ft .go[aria-disabled=true]{background:var(--u-hair2,rgba(31,27,22,.28));cursor:not-allowed}' +
      '#ds-hret[hidden]{display:none}#ds-hret{position:fixed;left:max(12px,env(safe-area-inset-left));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:2147483200;display:flex;align-items:center;gap:2px;padding:3px;border-radius:999px;background:var(--u-ink,#1F1B16);color:var(--u-surf,#FBF8F2);box-shadow:0 6px 20px rgba(0,0,0,.22);max-width:calc(100vw - 24px)}' +
      '#ds-hret button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:4px;min-height:36px;padding:0 12px;border-radius:999px;font-size:13px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60vw}' +
      '#ds-hret button.x{padding:0;width:36px;justify-content:center;opacity:.7}#ds-hret button:focus-visible{outline:2px solid var(--u-acc,#A8432F)}' +
      '.ds-hlit{outline:3px solid var(--u-acc,#A8432F)!important;outline-offset:3px!important;border-radius:14px;transition:outline-color .4s}';
    document.head.appendChild(s);
  }

  /* ---------- ⓘ 달기 ---------- */
  var IC = '?';
  function place() {
    var d = DATA[SVC]; if (!d || !d.nodes) return;
    busy = true;
    Object.keys(d.nodes).forEach(function (k) {
      var n = d.nodes[k]; [].concat(n.at || []).forEach(function (a) {
        if (typeof a === 'string') a = { s: a };
        $$(a.s).forEach(function (el) {
          if (a.txt && (el.textContent || '').indexOf(a.txt) < 0) return;
          if (a.eq && (el.textContent || '').replace(/\s+/g, ' ').trim() !== a.eq) return;
          if (el.closest('#ds-hp,.ds-chi,[data-no-help],.quick,.sf-do-g,.sf-rows,.spmode,.sf-petbar')) return;   // 맨 위 고르기 줄의 ＋ 단추에 ⓘ 가 겹쳐 보임(2026-11-23 화면 점검)   // 체크리스트처럼 다른 기능 단추를 모아 둔 곳에는 그 기능의 ⓘ 를 달지 않음
          if (el.hasAttribute('data-chi-done')) {   // 한 요소에 하나만 — 화면이 글만 다시 그려 ⓘ 가 사라졌으면 다시 답니다
            var had = el.getAttribute('data-chi-done'), ok = el.querySelector(':scope > .ds-chi') || (el.nextElementSibling && el.nextElementSibling.classList.contains('ds-chi'));
            if (ok || had !== k) return;
          }
          if (!seen(el)) return;
          el.setAttribute('data-chi-done', k);
          var lbl = '「' + n.t + '」 도움말';
          var mode = a.m || (/^(B|STRONG|H1|H2|H3|H4)$/.test(el.tagName) ? 'in' : 'after');
          if (mode === 'c' && el.getBoundingClientRect().height < 60) mode = 'after';   // 「상세 보기」처럼 작은 단추는 모서리 ? 가 글자를 가림(2026-11-23 대표 지적) → 단추 옆에
          if (mode === 'c') {
            if (getComputedStyle(el).position === 'static') el.classList.add('ds-chi-host');
            var sp = document.createElement('span'); sp.className = 'ds-chi c'; sp.setAttribute('data-chi', k); sp.setAttribute('aria-hidden', 'true'); sp.title = lbl; sp.textContent = IC;
            el.appendChild(sp);
          } else {
            var b = document.createElement('button'); b.type = 'button'; b.className = 'ds-chi a'; b.setAttribute('data-chi', k); b.setAttribute('aria-label', lbl); b.title = lbl; b.textContent = IC;
            if (mode === 'in') el.appendChild(b); else el.insertAdjacentElement('afterend', b);
          }
        });
      });
    });
    busy = false;
  }
  var busy = false, tm = 0;
  function schedule() { if (busy || tm) return; tm = setTimeout(function () { tm = 0; try { place(); } catch (e) {} }, 250); }

  /* ---------- 가이드 창 ---------- */
  var ST = null;   // { stack: [full id], open: {fid: [sec]} }
  function close() { clearTimeout(GT); var w = $('#ds-hp'); if (w) w.remove(); document.removeEventListener('keydown', onKey, true); if (ST && ST.focus) try { ST.focus.focus(); } catch (e) {} }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'Tab') { var w = $('#ds-hp .pn'); if (!w) return; var f = $$('button,a[href],summary,[tabindex="0"]', w).filter(seen); if (!f.length) return; var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  }
  function chip(fid, extra) {
    var n = node(fid); if (!n) return '';
    var sv = split(fid)[0];
    return '<button type="button" class="pc" data-h="' + esc(fid) + '"' + (extra || '') + '>' + (sv !== SVC ? '<span class="sv">' + esc(NAME[sv].replace('돌봄 · ', '')) + '</span>' : '') + esc(n.t) + '</button>';
  }
  function goBtn(fid, small) {
    var n = node(fid); if (!n || !n.go) return '';
    var m = needMsg(n, split(fid)[0]);
    return '<button type="button" class="gb" data-run="' + esc(fid) + '"' + (m ? ' aria-disabled="true" title="' + esc(m) + '"' : '') + ' aria-label="' + esc(n.t) + ' 바로가기">' + (small ? '바로가기' : '이 기능 사용하기') + ' ›</button>';
  }
  /* ---------- 그림 가이드 ----------
     기능마다 사용 순서(how)의 한 줄을 휴대폰 그림 한 장면으로 바꿔 차례로 보여 줍니다. 실제 화면을 찍지 않고 핵심 단추만 그립니다 —
     새 기능도 how 만 적으면 저절로 그림이 생깁니다(check-help 가 how 를 확인). 「」 안의 말이 누를 단추, 탭 이름이면 탭 줄, 입력 · 고르기 · 저장은 아래 창으로. */
  var GTAB = ['대시보드', '기록', '통계', '설정'];
  function gScene(stp, n, sv, last, ctab) {
    var q = [], m, re = /「([^」]{1,24})」/g; while ((m = re.exec(stp))) q.push(m[1]);
    var parts = q.length ? q[q.length - 1].split(/\s*›\s*/) : [], tgt = parts.length ? parts[parts.length - 1] : '', tab = '';
    q.concat(parts).forEach(function (x) { if (GTAB.indexOf(x) >= 0) tab = x; }); if (!tab) tab = ctab || '';
    var hd = '<div class="g-hd"><i></i><span>' + esc(NAME[sv].replace('돌봄 · ', '')) + '</span><em></em><em></em></div>';
    var tb = function (cur, tp) { return '<div class="g-tb">' + GTAB.map(function (t) { return '<span class="' + (t === cur ? 'cur' : '') + (tp && t === cur ? ' tp' : '') + '" style="position:relative">' + t + '</span>'; }).join('') + '</div>'; };
    var bl = '<div class="g-bl s"></div><div class="g-bl t"></div><div class="g-bl"></div>';
    if (tab && tgt === tab) return hd + tb(tab, true) + bl + '<div class="g-bl"></div>';
    var isSave = /^(저장|이대로 저장|확인|보내기|추가|동의하고 켜기|저장하기|기록|넣기|만들기)/.test(tgt);
    var sheet = function (inner) { return hd + tb(tab || '대시보드') + bl + '<div class="g-dim"></div><div class="g-sh"><b>' + esc(n.t) + '</b>' + inner + '</div>'; };
    if (/맨 위|위쪽/.test(stp) && !/오른쪽 위/.test(stp) && !isSave) return hd + '<div class="g-ch" style="flex-wrap:nowrap">' + (tgt ? '<span class="g-b tp" style="align-self:auto;min-height:24px;padding:2px 12px">' + esc(tgt) + '</span>' : '<span class="tp" style="position:relative;background:var(--u-acc,#A8432F)">\u3000\u3000</span>') + '<span>\u3000\u3000\u3000</span><span>\u3000\u3000</span></div>' + tb(tab || '대시보드') + bl;
    if (/오른쪽 위|머리줄|동그라미/.test(stp) && !isSave) return hd + tb(tab || '대시보드') + bl + '<span class="g-top tp"></span>' + (tgt ? '<span class="g-b tp" style="margin-top:6px">' + esc(tgt) + '</span>' : '');
    if (!tgt && /입력|적습니다|씁니다|붙여 넣|넣습니다/.test(stp)) return sheet('<div class="g-in"><span>' + (/금액|원\b|만 /.test(stp) ? '30,000' : /이름/.test(stp) ? '(예시)' : /한 줄/.test(stp) ? '한 줄 기록' : '\u2026') + '</span></div><div class="g-bl s"></div><div class="g-b pri" style="opacity:.5">저장</div>');
    if (!tgt && /고릅니다|정합니다|선택|켭니다|바꿉니다/.test(stp)) return sheet('<div class="g-bl" style="height:26px"></div><div class="g-ch"><span>\u3000\u3000</span><span class="pk">\u3000\u3000\u3000</span><span>\u3000\u3000</span></div><div class="g-ch"><span class="pk">\u3000\u3000</span><span>\u3000\u3000\u3000</span><span>\u3000\u3000</span></div><div class="g-b pri" style="opacity:.5">저장</div>');
    if (isSave) return sheet('<div class="g-bl" style="height:26px"></div><div class="g-ch"><span class="pk" style="animation:none;background:var(--u-acc,#A8432F);border-color:var(--u-acc,#A8432F)">\u3000\u3000</span><span>\u3000\u3000\u3000</span></div><div class="g-bl s"></div><div class="g-b pri tp">' + esc(tgt) + '</div>');
    if (tgt) return hd + tb(tab || '대시보드') + '<div class="g-bl s"></div><div class="g-bl t"></div><span class="g-b tp">' + esc(tgt) + '</span><div class="g-bl"></div><div class="g-bl"></div>';
    return hd + tb(tab || '대시보드') + '<div class="g-bl s"></div><div class="g-bl t tp" style="position:relative;outline:2px solid var(--u-acc,#A8432F)"></div><div class="g-bl"></div><div class="g-bl"></div>';
  }
  function gTab(H, k) { var t = ''; for (var i = 0; i < k; i++) { var m = /「([^」]+)」/g, x; while ((x = m.exec(H[i]))) x[1].split(/\s*›\s*/).forEach(function (y) { if (GTAB.indexOf(y) >= 0) t = y; }); } return t; }
  function guideHTML(n, sv) {
    var H = (n.how || []).filter(Boolean); if (!H.length) return '';
    return '<div class="gd" data-gd="0" data-gn="' + H.length + '"><div class="gd-c" aria-live="polite"></div><button type="button" class="gp" aria-label="다음 단계 보기"></button><div class="gd-d" aria-hidden="true">' + H.map(function (x, i) { return '<i' + (i ? '' : ' class="on"') + '></i>'; }).join('') + '<i></i></div><span class="gd-n">그림을 누르면 다음 단계로 넘어갑니다</span></div>';
  }
  var GT = null;
  function gShow(w, n, sv, k) {
    var g = $('.gd', w); if (!g) return; var H = (n.how || []).filter(Boolean), N = H.length; k = ((k % (N + 1)) + N + 1) % (N + 1); g.setAttribute('data-gd', k);
    var done = k === N;
    $('.gd-c', g).innerHTML = done ? '<small>완료</small><b>' + esc(n.t) + ', 이렇게 씁니다</b>' : '<small>STEP ' + (k + 1) + ' / ' + N + '</small><b>' + esc(H[k]) + '</b>';
    $('.gp', g).innerHTML = '<div class="gs">' + (done ? '<div class="g-hd"><i></i><span>' + esc(NAME[sv].replace('돌봄 · ', '')) + '</span></div><div class="g-done"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div><b style="align-self:center;font-size:12px;margin-top:6px">' + esc(n.t) + '</b>' : gScene(H[k], n, sv, k === N - 1, gTab(H, k))) + '</div>';
    [].forEach.call(g.querySelectorAll('.gd-d i'), function (d, i) { d.className = i === k ? 'on' : ''; });
    clearTimeout(GT); var rm = false; try { rm = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
    if (!rm) GT = setTimeout(function () { if (document.body.contains(g)) gShow(w, n, sv, k + 1); }, done ? 2200 : 3000);
  }
  function render(focusTop) {
    var fid = ST.stack[ST.stack.length - 1], n = node(fid); if (!n) return close();
    var sv = split(fid)[0], D = DATA[sv] || {};
    var w = $('#ds-hp');
    if (!w) {
      w = document.createElement('div'); w.id = 'ds-hp'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
      w.innerHTML = '<div class="bk" data-hx="1"></div><section class="pn"><div class="hd"><button type="button" class="ib bkb" aria-label="이전 가이드로"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg></button><nav class="cr" aria-label="지나온 가이드"></nav><button type="button" class="ib x" data-hx="1" aria-label="닫기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="bd"></div><div class="ft"></div></section>';
      document.body.appendChild(w);
      w.addEventListener('click', onPanel);
      w.addEventListener('toggle', function (e) { var dd = e.target; if (!dd || dd.tagName !== 'DETAILS') return; var f2 = ST.stack[ST.stack.length - 1]; var o = ST.open[f2] = ST.open[f2] || {}; o[dd.getAttribute('data-k')] = dd.open; }, true);
      document.addEventListener('keydown', onKey, true);
    }
    w.setAttribute('aria-label', n.t + ' 도움말');
    /* 지나온 길 */
    $('.cr', w).innerHTML = ST.stack.map(function (x, i) { var nx = node(x); if (!nx) return ''; return (i ? '<i aria-hidden="true">›</i>' : '') + (i === ST.stack.length - 1 ? '<b aria-current="page">' + esc(nx.t) + '</b>' : '<button type="button" data-crumb="' + i + '">' + esc(nx.t) + '</button>'); }).join('');
    $('.bkb', w).disabled = ST.stack.length < 2;
    /* 본문 */
    var m = needMsg(n, sv), h = '';
    h += '<div class="kk">' + esc(NAME[sv]) + ' · 기능 가이드</div><h3 id="ds-hp-t">' + esc(n.t) + '</h3><p class="in">' + esc(n.d) + '</p>';
    if (m) h += '<div class="nd" role="note"><b>지금은 바로 쓸 수 없습니다.</b> ' + esc(m) + (n.needGo ? ' ' + chip(full(n.needGo, sv)) : '') + '</div>';
    else if (n.cond) h += '<div class="nd" role="note">' + esc(n.cond) + '</div>';
    if (sv !== SVC && n.go) h += '<div class="nd" role="note">「이 기능 사용하기」를 누르면 ' + esc(NAME[sv]) + ' 화면으로 이동해 이 기능을 엽니다. 화면 아래 「가이드로」 단추로 다시 돌아올 수 있습니다.</div>';
    /* 움직이는 그림 + 사용 순서를 먼저, 나머지(이어지는 길 · 입력 항목 · 연결 · 문제)는 「더 알아보기」 안에(2026-11-23 대표 「트리는 이해하기 어렵다 — 기능마다 움직이는 그림」) */
    if (n.how && n.how.length) h += '<ol class="steps">' + n.how.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
    var op = ST.open[fid] || {};
    h += '<details class="more" data-k="more"' + (op.more ? ' open' : '') + '><summary>더 알아보기</summary><div class="dc">';
    /* 연계 경로 */
    var pv = prevOf(fid).slice(0, 4), nx = (n.next || []).map(function (x) { return full(x, sv); }).filter(node);
    h += '<h4>' + (ST.stack.length > 1 ? '지나온 길과 이어지는 길' : '이 기능에서 이어지는 길') + '</h4><div class="fl" role="group" aria-label="연계 경로">';
    var anc = ST.stack.slice(0, -1).map(function (x, i) { return { id: x, i: i }; }).filter(function (a) { return node(a.id); }).slice(-3);
    if (pv.length && !anc.length) h += '<div class="hx-pv" aria-label="앞 단계"><span>앞 단계</span>' + pv.map(function (x) { return chip(x); }).join('') + '</div>';
    var tOpen = (ST.open[fid] || {}).tree || {};
    function svTag(x) { var s2 = split(x)[0]; return s2 !== sv ? '<span class="sv">' + esc(NAME[s2].replace('돌봄 · ', '')) + '</span>' : ''; }
    h += '<div class="hx-tr">';
    if (anc.length) {
      if (ST.stack.length - 1 > anc.length) h += '<p class="hx-more">앞에서 ' + (ST.stack.length - 1 - anc.length) + '단계 더 거쳐 왔습니다. 맨 위 경로에서 볼 수 있습니다.</p>';
      anc.forEach(function (a, k) { h += (k ? '<ul class="up"><li>' : '') + '<div class="hx-tw an"><button type="button" class="nm" data-crumb="' + a.i + '">' + svTag(a.id) + esc(node(a.id).t) + '</button><small>' + (k === anc.length - 1 ? '방금 전 화면' : '거쳐 온 기능') + '</small></div>'; });
      h += '<ul class="up"><li>';
    }
    h += '<div class="hx-tw rt" aria-current="step"><span>' + esc(n.t) + '</span><small>' + (anc.length ? '방금 누른 기능' : '지금 보는 기능') + '</small></div>';
    if (nx.length) {
      h += '<ul>';
      nx.forEach(function (x, i) {
        var c = node(x), s2 = split(x)[0], kids = (c.next || []).map(function (y) { return full(y, s2); }).filter(function (y) { return node(y) && y !== fid; }).slice(0, 5);
        var op2 = tOpen[x] === undefined ? i === 0 : tOpen[x];
        h += '<li' + (op2 ? '' : ' class="cl"') + '><div class="hx-tw">'
          + '<button type="button" class="hx-tg" data-tg="' + esc(x) + '" aria-expanded="' + (op2 ? 'true' : 'false') + '" aria-label="' + esc(c.t) + (op2 ? ' 접기' : ' 펴기') + '"></button>'
          + '<button type="button" class="nm" data-h="' + esc(x) + '">' + svTag(x) + esc(c.t) + '</button>' + goBtn(x, true) + '</div>'
          + '<p class="ds">' + esc((n.via && n.via[x.replace(sv + ':', '')]) || c.d) + '</p>';
        if (kids.length) h += '<ul aria-label="' + esc(c.t) + '에서 이어서">' + kids.map(function (y) { return '<li><div class="hx-tw k2"><button type="button" class="nm" data-h="' + esc(y) + '">' + svTag(y) + esc(node(y).t) + '</button>' + goBtn(y, true) + '</div></li>'; }).join('') + '</ul>';
        h += '</li>';
      });
      h += '</ul>';
    } else h += '<p class="in" style="font-size:13.5px;margin-top:10px">이 기능에서 바로 이어지는 다음 단계는 없습니다. 아래 「다른 기능과 연결」을 보시길 바랍니다.</p>';
    for (var q = 0; q < anc.length; q++) h += '</li></ul>';
    h += '</div></div>';
    var p1 = pv[0], n1 = nx[0];
    if (p1 || n1) h += '<div class="pn2">' + (p1 ? '<button type="button" class="pc pv2" data-h="' + esc(p1) + '"><small>‹ 이전 단계</small><b>' + esc(node(p1).t) + '</b></button>' : '') + (n1 ? '<button type="button" class="pc nx2" data-h="' + esc(n1) + '"><small>다음 단계 ›</small><b>' + esc(node(n1).t) + '</b></button>' : '') + '</div>';
    /* 접고 펼치는 칸 */
    function sec(k, title, body, dflt) { if (!body) return ''; var o = op[k] === undefined ? dflt : op[k]; return '<details data-k="' + k + '"' + (o ? ' open' : '') + '><summary>' + title + '</summary><div class="dc">' + body + '</div></details>'; }
    h += '<div style="margin-top:18px">';
    h += sec('when', '사용 시점', n.when ? '<p style="margin:0">' + esc(n.when) + '</p>' : '', false);
    h += sec('fields', '입력하는 항목', n.fields && n.fields.length ? '<dl>' + n.fields.map(function (f) { return '<dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd>'; }).join('') + '</dl>' : '', false);
    h += sec('links', '다른 기능과 연결', n.links && n.links.length ? n.links.map(function (l) { var lid = full(l[0], sv); if (!node(lid)) return ''; return '<div class="lk">' + chip(lid) + '<span>' + esc(l[1] || node(lid).d) + '</span></div>'; }).join('') : '', false);
    h += sec('fix', '자주 생기는 문제', n.trouble && n.trouble.length ? n.trouble.map(function (q) { return '<p class="q">' + esc(q[0]) + '</p><p style="margin:2px 0 0">' + esc(q[1]) + '</p>'; }).join('') : '', false);
    h += '</div></details>';
    h += '</div>';
    var bd = $('.bd', w); bd.innerHTML = h; if (focusTop !== false) bd.scrollTop = 0;
    /* 아래 단추 */
    $('.ft', w).innerHTML = n.go ? '<button type="button" class="go" data-run="' + esc(fid) + '"' + (m ? ' aria-disabled="true"' : '') + '>' + esc(n.goT || '이 기능 사용하기') + '</button>' : '<span class="in" style="font-size:13.5px">' + esc(n.noGo || '이 내용은 화면 이동 없이 읽는 안내입니다.') + '</span>';
    if (focusTop !== false) try { var ht = $('#ds-hp-t', w); ht.setAttribute('tabindex', '-1'); ht.focus({ preventScroll: true }); } catch (e) {}
  }
  function onPanel(e) {
    var t = e.target;
    if (t.closest('[data-hx]')) return close();
    var gp = t.closest('.gp'); if (gp) { var g0 = gp.closest('.gd'), f0 = ST.stack[ST.stack.length - 1], n0 = node(f0); if (g0 && n0) gShow($('#ds-hp'), n0, split(f0)[0], +g0.getAttribute('data-gd') + 1); return; }
    if (t.closest('.bkb')) { if (ST.stack.length > 1) { ST.stack.pop(); render(); } return; }
    var cr = t.closest('[data-crumb]'); if (cr) { ST.stack = ST.stack.slice(0, +cr.getAttribute('data-crumb') + 1); return render(); }
    var r = t.closest('[data-run]'); if (r) { if (r.getAttribute('aria-disabled') === 'true') { var nm = node(r.getAttribute('data-run')); toast(needMsg(nm, split(r.getAttribute('data-run'))[0]) || '지금은 쓸 수 없습니다'); return; } return run(r.getAttribute('data-run')); }
    var tg = t.closest('[data-tg]'); if (tg) { var f3 = ST.stack[ST.stack.length - 1], o3 = ST.open[f3] = ST.open[f3] || {}, tt = o3.tree = o3.tree || {}, li = tg.closest('li'), on = li.classList.toggle('cl'); tt[tg.getAttribute('data-tg')] = !on; tg.setAttribute('aria-expanded', on ? 'false' : 'true'); tg.setAttribute('aria-label', tg.getAttribute('aria-label').replace(/ (접기|펴기)$/, on ? ' 펴기' : ' 접기')); return; }
    var hb = t.closest('[data-h]'); if (hb) { var id = hb.getAttribute('data-h'), s0 = split(id)[0]; return loadSvc(s0).then(function () { if (!node(id)) return; var at = ST.stack.indexOf(id); if (at >= 0) ST.stack = ST.stack.slice(0, at + 1); else ST.stack.push(id); render(); }); }
  }
  function open(id, keep) {
    css();
    var fid = full(id);
    if (!keep || !ST) ST = { stack: [fid], open: {} };
    ST.focus = document.activeElement;
    /* 다른 서비스로 이어지는 단계도 보이도록 세 서비스 내용을 함께 읽습니다(작은 파일) */
    return Promise.all(['ledger', 'pet', 'baby'].map(loadSvc)).then(function () { render(); });
  }

  /* ---------- 실제 화면 위 안내(2026-11-23 대표 「i 말고 ?를 옆에 두고, 실제 화면에서 어디에 입력 · 누를지 빨간 반투명 동그라미로 · 메시지 띄우면서」) ----------
     · ? 를 누르면 그 기능의 사용 순서(how)를 한 줄씩, 실제 화면의 칸 · 단추에 동그라미를 띄우고 말풍선으로 알려 줍니다.
     · 단계마다 화면에서 찾을 곳: 항목의 tour[i](s: 고르는 말 · x: 글자 · m: 말풍선 글) → 없으면 how[i] 의 「」 안 글자(경로는 › 로 나눠 지금 보이는 곳부터)
       → 「」 가 없고 입력 · 고르기 문장이면 그 칸 이름이 들어 있는 입력 칸.
     · 저장 · 삭제처럼 바로 실행되는 단추도 누르지 않고 자리만 보여 줍니다 — 누르는 것은 언제나 이용자. 이용자가 동그라미 자리를 누르면 다음 단계로 저절로 넘어갑니다.
     · 새 기능도 how 만 맞게 적으면 저절로 안내가 생깁니다(check-help · scripts/qa-tour 가 화면에서 찾을 수 있는지 점검). */
  var TR = null;
  var TABS = ['대시보드', '기록', '통계', '설정'];
  function nrm(s) { return String(s || '').replace(/[\s＋+›>·「」]/g, '').replace(/[()]/g, '').toLowerCase(); }
  function topLayer() {
    /* 2026-11-25: 아래쪽 「홈 화면에 추가」 띠(.lvi-wrap)처럼 작은 안내 창을 화면 층으로 보면 짚을 곳을 못 찾아 어두운 화면만 남았음 */
    var c = $$('#sheetWrap:not([hidden]) #sheet, .modal.on, .sheet.on, #modal.on, .sheet-wrap.on, [role=dialog]:not(#ds-hp):not(#ds-tr):not(.lvi-wrap)').filter(function (e) { return seen(e) && (!e.matches('[role=dialog]') || e.matches('#sheet,.sheet,.modal') || e.getBoundingClientRect().height >= 200); });
    return c.length ? c[c.length - 1] : document;
  }
  var CLICK = 'button,a[href],[role=button],[role=tab],summary,label,select,input[type=checkbox],input[type=radio],[data-act],[data-tab],[data-t],[tabindex="0"]';
  function textOf(e) { return (e.getAttribute && (e.getAttribute('aria-label') || '')) + '\u0001' + (e.innerText || e.value || e.placeholder || ''); }
  function byText(txt, scope) {
    var w = nrm(txt); if (!w) return null;
    var tabHit = TABS.indexOf(String(txt).trim()) >= 0;
    if (tabHit) { var t0 = $$('#tabs [data-tab], #ds-tabs [data-t], .tabs button, [role=tab]').filter(function (e) { return seen(e) && nrm(e.innerText) === w; })[0]; return t0 || null; }   /* 탭 이름은 탭 줄에서만(같은 글자의 다른 단추를 짚지 않게) */
    var roots = scope && scope !== document ? [scope, document] : [document], best = null, bs = 0;
    for (var ri = 0; ri < roots.length && !best; ri++) {
      $$(CLICK, roots[ri]).forEach(function (e) {
        if (!seen(e) || e.closest('#ds-tr,#ds-hp,#ds-hret,.ds-chi,.ds-tt>.ds-w')) return;
        var parts = textOf(e).split('\u0001'), a = nrm(parts[0]), t = nrm(parts[1]), sc = 0;
        if (t === w || a === w) sc = 3; else if (t.indexOf(w) === 0 || a.indexOf(w) === 0) sc = 2; else if (w.length >= 2 && (t.indexOf(w) >= 0 || a.indexOf(w) >= 0) && t.length < w.length + 14) sc = 1;
        if (!sc) return; var r = e.getBoundingClientRect(), area = r.width * r.height;
        var s2 = sc * 1e7 - area; if (s2 > bs) { bs = s2; best = e; }
      });
    }
    return best;
  }
  var FIELD_WORDS = /(이름|금액|날짜|시각|시간|메모|분류|종류|상대방|사람|내용|몸무게|키|양|횟수|주소|제목|가격|목표|비율|카드|통장|기간|개월|일|병원|약|사료|간식|물|체온|증상|사진|파일|이메일|코드|비밀번호|설명|단위|용량|칼로리|무게|길이|장소|링크)/g;
  function fieldFor(step, scope) {
    var root = scope || document, words = (step.match(FIELD_WORDS) || []);
    var ins = $$('input:not([type=hidden]):not([type=checkbox]):not([type=radio]),textarea,select', root).filter(function (e) { return seen(e) && !e.closest('#ds-tr,#ds-hp'); });
    if (!ins.length) return null;
    for (var i = 0; i < words.length; i++) {
      var hit = ins.filter(function (e) { var f = e.closest('.fld,label,.row,div'); var lb = (e.labels && e.labels[0] && e.labels[0].innerText) || (f && f.innerText) || ''; return lb.indexOf(words[i]) >= 0 || (e.placeholder || '').indexOf(words[i]) >= 0 || (e.getAttribute('aria-label') || '').indexOf(words[i]) >= 0; })[0];
      if (hit) return hit;
    }
    if (!scope || scope === document) return null;   /* 창이 열려 있지 않으면 낱말이 맞는 칸만 */
    return ins.filter(function (e) { return !e.value; })[0] || ins[0];
  }
  var HEADS = 'b,strong,h2,h3,h4,.k,summary,th,legend,label,.lab,[data-fold-label]';
  var STOPW = /^(저장|확인|기록|추가|닫기|취소|다음|이전|보기|선택|누릅니다|합니다|입니다|있습니다|나|전체)$/;
  function nounMatch(step, scope) {
    var w = nrm(step), best = null, bl = 0;
    [scope, document].forEach(function (root, ri) {
      if (best && ri) return; if (!root) return;
      $$(CLICK + ',' + HEADS, root).forEach(function (e) {
        if (!seen(e) || e.closest('#ds-tr,#ds-hp,#ds-hret,.ds-chi,.ds-tt>.ds-w,#tabs,#ds-tabs,.tabs')) return;
        var t = (e.innerText || e.placeholder || e.getAttribute('aria-label') || '').split('\n')[0].trim(), tn = nrm(t);
        if (tn.length < 2 || tn.length > 18 || STOPW.test(t) || w.indexOf(tn) < 0) return;
        var sc = tn.length * 10 + (e.matches(CLICK) ? 5 : 0);
        if (sc > bl) { bl = sc; best = e; }
      });
    });
    return best;
  }
  function byHead(txt, scope) {
    var w = nrm(txt); if (!w) return null; var best = null, ba = 1e12;
    [scope || document, document].forEach(function (root) { if (best) return; $$(HEADS, root).forEach(function (e) { if (!seen(e) || e.closest('#ds-tr,#ds-hp,.ds-chi')) return; var t = nrm((e.innerText || '').split('\n')[0]); if (t === w || (t.indexOf(w) === 0 && t.length < w.length + 10)) { var r = e.getBoundingClientRect(), ar = r.width * r.height; if (ar < ba) { ba = ar; best = e; } } }); });
    return best;
  }
  function stepTarget(n, k, strict) {
    var H = (n.how || []).filter(Boolean), t = (n.tour || [])[k] || {}, step = H[k] || '', scope = topLayer(), el = null;
    if (t.none) return null;   /* 화면 한 곳이 아니라 말풍선으로만 알려 주는 단계 */
    /* s 가 목록이면 앞의 것(더 안쪽 화면)부터 봅니다 — 예: [안쪽 단추, 그 화면으로 가는 단추] */
    if (t.s) { [].concat(t.s).some(function (sel) { el = $$(sel).filter(function (e) { return seen(e) && (!t.x || (e.innerText || e.getAttribute('aria-label') || '').indexOf(t.x) >= 0); })[0] || null; return !!el; }); if (el || !t.fb) return el; }   /* 정해 둔 자리가 없으면 다른 글자로 짐작하지 않습니다(fb: 짐작 허용) */
    var q = [], m, re = /「([^」]{1,40})」/g; while ((m = re.exec(step))) q.push(m[1]);
    var segs = []; q.forEach(function (x) { x.split(/\s*›\s*/).forEach(function (y) { if (y) segs.push(y); }); });
    for (var i = segs.length - 1; i >= 0 && !el; i--) el = byText(segs[i], scope);
    for (var j = segs.length - 1; j >= 0 && !el; j--) el = byHead(segs[j], scope);
    if (strict) return el;   /* 바로 옮길지 정할 때는 「」 · 정해 둔 자리만 봅니다 */
    if (!el && /[‹›]/.test(step.replace(/「[^」]*」/g, ''))) el = $$('button').filter(function (e) { return seen(e) && /^[‹›<>]$/.test((e.innerText || '').trim()); })[0] || null;
    if (!el && /입력|적습니다|씁니다|넣습니다|넣고|넣으면|붙여 넣|고릅니다|고르고|선택|정합니다/.test(step)) el = fieldFor(step, scope);
    if (!el) el = nounMatch(step, scope);
    return el;
  }
  function tcss() {
    if ($('#ds-tr-css')) return;
    var s = document.createElement('style'); s.id = 'ds-tr-css';
    s.textContent = '#ds-tr{position:fixed;inset:0;z-index:2147483300;pointer-events:none}#ds-tr svg{position:absolute;inset:0;width:100%;height:100%}' +
      '#ds-tr .rg{position:absolute;border-radius:50%;background:rgba(168,67,47,.26);border:3px solid var(--u-acc,#A8432F);box-shadow:0 0 0 10px rgba(168,67,47,.16);transition:all .3s ease;animation:dsTrP 1.4s ease-in-out infinite}' +
      '@keyframes dsTrP{0%,100%{box-shadow:0 0 0 6px rgba(168,67,47,.2)}50%{box-shadow:0 0 0 16px rgba(168,67,47,.06)}}' +
      '#ds-tr .bb{position:absolute;left:12px;right:12px;margin:0 auto;max-width:460px;pointer-events:auto;background:var(--u-surf,#FBF8F2);color:var(--u-ink,#1F1B16);border-radius:18px;padding:14px 16px 12px;box-shadow:0 12px 34px rgba(0,0,0,.28);box-sizing:border-box;transition:top .3s ease,bottom .3s ease}' +
      '#ds-tr .bb small{display:block;font-size:12px;font-weight:800;color:var(--u-acc,#A8432F)}#ds-tr .bb b{display:block;margin:6px 0 12px;font-size:17px;line-height:1.45;word-break:keep-all}' +
      '#ds-tr .bb .r{display:flex;align-items:center;gap:8px}#ds-tr .bb button{all:unset;box-sizing:border-box;cursor:pointer;min-height:42px;display:inline-flex;align-items:center;justify-content:center;border-radius:999px;font-size:14px;font-weight:800}' +
      '#ds-tr .bb .st{color:var(--u-mid,#6B6359);font-weight:600;padding:0 6px}#ds-tr .bb .mo{color:var(--u-ink2,#3D362E);padding:0 10px;border:1.5px solid var(--u-hair2,rgba(31,27,22,.28));margin-left:auto}#ds-tr .bb .nx{padding:0 18px;background:var(--u-acc,#A8432F);color:var(--u-on,#fff)}' +
      '#ds-tr .bb button:focus-visible{outline:2px solid var(--u-acc,#A8432F);outline-offset:2px}#ds-tr .bb .pv{padding:0 10px;color:var(--u-mid,#6B6359)}' +
      '@media (prefers-reduced-motion:reduce){#ds-tr .rg{animation:none;transition:none}}';
    document.head.appendChild(s);
  }
  function tourEnd() { if (!TR) return; document.documentElement.removeAttribute('data-ds-tour'); setTimeout(function () { try { if (window.DS_ONE && DS_ONE.sync) DS_ONE.sync(); } catch (eO) {} }, 0); try { if (window.DS_TABTILES) DS_TABTILES.all(false); } catch (eT) {} clearInterval(TR.iv); document.removeEventListener('click', TR.onClk, true); document.removeEventListener('keydown', TR.onKey, true); window.removeEventListener('resize', TR.draw); window.removeEventListener('scroll', TR.draw, true); var w = $('#ds-tr'); if (w) w.remove(); TR = null; }
  function tour(id) {
    try { if (window.DS_TABTILES) DS_TABTILES.all(true); } catch (eT) {}   /* 통계 · 설정 위젯 칸은 안내 동안 모두 펼침 */
    tcss(); tourEnd();
    var fid = full(id), n = node(fid); if (!n) return;
    var H = (n.how || []).filter(Boolean); if (!H.length) return open(id);
    var m0 = needMsg(n, split(fid)[0]);
    var w = document.createElement('div'); w.id = 'ds-tr'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-label', n.t + ' 안내');
    w.innerHTML = '<svg aria-hidden="true"><defs><mask id="ds-tr-m"><rect width="100%" height="100%" fill="#fff"/><circle cx="-99" cy="-99" r="0" fill="#000"/></mask></defs><rect class="dm" width="100%" height="100%" fill="rgba(20,16,12,.5)" mask="url(#ds-tr-m)"/></svg><div class="rg" hidden></div><div class="bb" aria-live="polite"></div>';
    document.documentElement.setAttribute('data-ds-tour', '1');   /* 안내 동안: 한 화면 대시보드 · 접어 둔 가족 칸을 예전 배치로(칸 · 단추를 바로 찾게) */
    document.body.appendChild(w);
    try { if (window.DS_ONE && DS_ONE.sync) DS_ONE.sync(); } catch (eO) {}   /* 한 화면 대시보드는 안내 동안 예전 배치로(칸 · 단추를 바로 찾게) */
    TR = { fid: fid, n: n, k: 0, el: null };
    function show() {
      if (!TR) return; var k = TR.k, N = H.length, last = k >= N - 1;
      TR.el = m0 && k === 0 ? null : stepTarget(n, k);
      if (TR.el) try { var r0 = TR.el.getBoundingClientRect(); if (r0.top < 70 || r0.bottom > innerHeight - 200) TR.el.scrollIntoView({ block: 'center' }); } catch (e) {}
      var msg = (n.tour && n.tour[k] && n.tour[k].m) || H[k];
      $('.bb', w).innerHTML = '<small>' + esc(n.t) + ' · ' + (k + 1) + ' / ' + N + '</small><b>' + esc(m0 && k === 0 ? m0 : msg) + '</b><div class="r"><button type="button" class="st" data-tq="1">그만 보기</button>' + (k ? '<button type="button" class="pv" data-tp="1">이전</button>' : '') + '<button type="button" class="mo" data-tm="1">자세히</button><button type="button" class="nx" data-tn="1">' + (last ? '마치기' : '다음') + '</button></div>';
      setTimeout(draw, TR.el ? 260 : 0);
    }
    function draw() {
      if (!TR) return; var bb = $('.bb', w), rg = $('.rg', w), c = $('circle', w), el = TR.el;
      if (el && !document.body.contains(el)) { el = TR.el = stepTarget(n, TR.k); }
      var dm = $('.dm', w); if (dm) dm.setAttribute('fill', el && seen(el) ? 'rgba(20,16,12,.5)' : 'rgba(20,16,12,.18)');   /* 짚을 자리가 없을 때(말풍선만)는 화면을 거의 가리지 않음(2026-11-25) */
      if (!el || !seen(el)) { rg.hidden = true; c.setAttribute('r', 0); bb.style.top = ''; bb.style.bottom = 'calc(24px + env(safe-area-inset-bottom,0px))'; return; }
      var r = el.getBoundingClientRect(), small = r.width < 160 && r.height < 90;
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = small ? Math.max(28, Math.max(r.width, r.height) / 2 + 12) : Math.max(28, r.height / 2 + 12);
      if (!small && /INPUT|TEXTAREA|SELECT/.test(el.tagName)) cx = r.left + Math.min(r.width / 2, 70);
      rg.hidden = false;
      if (small) { rg.style.cssText = 'left:' + (cx - R) + 'px;top:' + (cy - R) + 'px;width:' + (2 * R) + 'px;height:' + (2 * R) + 'px;border-radius:50%'; c.setAttribute('cx', cx); c.setAttribute('cy', cy); c.setAttribute('r', R + 4); }
      else { var pad = 8; rg.style.cssText = 'left:' + (r.left - pad) + 'px;top:' + (r.top - pad) + 'px;width:' + (r.width + 2 * pad) + 'px;height:' + (r.height + 2 * pad) + 'px;border-radius:18px'; c.setAttribute('cx', -99); c.setAttribute('r', 0); }
      var below = cy < innerHeight * 0.55;
      if (below) { bb.style.bottom = ''; bb.style.top = Math.min(innerHeight - 190, (small ? cy + R : r.bottom) + 20) + 'px'; } else { bb.style.top = ''; bb.style.bottom = Math.min(innerHeight - 190, innerHeight - (small ? cy - R : r.top) + 20) + 'px'; }
    }
    TR.draw = draw; TR.iv = setInterval(function () { if (!TR) return; if (!TR.el || !document.body.contains(TR.el) || !seen(TR.el)) { var e2 = stepTarget(n, TR.k); if (e2 !== TR.el) { TR.el = e2; draw(); } } else draw(); }, 300);
    /* 「다음」: 짚은 곳이 화면을 여는 단추면 대신 눌러 다음 화면으로 갑니다. 저장 · 지우기 · 기록처럼 기록이 바뀌는 단추와 입력 칸은 누르지 않습니다 */
    var KEEP = /^(기록|기록하기|기록 저장|저장|저장하기|넣기|만들기|추가|확인|완료|등록|보내기|이대로 저장|수정 저장|마치기)$/, HARM = /삭제|지우|탈퇴|로그아웃|내려받|초기화|끊기|나가기/;
    function nextTap() {
      /* 마지막 단계 · 누르면 기록이 바뀌는 자리(nt)는 대신 누르지 않습니다 */
      if (TR.k >= H.length - 1 || ((n.tour || [])[TR.k] || {}).nt || /바로 저장|저장됩니다|시작/.test(H[TR.k] || '')) return go(1);
      var el = TR.el, tx = el ? (el.innerText || el.getAttribute('aria-label') || '').trim() : '';
      if (el && seen(el) && !/INPUT|TEXTAREA|SELECT/.test(el.tagName) && (!KEEP.test(tx) || el.matches('[role=tab],[data-t],[data-tab],[data-chip]')) && !HARM.test(tx) && !el.closest('#sheet .btn:last-child')) { var k0 = TR.k; try { el.click(); } catch (e) {} setTimeout(function () { stay(k0, el); }, 650); return; }
      go(1);
    }
    /* 누른 뒤에도 같은 단계의 다음 자리(예: 「기록 › 산책·활동」의 산책·활동)가 새로 보이면 그 자리를 짚고, 아니면 다음 단계로 */
    function stay(k0, was) { if (!TR || TR.k !== k0) return; var e3 = stepTarget(n, k0); if (e3 && e3 !== was && seen(e3) && (TR.hop = (TR.hop || 0) + 1) < 4) { TR.el = e3; draw(); } else { TR.hop = 0; go(1); } }
    function go(d) { var k = TR.k + d; if (k >= H.length) return tourEnd(); if (k < 0) k = 0; TR.k = k; show(); }
    TR.onClk = function (e) {
      if (!TR) return; var t = e.target;
      if (t.closest('#ds-tr .bb')) { e.preventDefault(); e.stopPropagation();
        if (t.closest('[data-tq]')) return tourEnd(); if (t.closest('[data-tn]')) return nextTap(); if (t.closest('[data-tp]')) return go(-1);
        if (t.closest('[data-tm]')) { var f = TR.fid; tourEnd(); return open(f); } return; }
      if (TR.el && (TR.el === t || TR.el.contains(t)) && !/INPUT|TEXTAREA|SELECT/.test(TR.el.tagName)) { var k0 = TR.k, was = TR.el; setTimeout(function () { stay(k0, was); }, 650); }
    };
    TR.onKey = function (e) { if (e.key === 'Escape') tourEnd(); };
    document.addEventListener('click', TR.onClk, true); document.addEventListener('keydown', TR.onKey, true);
    window.addEventListener('resize', draw); window.addEventListener('scroll', draw, true);
    /* 첫 단계의 자리가 지금 화면에 없으면, 그 기능이 있는 화면으로 먼저 옮긴 뒤 짚습니다(바로가기와 같은 길 — 저장 · 삭제는 하지 않음) */
    if (!m0 && n.go && split(fid)[0] === SVC && !stepTarget(n, 0, true)) {
      $('.bb', w).innerHTML = '<small>' + esc(n.t) + '</small><b>그 기능이 있는 화면으로 옮기는 중입니다</b>';
      TR.moving = true;
      untilReady(6000).then(function () { return steps(n.go.filter(function (x) { return !x.f; })); }).then(function () { if (!TR) return; TR.moving = false;
        /* 옮기면서 첫 단계를 이미 마쳤으면(그 자리가 이제 없고 다음 자리가 보이면) 다음 단계부터 짚습니다 */
        if (H.length > 1 && !stepTarget(n, 0, true) && !((n.tour || [])[1] || {}).none && stepTarget(n, 1, true)) TR.k = 1; show(); });
    } else show();
  }
  function tourPlan(id) { var n = node(full(id)); return n ? (n.how || []).filter(Boolean).length : 0; }

  /* ---------- 바로가기 실행 ---------- */
  function toast(msg) {
    var t = document.createElement('div'); t.setAttribute('role', 'status');
    t.style.cssText = 'position:fixed;left:50%;bottom:calc(90px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:2147483400;max-width:calc(100vw - 32px);padding:12px 16px;border-radius:14px;background:var(--u-ink,#1F1B16);color:var(--u-surf,#FBF8F2);font-size:14px;line-height:1.5;box-shadow:0 8px 24px rgba(0,0,0,.2);word-break:keep-all';
    t.textContent = msg; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3600);
  }
  function appReady() { var f = DATA[SVC] && DATA[SVC].ready; try { return f ? !!f() : true; } catch (e) { return false; } }
  function untilReady(ms) { var t0 = Date.now(); return new Promise(function (ok) { (function tick() { if (appReady()) return ok(true); if (Date.now() - t0 > ms) return ok(false); setTimeout(tick, 200); })(); }); }
  function findEl(sel, ms, tx) { var t0 = Date.now(); return new Promise(function (ok) { (function tick() { var e = $$(sel).filter(function (x) { return seen(x) && (!tx || (x.textContent || '').indexOf(tx) >= 0); })[0]; if (e) return ok(e); if (Date.now() - t0 > ms) return ok(null); setTimeout(tick, 150); })(); }); }
  /* 그림 녹화 때만(window.__HELP_REC): 누를 단추를 화면 가운데로 옮기고 손가락 표시를 보여 준 뒤 누름 — 보통 때는 바로 넘어감 */
  function tapShow(attrs) {
    if (!window.__HELP_REC) return Promise.resolve();
    var sel = Object.keys(attrs).map(function (k) { return '[' + k + '="' + String(attrs[k]).replace(/"/g, '\\"') + '"]'; }).join('');
    var el = null; try { el = $$(sel).filter(function (x) { return x.offsetParent !== null; })[0]; } catch (e) {}
    if (!el) return wait(500);
    try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
    return wait(450).then(function () {
      var r = el.getBoundingClientRect(), d = document.createElement('div');
      d.style.cssText = 'position:fixed;z-index:2147483646;left:' + (r.left + r.width / 2 - 22) + 'px;top:' + (r.top + r.height / 2 - 22) + 'px;width:44px;height:44px;border-radius:50%;background:rgba(170,60,40,.28);border:3px solid rgba(170,60,40,.85);pointer-events:none;transition:transform .45s,opacity .45s';
      document.body.appendChild(d); requestAnimationFrame(function () { d.style.transform = 'scale(1.5)'; d.style.opacity = '0'; });
      return wait(650).then(function () { d.remove(); });
    });
  }
  function fake(attrs) { var b = document.createElement('button'); b.type = 'button'; b.hidden = true; Object.keys(attrs).forEach(function (k) { b.setAttribute(k, attrs[k]); }); document.body.appendChild(b); try { b.click(); } finally { b.remove(); } }
  function lit(el) { if (!el) return; try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { el.scrollIntoView(); } el.classList.add('ds-hlit'); setTimeout(function () { el.classList.remove('ds-hlit'); }, 2600); }
  function steps(list) {
    var p = Promise.resolve(true);
    (list || []).forEach(function (s) {
      p = p.then(function (ok) {
        if (!ok) return false;
        if (s.b) { return tapShow(s.b).then(function () { fake(s.b); return wait(Math.max(s.w || 350, window.__HELP_REC ? 1100 : 0)).then(function () { return true; }); }); }
        if (s.c) return findEl(s.c, s.t || 2500, s.txt).then(function (e) { if (!e) { if (s.opt) return true; toast('화면에서 그 단추를 찾지 못했습니다. 기록이 아직 없으면 보이지 않을 수 있습니다'); return false; } e.click(); return wait(s.w || 400).then(function () { return true; }); });
        if (s.f) return findEl(s.f, s.t || 2500, s.txt).then(function (e) { if (e) lit(e); else if (!s.opt) toast('화면에서 그 자리를 찾지 못했습니다. 기록이 아직 없으면 보이지 않을 수 있습니다'); return true; });
        if (s.w) return wait(s.w).then(function () { return true; });
        if (s.fn) { try { s.fn(); } catch (e) {} return wait(300).then(function () { return true; }); }
        return true;
      });
    });
    return p;
  }
  function run(fid, plain) {   /* plain: 「전체 기능 보기」 · 권함에서 바로 열 때 — 「가이드로」 돌아가기 단추를 남기지 않음 */
    var n = node(fid); if (!n || !n.go) return;
    var sv = split(fid)[0], m = needMsg(n, sv); if (m) { toast(m); return; }
    if (!plain) ss(RET, { stack: ST ? ST.stack.slice() : [fid], open: ST ? ST.open : {}, t: Date.now(), from: SVC });
    close();
    if (sv !== SVC || n.url) {   /* 다른 화면의 기능: 그 화면을 연 뒤 이어서 실행 */
      ss(PEND, { id: fid, t: Date.now() });
      location.href = n.url || PAGE[sv];
      return;
    }
    if (!plain) retChip();
    untilReady(8000).then(function (ok) { if (!ok) { toast('화면을 불러오는 중입니다. 잠시 뒤 다시 눌러 주시길 바랍니다'); return; } return steps(n.go); });
  }

  /* ---------- 가이드로 돌아가기 ---------- */
  function retChip() {
    var r = ss(RET); var old = $('#ds-hret'); if (old) old.remove();
    if (!r || !r.stack || !r.stack.length || Date.now() - r.t > 30 * 60 * 1000) { ss(RET, null); return; }
    var top = r.stack[r.stack.length - 1];
    loadSvc(split(top)[0]).then(function () {
      var n = node(top); if (!n) return;
      css(); var c = document.createElement('div'); c.id = 'ds-hret'; c.setAttribute('role', 'region'); c.setAttribute('aria-label', '보던 가이드');
      c.innerHTML = '<button type="button" class="bk2"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>가이드로 · ' + esc(n.t) + '</button><button type="button" class="x" aria-label="돌아가기 단추 닫기"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>';
      c.querySelector('.bk2').addEventListener('click', function () { var rr = ss(RET); c.remove(); ss(RET, null); if (!rr) return; css(); ST = { stack: rr.stack, open: rr.open || {} }; Promise.all(['ledger', 'pet', 'baby'].map(loadSvc)).then(function () { ST.stack = ST.stack.filter(node); if (ST.stack.length) render(); }); });
      c.querySelector('.x').addEventListener('click', function () { c.remove(); ss(RET, null); });
      document.body.appendChild(c);
      /* 기록 창 · 다른 창이 열려 있으면 그 창의 단추를 가리지 않게 잠시 숨깁니다 */
      var iv = setInterval(function () { if (!document.body.contains(c)) return clearInterval(iv); c.hidden = !!(document.getElementById('ds-hp') || $$(OVER).some(seen)); }, 400);
    });
  }
  var OVER = '#sheetWrap:not([hidden]), .sheet-wrap.on, .modal.on, .sheet.on, #modal.on, #bookWrap, #ds-chat.on, #ds-cs, #ds-gd, #ds-gdm, #ds-acsh';

  /* ---------- 처음 온 분께 ⓘ 안내(튜토리얼 대신, 2026-11-20 대표 지시) ----------
     이 기기에서 한 번만. 화면에 ⓘ 가 보이고 다른 창이 없을 때 아래쪽에 작은 카드 하나 + ⓘ 가 잠깐 깜박입니다. 서버로 보내지 않습니다. */
  var IKEY = 'ds.help.intro';
  function introSeen() { try { return localStorage.getItem(IKEY) === '1'; } catch (e) { return true; } }
  function intro() {
    if (introSeen() || document.getElementById('ds-hi')) return;
    var tries = 0;
    (function tick() {
      if (introSeen()) return;
      var icons = $$('.ds-chi').filter(function (e) { if (!seen(e)) return false; var r = e.getBoundingClientRect(); return r.top > 60 && r.bottom < innerHeight - 160; });
      var busy = document.getElementById('ds-hp') || document.getElementById('ds-hret') || $$(OVER + ', #onb.on, .ds-tour, #ds-onb').some(seen) || window.__dsOnb === 'shown';
      if (!icons.length || busy) { if (++tries < 90) setTimeout(tick, 1000); return; }
      if (window.DS_NUDGE && !window.DS_NUDGE.take('help-intro')) return;   /* 한 번 들어올 때 안내는 하나 — 다음 접속에 */
      show(icons);
    })();
    function show(icons) {
      var c = document.createElement('div'); c.id = 'ds-hi'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', '? 도움말 안내');
      c.innerHTML = '<span class="ic" aria-hidden="true">?</span><div class="tx"><b>궁금한 기능은 ?를 눌러 보시길 바랍니다</b><p>실제 화면에서 어디에 입력하고 무엇을 누르는지 차례로 짚어 드립니다.</p></div><button type="button" class="ok">알겠습니다</button>';
      document.body.appendChild(c);
      icons.slice(0, 6).forEach(function (e) { e.classList.add('ds-chi-pulse'); });
      function done() { try { localStorage.setItem(IKEY, '1'); } catch (e) {} $$('.ds-chi-pulse').forEach(function (e) { e.classList.remove('ds-chi-pulse'); }); if (c.parentNode) c.parentNode.removeChild(c); }
      c.querySelector('.ok').addEventListener('click', done);
      window.addEventListener('click', function f(e) { if (e.target.closest && e.target.closest('.ds-chi')) { window.removeEventListener('click', f, true); done(); } }, true);
    }
  }

  /* ---------- 시작 ---------- */
  window.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.ds-chi'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    tour(b.getAttribute('data-chi'));
  }, true);
  window.addEventListener('keydown', function (e) { var b = e.target && e.target.closest && e.target.closest('span.ds-chi'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); tour(b.getAttribute('data-chi')); } }, true);
  function boot() {
    css();
    if (GUEST) { var r0 = ss(RET); if (r0 && r0.from) SVC = r0.from; else return; retChip(); return; }
    var mo = new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) { var t = ms[i].target; if (t && t.closest && t.closest('#ds-hp,#ds-hret')) continue; return schedule(); } });
    mo.observe(document.body, { childList: true, subtree: true });
    schedule();
    var pd = ss(PEND); ss(PEND, null);
    if (pd && Date.now() - pd.t < 2 * 60 * 1000 && split(pd.id)[0] === SVC) { untilReady(10000).then(function (ok) { var n = node(pd.id); if (!ok || !n) return; var m = needMsg(n, SVC); if (m) { toast(m); return; } return steps(n.go); }); }
    retChip();
    if (!ss(RET)) setTimeout(intro, 1500);
  }
  window.DS_HELP_CTX = { need: needMsg, open: open, tour: tour, tourEnd: tourEnd, stepTarget: stepTarget, tourState: function () { return TR ? { k: TR.k, moving: !!TR.moving } : null; }, run: run, svc: SVC, node: node, full: full, steps: steps };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
/* 긴 설명 ?(details.dsq — datasmith-fit.css): 바깥을 누르면 닫음(2026-11-23) */
document.addEventListener('click', function (e) { var t = e.target; [].forEach.call(document.querySelectorAll('details.dsq[open]'), function (d) { if (!d.contains(t)) d.open = false; }); }, true);
