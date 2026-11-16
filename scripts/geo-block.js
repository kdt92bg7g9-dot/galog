#!/usr/bin/env node
/* 제재 대상 나라·지역 접속 막기 — Cloudflare 규칙 맞추기 (2026-11-16, docs/GEO-BLOCK.md)
 *
 *   node scripts/geo-block.js expr     규칙 식만 보여 줌(아무것도 바꾸지 않음)
 *   node scripts/geo-block.js status   지금 Cloudflare 에 걸린 규칙을 보여 줌
 *   node scripts/geo-block.js apply    config/geo-block.json 대로 규칙을 만들거나 고침
 *
 * 필요한 값(GitHub 비밀값): CLOUDFLARE_API_TOKEN, CLOUDFLARE_ZONE_ID
 * 값이 없으면(아직 Cloudflare 연결 전) 아무것도 하지 않고 안내만 하고 정상 종료합니다.
 * 규칙 하나(ref: ds-geo-block)만 다루고, Cloudflare 에 있는 다른 규칙은 건드리지 않습니다.
 * 무료 플랜에서 지역(크림 등) 칸이나 맞춤 차단 화면이 거절되면, 나라만 막는 규칙 / 기본 차단 화면으로 다시 시도합니다.
 * 이용자 데이터·서버(Supabase)와는 무관합니다.
 */
'use strict';
const fs = require('fs'), path = require('path');

const CFG = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'config', 'geo-block.json'), 'utf8'));
const REF = 'ds-geo-block';
const PHASE = 'http_request_firewall_custom';
const API = process.env.CF_API_BASE || 'https://api.cloudflare.com/client/v4'; // CF_API_BASE: 시험용

function q(s) { return '"' + String(s).replace(/[^A-Za-z0-9-]/g, '') + '"'; }
function expression(withRegions) {
  const c = CFG.countries.map(x => q(x.code)).join(' ');
  let e = '(ip.src.country in {' + c + '})';
  if (withRegions && CFG.regions && CFG.regions.length) {
    const by = {};
    CFG.regions.forEach(r => { (by[r.country] = by[r.country] || []).push(q(r.code)); });
    Object.keys(by).forEach(k => { e += ' or (ip.src.country eq ' + q(k) + ' and ip.src.region_code in {' + by[k].join(' ') + '})'; });
  }
  return e;
}
function rule(withRegions, withPage) {
  const r = {
    ref: REF,
    description: 'DATASMITH: 제재 대상 나라·지역 접속 막기 (config/geo-block.json, ' + CFG.updated + ')',
    expression: expression(withRegions),
    action: 'block',
    enabled: true
  };
  if (withPage) r.action_parameters = { response: { status_code: CFG.status_code || 403, content_type: 'text/html', content: CFG.block_page } };
  return r;
}

async function cf(method, url, body) {
  const res = await fetch(API + url, {
    method,
    headers: { Authorization: 'Bearer ' + process.env.CLOUDFLARE_API_TOKEN, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  const j = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok && j.success !== false, json: j, errors: (j.errors || []).map(e => e.message).join(' / ') };
}

async function entrypoint() {
  const zone = process.env.CLOUDFLARE_ZONE_ID;
  const r = await cf('GET', '/zones/' + zone + '/rulesets/phases/' + PHASE + '/entrypoint');
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('규칙 목록을 읽지 못했습니다: ' + r.errors);
  return r.json.result;
}

async function putRule(rs, body) {
  const zone = process.env.CLOUDFLARE_ZONE_ID;
  if (!rs) return cf('POST', '/zones/' + zone + '/rulesets', { name: 'default', kind: 'zone', phase: PHASE, rules: [body] });
  const old = (rs.rules || []).find(x => x.ref === REF);
  if (old) return cf('PATCH', '/zones/' + zone + '/rulesets/' + rs.id + '/rules/' + old.id, body);
  return cf('POST', '/zones/' + zone + '/rulesets/' + rs.id + '/rules', body);
}

async function apply() {
  const rs = await entrypoint();
  const tries = [[true, true], [false, true], [true, false], [false, false]];
  let last = '';
  for (const [reg, page] of tries) {
    const r = await putRule(rs, rule(reg, page));
    if (r.ok) {
      console.log('✓ Cloudflare 규칙 적용됨: ' + rule(reg, page).expression);
      if (!reg) console.log('::warning::지역(크림·도네츠크·루한스크) 막기는 지금 플랜에서 거절되어 나라만 막았습니다. 가입 화면·약관의 금지는 그대로입니다.');
      if (!page) console.log('::warning::맞춤 차단 화면이 거절되어 Cloudflare 기본 차단 화면을 씁니다.');
      return;
    }
    last = r.errors || ('HTTP ' + r.status);
    if (r.status === 401 || r.status === 403) break; // 권한 문제는 다시 해도 같음
  }
  throw new Error('규칙을 적용하지 못했습니다: ' + last + ' — API 토큰 권한(Zone WAF: Edit)과 Zone ID 를 확인하세요. docs/GEO-BLOCK.md');
}

async function status() {
  const rs = await entrypoint();
  const r = rs && (rs.rules || []).find(x => x.ref === REF);
  if (!r) { console.log('규칙 없음 — `apply` 를 실행하면 만듭니다.'); return; }
  console.log('규칙 있음 · ' + (r.enabled ? '켜짐' : '꺼짐') + ' · ' + r.expression);
  const want = [expression(true), expression(false)];
  console.log(want.indexOf(r.expression) >= 0 ? '✓ config/geo-block.json 과 같음' : '::warning::config/geo-block.json 과 다릅니다 — `apply` 로 맞추세요.');
}

(async () => {
  const cmd = process.argv[2] || 'expr';
  if (cmd === 'expr') { console.log(expression(true)); console.log('(지역 칸이 거절될 때) ' + expression(false)); return; }
  if (!process.env.CLOUDFLARE_API_TOKEN || !process.env.CLOUDFLARE_ZONE_ID) {
    console.log('아직 Cloudflare 연결 전입니다(CLOUDFLARE_API_TOKEN · CLOUDFLARE_ZONE_ID 없음). 할 일 없이 끝냅니다. 안내: docs/GEO-BLOCK.md');
    return;
  }
  if (cmd === 'apply') await apply();
  else if (cmd === 'status') await status();
  else { console.error('알 수 없는 명령: ' + cmd); process.exit(2); }
})().catch(e => { console.error('::error::' + e.message); process.exit(1); });
