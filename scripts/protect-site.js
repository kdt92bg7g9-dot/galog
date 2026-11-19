#!/usr/bin/env node
/* 사이트 지키기(2026-11-18 대표 지시: 「개발자 도구로 가져가려는 사람에 대비한 장치」) — 배포 직전, 올릴 폴더(_site)에만 적용합니다. 저장소의 원본은 바꾸지 않습니다.
   1) 주소 잠금: datasmith.co.kr 이 아닌 곳에 그대로 올리면 진짜 주소로 보냅니다. 우리 JS 파일마다, 화면(HTML)마다 한 줄씩 들어가 한 군데만 지워서는 풀리지 않습니다.
      (시험용 주소 .test · localhost 는 남에게 보일 수 없는 주소라 그대로 둡니다. 스테이징은 이 단계를 거치지 않습니다.)
   2) 작업 메모 지우기: 화면(HTML)에 남아 있던 주석과, 화면 안에 직접 적힌 스크립트 · 스타일의 주석을 빼고 코드를 줄입니다(.js · .css 파일은 앞 단계에서 이미 줄임).
   3) 저작권 표시: 파일 맨 위에 한 줄.
   막을 수 없는 것: 브라우저가 받아 간 파일을 보는 것 자체(모든 웹사이트가 그렇습니다). 이용자 기록은 서버에 있고 권한 규칙으로 지킵니다 — 이 장치와 별개입니다.
   한 파일이라도 처리에 실패하면 그 파일은 원본 그대로 둡니다(사이트가 깨지지 않게).
   사용: node scripts/protect-site.js <폴더> [진짜 주소=datasmith.co.kr] */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = process.argv[2], HOST = process.argv[3] || 'datasmith.co.kr';
if (!ROOT || !fs.existsSync(ROOT)) { console.error('사용법: node scripts/protect-site.js <폴더>'); process.exit(1); }
let esb = null;
for (const p of ['/tmp/minify/node_modules/esbuild', path.join(__dirname, 'node_modules', 'esbuild'), 'esbuild']) { try { esb = require(p); break; } catch (e) { } }
const NOTICE = '© 2026 가록 · ' + HOST + ' · All rights reserved. Unauthorized copying, redistribution or hosting of these files is prohibited.';
const codes = Array.from(HOST).map(c => c.charCodeAt(0)).join(',');
/* 함께 허용하는 주소(2026-11-19 galog.kr 로 옮기는 동안 두 주소 모두 열림) — 잠금이 보내는 곳은 HOST 하나 */
const ALSO = ['galog.kr', 'datasmith.co.kr'].filter(h => h !== HOST);
const also = ALSO.map(h => 't==="' + h + '"||t==="www.' + h + '"||').join('');
const LOCK = '!function(){try{var t=location.hostname,o=String.fromCharCode(' + codes + ');t===o||t==="www."+o||' + also + '/(\\.test|^localhost|^127\\.0\\.0\\.1)$/.test(t)||location.replace("https://"+o+location.pathname+location.search+location.hash)}catch(t){}}();';
const skipDir = rel => /(^|\/)(_next|vendor|tesseract|node_modules)(\/|$)/.test(rel);
const isAsset = rel => /(^|\/)asset\//.test(rel);
const stat = { js: 0, css: 0, html: 0, inline: 0, kept: 0 };
function minJs(code, module) {
  if (!esb) return null;
  try { return esb.transformSync(code, Object.assign({ minify: true, legalComments: 'none', loader: 'js' }, module ? { format: 'esm' } : {})).code.trim(); } catch (e) { return null; }
}
function doHtml(s) {
  /* 스크립트 · 스타일 · 글 그대로 보이는 칸은 떼어 두고, 그 밖의 주석만 지움 */
  const keep = []; const hold = x => { keep.push(x); return '\u0000' + (keep.length - 1) + '\u0000'; };
  s = s.replace(/<(script|style|textarea|pre)(\b[^>]*)>([\s\S]*?)<\/\1>/gi, (m, tag, attrs, body) => {
    const t = tag.toLowerCase();
    if (t === 'script') {
      const type = (/\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs) || [])[1] || '';
      if (/\bsrc\s*=/i.test(attrs) || !body.trim() || (type && !/^(module|text\/javascript|application\/javascript)$/i.test(type))) return hold(m);
      const out = minJs(body, /^module$/i.test(type)); if (out == null) { stat.kept++; return hold(m); }
      stat.inline++; return hold('<' + tag + attrs + '>' + out + '</' + tag + '>');
    }
    if (t === 'style') return hold('<' + tag + attrs + '>' + body.replace(/\/\*[\s\S]*?\*\//g, '') + '</' + tag + '>');
    return hold(m);
  });
  s = s.replace(/<!--(?!\[if|<!\[endif)[\s\S]*?-->/g, '');
  s = s.replace(/\u0000(\d+)\u0000/g, (m, i) => keep[+i]);
  return s;
}
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const f = path.join(dir, name), rel = path.relative(ROOT, f).split(path.sep).join('/'), st = fs.statSync(f);
    if (st.isDirectory()) { if (!skipDir(rel + '/')) walk(f); continue; }
    if (skipDir(rel) || /\.min\./.test(name)) continue;
    try {
      if (/\.js$/.test(name)) {
        if (isAsset(rel)) continue;
        const src = fs.readFileSync(f, 'utf8'), guard = /(^|[-._])sw\.js$|worker/i.test(name) ? '' : LOCK + '\n';   /* 서비스 워커 · 워커에는 넣지 않음(화면이 아님) */
        if (src.indexOf(NOTICE) >= 0) continue;
        fs.writeFileSync(f, '/*! ' + NOTICE + ' */\n' + guard + src); stat.js++;
      } else if (/\.css$/.test(name)) {
        if (isAsset(rel)) continue;
        const src = fs.readFileSync(f, 'utf8'); if (src.indexOf(NOTICE) >= 0) continue;
        const m = /^\s*@charset[^;]*;/i.exec(src);   /* @charset 은 맨 앞에 있어야 함 */
        fs.writeFileSync(f, m ? m[0] + '\n/*! ' + NOTICE + ' */' + src.slice(m[0].length) : '/*! ' + NOTICE + ' */\n' + src); stat.css++;
      } else if (/\.html$/.test(name)) {
        let s = fs.readFileSync(f, 'utf8'); if (s.indexOf(NOTICE) >= 0) continue;
        if (!isAsset(rel)) {   /* Asset(따로 빌드된 화면)은 안쪽을 건드리지 않음 — 함께 쓰는 우리 JS 파일의 잠금이 대신 지킴 */
          s = doHtml(s);
          s = s.replace(/<head(\b[^>]*)?>/i, m => m + '<script>' + LOCK + '</script>');
        }
        s = s.replace(/^(\s*<!doctype html[^>]*>)/i, (m, d) => d + '\n<!-- ' + NOTICE + ' -->');
        fs.writeFileSync(f, s); stat.html++;
      }
    } catch (e) { stat.kept++; console.log('::warning::지키기 건너뜀(원본 유지): ' + rel + ' — ' + String(e && e.message).slice(0, 120)); }
  }
})(ROOT);
console.log('[OK] 지키기: JS ' + stat.js + ' · CSS ' + stat.css + ' · 화면 ' + stat.html + '개 (화면 안 스크립트 ' + stat.inline + '개 줄임, 원본 유지 ' + stat.kept + '개)' + (esb ? '' : ' — esbuild 를 찾지 못해 화면 안 스크립트는 그대로 둠'));
