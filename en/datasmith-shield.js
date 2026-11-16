/**/
(function () {
  'use strict';
  if (window.__dsShield) return; window.__dsShield = 1;
  var H = location.hostname, OK = /^(?:www\.|staging\.)?datasmith\.co\.kr$|(?:^|\.)datasmith-staging\.pages\.dev$|\.github\.io$|^localhost$|^127\.0\.0\.1$|^\[::1\]$/;
  var official = location.protocol === 'file:' || OK.test(H);
  /**/
  try { if (window.top !== window.self) { var same = false; try { same = window.top.location.hostname === H; } catch (e) { same = false; } if (!same) { window.top.location = window.self.location.href; } } } catch (e) {}
  /**/
  if (!official) {
    var show = function () {
      document.documentElement.innerHTML = '<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DATASMITH 공식 사이트가 아닙니다</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0A0A0B;color:#F4F3EF;font:15px/1.7 system-ui,sans-serif;text-align:center;padding:24px"><div><b style="font-size:20px">이 주소는 DATASMITH 공식 사이트가 아닙니다</b><p style="opacity:.8">비밀번호나 개인정보를 입력하지 마시길 바랍니다. 공식 주소는 아래 하나뿐입니다.</p><p><a href="https://datasmith.co.kr" style="color:#E8B04B">https://datasmith.co.kr</a></p></div></body>';
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show); else show();
    window.stop && window.stop();
    return;
  }
  /**/
  try {
    console.log('%cDATASMITH', 'font:800 22px system-ui;color:#E8B04B');
    console.log('%c이 화면의 코드·디자인은 DATASMITH의 저작물입니다. 무단 복제·배포·재사용은 이용약관 제17조와 저작권법에 따라 금지됩니다.\n누군가 여기에 무언가를 붙여 넣으라고 했다면 계정을 빼앗으려는 시도일 수 있습니다. 붙여 넣지 마시길 바랍니다.', 'font:13px system-ui;color:#9A9994');
  } catch (e) {}
})();
