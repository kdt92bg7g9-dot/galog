#!/usr/bin/env node
/* 제재 대상 접속 막기 — 목록이 한 곳에서 같게 유지되는지 점검 (2026-11-16, docs/GEO-BLOCK.md)
 * config/geo-block.json 의 나라·지역이
 *   ① 가입 화면(datasmith-lang.js SANCTION, 국가 목록 CODES)
 *   ② 한국어 이용약관 제22조의2 · 영어 약관 2
 * 와 같은지, Cloudflare 차단 화면이 2KB 안인지 확인합니다.
 */
'use strict';
const fs = require('fs'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const cfg = JSON.parse(R('config/geo-block.json'));
const errs = [];

const codes = cfg.countries.map(c => c.code);
codes.forEach(c => { if (!/^[A-Z]{2}$/.test(c)) errs.push('나라 코드가 두 글자 대문자가 아님: ' + c); });
(cfg.regions || []).forEach(r => { if (!/^[A-Z]{2}$/.test(r.country) || !/^[0-9A-Z]{1,3}$/.test(r.code)) errs.push('지역 코드 모양이 이상함: ' + JSON.stringify(r)); });
const page = Buffer.byteLength(cfg.block_page || '', 'utf8');
if (page > 2048) errs.push('차단 화면이 ' + page + '바이트 — Cloudflare 한도 2KB(2048) 안으로 줄여야 함');
if (cfg.status_code && (cfg.status_code < 400 || cfg.status_code > 499)) errs.push('status_code 는 400~499 이어야 함');

const lang = R('datasmith-lang.js');
const m = lang.match(/var SANCTION = '([A-Z ]*)'\.split/), c2 = lang.match(/var CODES = '([A-Z ]*)'\.split/), b = lang.match(/var BLOCK = '([A-Z ]*)'\.split/);
if (!m) errs.push('datasmith-lang.js 에 SANCTION 목록이 없음');
else {
  const s = m[1].trim().split(/\s+/).sort().join(' ');
  if (s !== codes.slice().sort().join(' ')) errs.push('가입 화면 SANCTION(' + s + ')이 config 나라(' + codes.slice().sort().join(' ') + ')와 다름');
}
if (c2) codes.forEach(c => { if (c2[1].split(' ').indexOf(c) < 0) errs.push('가입 화면 국가 목록(CODES)에 ' + c + ' 가 없어 고를 수 없음 — 넣어야 정직하게 고른 사람을 막을 수 있음'); });
if (b) codes.forEach(c => { if (b[1].split(' ').indexOf(c) >= 0) errs.push(c + ' 가 BLOCK(유럽 보류)과 SANCTION 에 함께 있음'); });

const al = lang.match(/var ALLOW = '([A-Z ]*)'\.split/);
if (al) {
  const names = { AU: 'Australia', SG: 'Singapore', KR: 'South Korea', MY: 'Malaysia', CA: 'Canada', US: 'United States', NZ: 'New Zealand', PH: 'Philippines' };
  const enT = R('i18n/en/main/policies/terms.html');
  al[1].split(' ').forEach(cc => {
    if (codes.indexOf(cc) >= 0 || (b && b[1].split(' ').indexOf(cc) >= 0)) errs.push('가입 허용(ALLOW) ' + cc + ' 가 막는 목록에도 있음');
    if (!names[cc]) errs.push('ALLOW ' + cc + ' 의 영어 이름을 이 점검표(names)에 넣어야 함');
    else if (enT.indexOf(names[cc]) < 0) errs.push('영어 약관 2 에 가입 허용 나라 "' + names[cc] + '" 가 없음');
  });
  if (lang.indexOf(al[1].split(' ').map(cc => names[cc]).slice(0, -1).join(', ')) < 0) errs.push('가입 화면 안내 문구의 나라 이름이 ALLOW 와 다름');
}
const ko = R('policies/terms.html'), en = R('i18n/en/main/policies/terms.html');
const koSec = (ko.split('<span class="no">제22조의2</span>')[1] || '').split('<h2')[0];
if (!koSec) errs.push('한국어 이용약관에 제22조의2(이용할 수 없는 지역)가 없음');
cfg.countries.concat(cfg.regions || []).forEach(x => {
  const k = x.ko.replace(/\(.*\)/, '');
  if (koSec && koSec.indexOf(k) < 0 && !/세바스토폴/.test(x.ko)) errs.push('한국어 약관 제22조의2에 「' + k + '」가 없음');
  if (en.indexOf(x.name) < 0 && x.name !== 'Sevastopol') errs.push('영어 약관에 "' + x.name + '" 가 없음');
});

if (errs.length) { errs.forEach(e => console.error('✗ ' + e)); process.exit(1); }
console.log('✓ 접속 막기 목록 점검 통과 (나라 ' + codes.join('·') + ' · 지역 ' + (cfg.regions || []).length + '개 · 차단 화면 ' + page + '바이트)');
