#!/usr/bin/env node
/* DATASMITH 자체 보안 점검 (정적 검사) — 기업 도입 심사·취약성 점검 전에 스스로 확인하는 용도입니다.
   네트워크·DB 에 접속하지 않고 저장소 파일만 읽습니다.
   실패(✗) = 바로 고쳐야 함 · 경고(!) = 알고 있어야 함 · 정보(i) = 참고
   종료 코드: 실패가 있으면 1 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['node_modules', '.git', 'datasmith-asset-src', 'netlify', '_site', 'livfolio-src', 'unified-github']);
const files = [];
(function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(p); } else files.push(p); } })(ROOT);
const rel = p => path.relative(ROOT, p);
const isPub = p => !/^(sql|scripts|docs)\//.test(rel(p)) && !/\.(md|txt)$/.test(p) && !/^(_headers|_redirects|netlify\.toml)$/.test(rel(p));
const text = p => { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return ''; } };
const fail = [], warn = [], info = [];

/* 1) 비밀 키 노출 */
const SECRET = [[/sb_secret_[A-Za-z0-9_\-]{10,}/, 'Supabase secret key'], [/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/, '개인 키'], [/AKIA[0-9A-Z]{16}/, 'AWS 키'], [/gh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub 토큰']];
for (const p of files) {
  if (!/\.(html|js|json|css|svg|webmanifest|txt|md)$/.test(p) || /datasmith-asset\/_next|tesseract|vendor|\.min\.|\.wasm/.test(p)) continue;
  const t = text(p);
  for (const [re, name] of SECRET) if (re.test(t)) fail.push(rel(p) + ' — ' + name + ' 가 들어 있습니다');
  for (const m of t.matchAll(/eyJ[A-Za-z0-9_\-]{10,}\.([A-Za-z0-9_\-]{10,})\.[A-Za-z0-9_\-]{10,}/g)) {
    try { const j = JSON.parse(Buffer.from(m[1], 'base64').toString()); if (j.role === 'service_role') fail.push(rel(p) + ' — service_role JWT 가 들어 있습니다'); } catch (e) {}
  }
}

/* 2) HTML: 새 창 링크의 rel, javascript: 주소 */
for (const p of files.filter(f => /\.html$/.test(f) && isPub(f) && !/datasmith-asset\//.test(f))) {
  const t = text(p);
  for (const m of t.matchAll(/<a\b[^>]*target=["']_blank["'][^>]*>/gi)) if (!/rel=["'][^"']*noopener/i.test(m[0])) warn.push(rel(p) + ' — target=_blank 링크에 rel="noopener" 없음: ' + m[0].slice(0, 70));
  if (/href=["']\s*javascript:/i.test(t)) fail.push(rel(p) + ' — javascript: 주소');
}

/* 3) 외부 스크립트 버전 고정·무결성 */
const cdn = {};
for (const p of files.filter(f => /\.html$/.test(f) && isPub(f) && !/datasmith-asset\//.test(f))) {
  for (const m of text(p).matchAll(/<script\b[^>]*src=["'](https:\/\/[^"']+)["'][^>]*>/gi)) {
    const u = m[1], sri = /integrity=/.test(m[0]); const k = u.replace(/\?.*$/, '');
    (cdn[k] = cdn[k] || { n: 0, sri, floating: /@(latest|\d+)(\/|$)/.test(u) && !/@\d+\.\d+/.test(u) }).n++;
  }
}
for (const [u, v] of Object.entries(cdn)) { if (v.floating) warn.push('외부 스크립트 버전 미고정(주 버전만 지정): ' + u + ' (' + v.n + '곳)'); if (!v.sri) info.push('무결성(SRI) 없음: ' + u); }

/* 4) SQL: RLS · SECURITY DEFINER search_path (1000번 이후 새 파일만 실패로 취급) */
for (const p of files.filter(f => /\/sql\/\d{3,4}-.*\.sql$/.test(f) && !/rollback/.test(f))) {
  const n = Number(path.basename(p).split('-')[0]); const t = text(p); const strict = n >= 1000;
  const bucket = strict ? fail : info;
  for (const m of t.matchAll(/create table(?: if not exists)?\s+((?:public|moapet|livfolio|resume_archive)\.[a-z_0-9]+)/gi))
    if (!new RegExp('alter table\\s+' + m[1].replace('.', '\\.') + '\\s+enable row level security', 'i').test(t)) bucket.push(rel(p) + ' — ' + m[1] + ' 에 RLS(행 단위 보안) 활성화가 없습니다');
  for (const m of t.matchAll(/create (?:or replace )?function[\s\S]*?security definer([\s\S]*?)(?:as\s*\$|\n\s*as\s)/gi))
    if (!/search_path/i.test(m[1]) && !/search_path/i.test(m[0])) bucket.push(rel(p) + ' — SECURITY DEFINER 함수에 search_path 고정 없음: ' + m[0].replace(/\s+/g, ' ').slice(0, 70));
}

/* 5) 위험 함수 사용(참고) */
let ev = 0; for (const p of files.filter(f => /\.js$/.test(f) && isPub(f) && !/vendor|\.min\.|tesseract|datasmith-asset\//.test(f))) if (/\beval\s*\(/.test(text(p))) ev++;
if (ev) warn.push('eval( 사용 파일 ' + ev + '개');

/* 6) 보안 헤더 파일·제보 창구 */
const hdr = text(path.join(ROOT, '_headers'));
const star = (hdr.match(/^\/\*\s*\n((?:[ \t]+.*\n?)*)/m) || [, ''])[1];
const miss = ['Content-Security-Policy', 'X-Frame-Options', 'Permissions-Policy'].filter(h => !new RegExp(h, 'i').test(star));
if (miss.length) warn.push('사이트 전체(/*) 보안 헤더에 ' + miss.join('·') + ' 없음 — 그리고 _headers 는 GitHub Pages 에서 적용되지 않습니다(docs/ENTERPRISE-SECURITY.md 참고)');
if (!fs.existsSync(path.join(ROOT, '.well-known/security.txt'))) warn.push('.well-known/security.txt 없음'); else info.push('보안 제보 창구(security.txt) 있음');

fail.forEach(x => console.error('✗ ' + x)); warn.forEach(x => console.log('! ' + x)); info.slice(0, 12).forEach(x => console.log('i ' + x));
if (info.length > 12) console.log('i … 외 ' + (info.length - 12) + '건');
console.log('\n실패 ' + fail.length + ' · 경고 ' + warn.length + ' · 정보 ' + info.length);
process.exit(fail.length ? 1 : 0);
