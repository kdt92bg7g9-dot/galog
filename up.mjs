// media/<YYYY-MM-DD>/<파일> 을 ig-media 보관함 같은 자리에 올리고(있으면 덮어씀), 30일 지난 날짜 폴더는 보관함에서 지운다.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const U = process.env.SUPABASE_URL.replace(/\/$/, ''), K = process.env.SUPABASE_SERVICE_KEY, B = 'ig-media';
const H = { Authorization: 'Bearer ' + K, apikey: K };
const TYPE = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4' };
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const cut = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
let bad = 0;
const have = new Set();
async function list(prefix) {
  const r = await fetch(`${U}/storage/v1/object/list/${B}`, { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefix, limit: 1000 }) });
  return r.ok ? r.json() : [];
}
import { existsSync } from 'node:fs';
for (const d of (existsSync('media') ? readdirSync('media') : []).filter(n => DAY.test(n)).sort()) {
  if (d < cut) continue;
  const done = new Map((await list(d + '/')).map(o => [o.name, o.metadata && o.metadata.size]));
  for (const f of readdirSync(join('media', d))) {
    const ext = f.split('.').pop().toLowerCase(), p = join('media', d, f);
    if (!TYPE[ext]) continue;
    const body = readFileSync(p);
    if (done.get(f) === body.length) { have.add(d + '/' + f); continue; }
    const r = await fetch(`${U}/storage/v1/object/${B}/${d}/${encodeURIComponent(f)}`, { method: 'POST', headers: { ...H, 'Content-Type': TYPE[ext], 'x-upsert': 'true', 'cache-control': 'max-age=3600' }, body });
    if (!r.ok) { bad++; console.log('실패', d + '/' + f, r.status, await r.text()); }
    else console.log('올림', `${U}/storage/v1/object/public/${B}/${d}/${encodeURIComponent(f)}`, statSync(p).size);
  }
}
for (const o of await list('')) {
  if (!DAY.test(o.name) || o.name >= cut) continue;
  const names = (await list(o.name + '/')).map(x => o.name + '/' + x.name);
  if (!names.length) continue;
  const r = await fetch(`${U}/storage/v1/object/${B}`, { method: 'DELETE', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: names }) });
  console.log(r.ok ? '지움(30일 지남)' : '지우기 실패', o.name, names.length);
}
if (bad) process.exit(1);
