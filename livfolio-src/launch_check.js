const { chromium } = require('playwright');
const http = require('http'); const fs = require('fs'); const path = require('path');
const root = '/home/user/assetly/out';
const types = { '.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain','.xml':'application/xml','.webmanifest':'application/manifest+json','.png':'image/png' };
const server = http.createServer((req,res)=>{
  const url = decodeURIComponent(req.url.split('?')[0]);
  let file = path.join(root, url);
  try { if (fs.statSync(file).isDirectory()) file = path.join(file,'index.html'); } catch { file = path.join(root,'404.html'); }
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
(async()=>{
  await new Promise(r=>server.listen(4521,'127.0.0.1',r));
  const b = await chromium.launch({args:['--no-sandbox']});
  const ctx = await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
  const p = await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message.slice(0,160)));
  const now='2026-10-30T10:00:00.000Z';
  const asset={id:'a1',workspaceId:'ws',name:'아이폰 15',category:'electronics',quantity:1,purchasePrice:1000000,purchaseDate:'2025-01-10',usefulLifeYears:3,residualValue:100000,status:'sold',createdAt:now,updatedAt:now,createdBy:'me',updatedBy:'me'};
  const disp={id:'d1',assetId:'a1',workspaceId:'ws',method:'sell',stage:'complete',conditionScore:8,recipientName:'구매자',money:{incomeActual:600000,costActual:5000},proofType:'photo',approvedByUser:true,completedAt:now,editCount:1,editedAt:now,editHistory:[{at:now,by:'me',changes:['금액 · 받은 금액']}],createdAt:now,updatedAt:now};
  const tx=[{id:'tx_d1',disposalId:'d1',assetId:'a1',workspaceId:'ws',method:'sell',occurredAt:now,income:600000,cost:5000,deposit:0,refund:0,net:595000,purchasePrice:1000000,realizedAmount:-405000,realizedKind:'loss'}];

  await p.goto('http://127.0.0.1:4521/');
  await p.evaluate(([a,d,t])=>{localStorage.setItem('assetly.demo.assets.v1',JSON.stringify([a]));localStorage.setItem('assetly.demo.disposals.v2',JSON.stringify([d]));localStorage.setItem('assetly.demo.transactions.v1',JSON.stringify(t));},[asset,disp,tx]);

  const routes = ['/','/assets/','/assets/view/?id=a1','/disposals/','/disposals/view/?id=d1','/disposals/edit/?id=d1','/disposals/methods/','/privacy/','/terms/','/settings/'];
  const results = {};
  for (const r of routes) {
    await p.goto('http://127.0.0.1:4521'+r);
    await p.waitForTimeout(450);
    const title = await p.locator('h2').first().innerText().catch(()=> '(none)');
    results[r] = title.replace(/\n/g,' ').slice(0,40);
  }

  // 백업 내보내기 실제 다운로드
  await p.goto('http://127.0.0.1:4521/settings/');
  await p.waitForTimeout(600);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.locator('button:has-text("파일로 내보내기")').click(),
  ]);
  const fname = download.suggestedFilename();
  const savePath = '/tmp/'+fname;
  await download.saveAs(savePath);
  const raw = fs.readFileSync(savePath,'utf8');
  const parsed = JSON.parse(raw);
  const backupInfo = { fname, bytes: fs.statSync(savePath).size, app: parsed.app, schema: parsed.schema, counts: parsed.counts };

  // 복구: 파일 다시 넣기
  await p.setInputFiles('#backup-file', savePath);
  await p.waitForTimeout(700);
  const confirmMsg = await p.locator('text=파일 확인 완료').innerText().catch(()=>'(none)');
  await p.locator('button:has-text("합치기")').click();
  await p.waitForTimeout(900);
  const restoreMsg = await p.locator('text=합치기 완료').innerText().catch(()=>'(none)');
  const afterRestore = await p.evaluate(()=>({assets:JSON.parse(localStorage.getItem('assetly.demo.assets.v1')||'[]').length, tx:JSON.parse(localStorage.getItem('assetly.demo.transactions.v1')||'[]').length}));

  // 오류 기록 패널 동작
  await p.evaluate(()=>{ setTimeout(()=>{ throw new Error('테스트용 오류'); },0); });
  await p.waitForTimeout(500);
  await p.reload(); await p.waitForTimeout(700);
  await p.locator('button:has-text("내용 보기")').click();
  await p.waitForTimeout(300);
  const logText = await p.locator('pre').innerText().catch(()=>'(none)');
  const logHasErr = logText.includes('테스트용 오류');

  // 홈 숫자 확인 (손익 반영)
  await p.goto('http://127.0.0.1:4521/'); await p.waitForTimeout(700);
  const home = await p.locator('main').innerText();
  const homeHas = { net: home.includes('595,000'), realized: home.includes('405,000'), profit: home.includes('처분 손익') };

  console.log(JSON.stringify({ routes: results, backupInfo, confirmMsg, restoreMsg, afterRestore, logHasErr, homeHas, errors: errs }, null, 1));
  await b.close(); server.close();
})().catch(e=>{ console.log('FATAL', e.message.slice(0,300)); process.exit(1); });
