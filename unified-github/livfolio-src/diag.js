const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const root = '/home/user/assetly/out';
const types = { '.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain' };
const server = http.createServer((req,res)=>{
  const url = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(root, url);
  try { if (fs.statSync(file).isDirectory()) file = path.join(file,'index.html'); } catch { file = path.join(root,'404.html'); }
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
(async()=>{
  await new Promise(r=>server.listen(4512,'127.0.0.1',r));
  const b = await chromium.launch({args:['--no-sandbox']});
  const ctx = await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const p = await ctx.newPage();
  p.on('console', m => console.log('CONSOLE', m.type(), m.text().slice(0,200)));
  p.on('pageerror', e => console.log('PAGEERROR', e.message.slice(0,300)));
  const now='2026-10-30T10:00:00.000Z';
  const asset={id:'asset_e2e',workspaceId:'ws',name:'E2E 아이폰',category:'electronics',quantity:1,purchasePrice:1000000,purchaseDate:'2025-01-10',usefulLifeYears:3,residualValue:100000,status:'in_use',createdAt:now,updatedAt:now,createdBy:'me',updatedBy:'me'};
  const disp={id:'disp_e2e',assetId:'asset_e2e',workspaceId:'ws',method:'sell',stage:'document',conditionScore:7,recipientName:'당근 구매자',money:{incomeActual:600000,costActual:5000},proofType:'photo',approvedByUser:false,createdAt:now,updatedAt:now};
  await p.goto('http://127.0.0.1:4512/');
  await p.evaluate(([a,d])=>{localStorage.setItem('assetly.demo.assets.v1',JSON.stringify([a]));localStorage.setItem('assetly.demo.disposals.v2',JSON.stringify([d]));},[asset,disp]);
  await p.goto('http://127.0.0.1:4512/disposals/view/?id=disp_e2e');
  await p.waitForSelector('text=증빙 사진',{timeout:15000});
  console.log('INPUTS', await p.locator('input[type=file]').count());
  console.log('SECURE', await p.evaluate(()=>window.isSecureContext));
  await p.setInputFiles('input[type=file]','/tmp/receipt.jpg');
  await p.waitForTimeout(3000);
  console.log('IMGS', await p.locator('img[alt*="증빙"]').count());
  const sec = await p.locator('section:has-text("증빙 사진")').first().innerText();
  console.log('SECTION>>>', sec.replace(/\n/g,' | ').slice(0,600));
  const idb = await p.evaluate(async()=>{try{const db=await new Promise((res,rej)=>{const r=indexedDB.open('assetly_demo_media_v1',1);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});const rows=await new Promise((res,rej)=>{const t=db.transaction('evidence','readonly');const q=t.objectStore('evidence').getAll();q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});return rows.map(r=>({id:r.id,bytes:r.blob&&r.blob.size,sha:(r.sha256||'none')}));}catch(e){return 'ERR '+e.message;}});
  console.log('IDB', JSON.stringify(idb));
  await b.close(); server.close();
})().catch(e=>{console.log('FATAL', e.message.slice(0,300)); process.exit(1);});
