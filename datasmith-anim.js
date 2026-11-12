/* DATASMITH — 움직이는 그림 모음 (v3.14.59)
   긴 글 대신 한눈에 알 수 있는 짧은 반복 그림입니다(대표 지시 2026-11-12: 이용자는 10대부터 60대까지).
   · 쓰는 법: DS_ANIM('form', '#8FBFE3') → 그림 HTML(글자 없음, 장식용이라 화면 낭독기는 건너뜁니다).
   · 종류: tabs(탭 둘러보기) · plus(＋ 눌러 기록) · form(칸 채우고 저장) · chart(막대 그래프) · donut(비중 그래프) · list(목록·한꺼번에)
           · share(함께 쓰기) · route(경로) · doc(문서 만들기) · pdf(파일로 저장) · lock(보기 코드) · bell(알림) · calendar(요일·일정)
   · 「움직임 줄이기」를 켠 기기에서는 멈춘 그림으로 보입니다. 외부 파일·이미지를 쓰지 않습니다(직접 그린 도형). */
(function () {
  'use strict';
  if (window.DS_ANIM) return;
  var CSS = [
    '.dsan{display:block;width:100%;max-width:220px;height:auto;margin:0 auto;border-radius:16px;background:rgba(127,127,127,.12)}',
    '.dsan .s{fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;opacity:.55}',
    '.dsan .f{fill:currentColor;opacity:.3}.dsan .a{fill:var(--ac)}.dsan .as{fill:none;stroke:var(--ac);stroke-width:4;stroke-linecap:round;stroke-linejoin:round}',
    '.dsan *{transform-box:fill-box;transform-origin:center}',
    '@keyframes dsan-pop{0%,12%{transform:scale(1)}20%{transform:scale(.86)}30%,100%{transform:scale(1)}}',
    '@keyframes dsan-ring{0%,15%{opacity:0;transform:scale(.6)}30%{opacity:.7}60%,100%{opacity:0;transform:scale(1.9)}}',
    '@keyframes dsan-in{0%,25%{opacity:0;transform:translateY(8px)}45%,90%{opacity:1;transform:none}100%{opacity:0}}',
    '@keyframes dsan-grow{0%,10%{transform:scaleY(.08)}55%,90%{transform:scaleY(1)}100%{transform:scaleY(.08)}}',
    '@keyframes dsan-type{0%,8%{transform:scaleX(0)}40%,92%{transform:scaleX(1)}100%{transform:scaleX(0)}}',
    '@keyframes dsan-draw{0%,8%{stroke-dashoffset:var(--len)}65%,92%{stroke-dashoffset:0}100%{stroke-dashoffset:var(--len)}}',
    '@keyframes dsan-tab{0%,20%{transform:translateX(0)}25%,45%{transform:translateX(34px)}50%,70%{transform:translateX(68px)}75%,95%{transform:translateX(102px)}100%{transform:translateX(0)}}',
    '@keyframes dsan-swing{0%,55%,100%{transform:rotate(0)}62%{transform:rotate(-14deg)}70%{transform:rotate(12deg)}78%{transform:rotate(-8deg)}86%{transform:rotate(5deg)}}',
    '@keyframes dsan-blink{0%,50%{opacity:0}60%,90%{opacity:1}100%{opacity:0}}',
    '@keyframes dsan-down{0%,15%{transform:translateY(-12px);opacity:0}45%{opacity:1}65%,90%{transform:none;opacity:1}100%{opacity:0}}',
    '@keyframes dsan-link{0%,20%{transform:scaleX(0)}55%,90%{transform:scaleX(1)}100%{transform:scaleX(0)}}',
    '@keyframes dsan-day{0%,18%{transform:translate(0,0)}25%,43%{transform:translate(40px,0)}50%,68%{transform:translate(80px,0)}75%,93%{transform:translate(20px,22px)}100%{transform:translate(0,0)}}',
    '@keyframes dsan-dot{0%,8%{offset-distance:0%}65%,92%{offset-distance:100%}100%{offset-distance:0%}}',
    '.dsan .pop{animation:dsan-pop 2.6s ease-in-out infinite}.dsan .ring{animation:dsan-ring 2.6s ease-out infinite}',
    '.dsan .in1{animation:dsan-in 2.6s ease infinite}.dsan .in2{animation:dsan-in 2.6s ease .25s infinite}.dsan .in3{animation:dsan-in 2.6s ease .5s infinite}',
    '.dsan .g1,.dsan .g2,.dsan .g3,.dsan .g4{transform-origin:center bottom;animation:dsan-grow 3s cubic-bezier(.2,.8,.2,1) infinite}.dsan .g2{animation-delay:.15s}.dsan .g3{animation-delay:.3s}.dsan .g4{animation-delay:.45s}',
    '.dsan .t1,.dsan .t2,.dsan .t3{transform-origin:left center;animation:dsan-type 3.2s ease infinite}.dsan .t2{animation-delay:.5s}.dsan .t3{animation-delay:1s}',
    '.dsan .dr{stroke-dasharray:var(--len);animation:dsan-draw 3.2s ease-in-out infinite}',
    '.dsan .tab{animation:dsan-tab 4.4s cubic-bezier(.5,0,.2,1) infinite}.dsan .sw{transform-origin:center top;animation:dsan-swing 2.8s ease-in-out infinite}',
    '.dsan .bl{animation:dsan-blink 2.8s ease infinite}.dsan .dn{animation:dsan-down 2.8s ease infinite}',
    '.dsan .lk{transform-origin:left center;animation:dsan-link 3s ease-in-out infinite}.dsan .day{animation:dsan-day 4.8s cubic-bezier(.5,0,.2,1) infinite}',
    '.dsan .ok{animation:dsan-blink 3.2s ease 1.2s infinite}',
    '@media (prefers-reduced-motion:reduce){.dsan *{animation:none!important}.dsan .ring{opacity:0}.dsan .dr{stroke-dashoffset:0}}'
  ].join('');
  var css = false;
  function put() { if (css) return; css = true; try { var s = document.createElement('style'); s.id = 'dsan-css'; s.textContent = CSS; document.head.appendChild(s); } catch (e) {} }
  var rows = function (cls) { return '<rect class="f" x="30" y="22" width="100" height="12" rx="6"/><rect class="f" x="30" y="42" width="100" height="12" rx="6"/><rect class="f" x="30" y="62" width="100" height="12" rx="6"/>' + (cls || ''); };
  var A = {
    /* 탭 네 개를 차례로 짚어 줍니다 */
    tabs: '<rect class="s" x="12" y="14" width="136" height="26" rx="13"/><rect class="a tab" x="16" y="18" width="30" height="18" rx="9"/><rect class="f" x="24" y="52" width="112" height="10" rx="5"/><rect class="f in1" x="24" y="68" width="76" height="10" rx="5"/>',
    /* 떠 있는 ＋ 를 누르면 입력 카드가 올라옵니다 */
    plus: '<rect class="f in1" x="18" y="16" width="86" height="14" rx="7"/><rect class="f in2" x="18" y="38" width="62" height="14" rx="7"/><circle class="as ring" cx="126" cy="64" r="15"/><g class="pop"><circle class="a" cx="126" cy="64" r="17"/><path d="M126 55v18M117 64h18" stroke="#111" stroke-width="4" stroke-linecap="round"/></g>',
    /* 칸이 하나씩 채워지고 저장됩니다 */
    form: '<rect class="s" x="24" y="14" width="112" height="14" rx="7"/><rect class="s" x="24" y="36" width="112" height="14" rx="7"/><rect class="a t1" x="29" y="18" width="70" height="6" rx="3"/><rect class="a t2" x="29" y="40" width="92" height="6" rx="3"/><rect class="f" x="24" y="60" width="112" height="22" rx="11"/><path class="as ok" d="M70 71l7 7 14-14"/>',
    /* 막대가 자랍니다 */
    chart: '<path class="s" d="M22 80h116"/><rect class="f g1" x="34" y="50" width="16" height="28" rx="4"/><rect class="f g2" x="60" y="38" width="16" height="40" rx="4"/><rect class="f g3" x="86" y="46" width="16" height="32" rx="4"/><rect class="a g4" x="112" y="20" width="16" height="58" rx="4"/>',
    /* 비중 고리가 그려집니다 */
    donut: '<circle class="s" cx="56" cy="48" r="26" style="stroke-width:12;opacity:.25"/><circle class="as dr" cx="56" cy="48" r="26" style="stroke-width:12;--len:164;stroke-dasharray:104 164" transform="rotate(-90 56 48)"/><rect class="a in1" x="100" y="30" width="10" height="10" rx="3"/><rect class="f in1" x="116" y="31" width="28" height="8" rx="4"/><rect class="f in2" x="100" y="50" width="10" height="10" rx="3"/><rect class="f in2" x="116" y="51" width="22" height="8" rx="4"/>',
    /* 줄이 차례로 들어오고 체크됩니다 */
    list: '<rect class="f in1" x="30" y="20" width="100" height="14" rx="7"/><rect class="f in2" x="30" y="42" width="100" height="14" rx="7"/><rect class="f in3" x="30" y="64" width="100" height="14" rx="7"/><circle class="a in1" cx="40" cy="27" r="4"/><circle class="a in2" cx="40" cy="49" r="4"/><circle class="a in3" cx="40" cy="71" r="4"/>',
    /* 두 사람이 이어집니다 */
    share: '<circle class="f" cx="38" cy="36" r="11"/><path class="f" d="M18 70c0-13 40-13 40 0v6H18z"/><circle class="f" cx="122" cy="36" r="11"/><path class="f" d="M102 70c0-13 40-13 40 0v6h-40z"/><rect class="a lk" x="56" y="44" width="48" height="5" rx="2.5"/><circle class="a bl" cx="80" cy="46" r="7"/>',
    /* 길이 그려지고 점이 따라갑니다 */
    route: '<path class="s" style="opacity:.2;stroke-width:5" d="M22 74C40 40 58 80 78 50S118 18 140 26"/><path class="as dr" style="--len:170" d="M22 74C40 40 58 80 78 50S118 18 140 26"/><circle class="a" r="6" style="offset-path:path(\'M22 74C40 40 58 80 78 50S118 18 140 26\');animation:dsan-dot 3.2s ease-in-out infinite"/>',
    /* 문서에 줄이 채워집니다 */
    doc: '<path class="s" d="M48 10h46l20 20v56H48z"/><path class="s" d="M94 10v20h20"/><rect class="a t1" x="58" y="40" width="44" height="6" rx="3"/><rect class="f t2" x="58" y="54" width="36" height="6" rx="3"/><rect class="f t3" x="58" y="68" width="42" height="6" rx="3"/>',
    /* 문서가 파일로 내려옵니다 */
    pdf: '<path class="s" d="M52 8h40l18 18v38H52z"/><rect class="f" x="62" y="34" width="36" height="6" rx="3"/><rect class="f" x="62" y="46" width="28" height="6" rx="3"/><g class="dn"><path class="as" d="M80 58v22M70 71l10 10 10-10"/></g><path class="s" d="M44 88h72"/>',
    /* 코드 네 자리가 찍히고 자물쇠가 열립니다 */
    lock: '<rect class="s" x="20" y="34" width="24" height="30" rx="7"/><rect class="s" x="50" y="34" width="24" height="30" rx="7"/><rect class="s" x="80" y="34" width="24" height="30" rx="7"/><circle class="a in1" cx="32" cy="49" r="5"/><circle class="a in2" cx="62" cy="49" r="5"/><circle class="a in3" cx="92" cy="49" r="5"/><g class="ok"><rect class="a" x="116" y="42" width="26" height="22" rx="6"/><path class="as" d="M122 42v-6a7 7 0 0 1 14 0"/></g>',
    /* 종이 울리고 새 알림 점이 켜집니다 */
    bell: '<g class="sw"><path class="s" style="fill:currentColor;fill-opacity:.2" d="M80 16c-14 0-22 10-22 24v14l-8 12h60l-8-12V40c0-14-8-24-22-24z"/><path class="s" d="M72 74a8 8 0 0 0 16 0"/></g><circle class="a bl" cx="104" cy="24" r="9"/>',
    /* 요일 칸을 옮겨 다니며 고릅니다 */
    calendar: '<rect class="s" x="18" y="12" width="124" height="72" rx="12"/><path class="s" d="M18 32h124"/><g class="f"><rect x="30" y="42" width="16" height="12" rx="4"/><rect x="50" y="42" width="16" height="12" rx="4"/><rect x="70" y="42" width="16" height="12" rx="4"/><rect x="90" y="42" width="16" height="12" rx="4"/><rect x="110" y="42" width="16" height="12" rx="4"/><rect x="30" y="64" width="16" height="12" rx="4"/><rect x="50" y="64" width="16" height="12" rx="4"/><rect x="70" y="64" width="16" height="12" rx="4"/></g><rect class="a day" x="30" y="42" width="16" height="12" rx="4"/>'
  };
  window.DS_ANIM = function (name, color) {
    var b = A[name]; if (!b) return '';
    put();
    return '<svg class="dsan" viewBox="0 0 160 96" aria-hidden="true" focusable="false" style="--ac:' + String(color || '#C3B4F2').replace(/[^#0-9A-Za-z(),. %]/g, '') + '">' + b + '</svg>';
  };
  window.DS_ANIM.names = Object.keys(A);
})();
