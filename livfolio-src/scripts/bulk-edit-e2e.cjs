const {chromium}=require('playwright');const fs=require('node:fs');const assert=require('node:assert/strict');
const base=process.env.ASSETLY_TEST_URL;const uid='11111111-1111-4111-8111-111111111111';
const asset={id:'a1',workspaceId:'ws_personal_demo',name:'원본 아이폰',category:'electronics',status:'in_use',quantity:1,isPackage:false,purchasePrice:500000,purchaseDate:'2026-01-01',useStartDate:'2026-01-02',createdAt:'2026-10-01T00:00:00Z',updatedAt:'2026-10-01T00:00:00Z',createdBy:uid,updatedBy:uid};
const second={...asset,id:'a2',name:'수정 금지 가방',category:'fashion'};
const disp={id:'d2',assetId:'a2',workspaceId:'ws_personal_demo',method:'sell',stage:'terms',conditionScore:8,pickupMethod:'direct',money:{incomeActual:300000},approvedByUser:false,createdAt:'2026-10-01T00:00:00Z',updatedAt:'2026-10-01T00:00:00Z'};
const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
(async()=>{
 const browser=await chromium.launch();const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});const errors=[];
 const token=enc({alg:'HS256',typ:'JWT'})+'.'+enc({sub:uid,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated',aud:'authenticated'})+'.mock';
 await ctx.addInitScript(({uid,token,asset,second,disp})=>{
  if(sessionStorage.getItem('seed198'))return;sessionStorage.setItem('seed198','1');
  localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token',JSON.stringify({access_token:token,refresh_token:'mock',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user:{id:uid,email:'test@example.invalid',aud:'authenticated',email_confirmed_at:'2026-10-01T00:00:00Z'}}));
  localStorage.setItem(`assetly.u.${uid}.assets`,JSON.stringify([asset,second]));localStorage.setItem(`assetly.u.${uid}.disposals`,JSON.stringify([disp]));
  localStorage.setItem(`assetly.u.${uid}.outbox.v1`,JSON.stringify({initialized:true,pending:{},versions:{},latest:{},cleanup:[]}));
 },{uid,token,asset,second,disp});
 await ctx.route('**/auth/v1/user',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:uid,email:'test@example.invalid',aud:'authenticated',email_confirmed_at:'2026-10-01T00:00:00Z'})}));
 // 기기 저장과 화면 동작만 검증하며 실제 서버 기록은 변경하지 않습니다.
 await ctx.route('**/rest/v1/rpc/sync_account_changes',r=>r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({message:'테스트용 서버 연결 차단'})}));
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+'/assets/bulk-edit/',{waitUntil:'networkidle'});
 await page.getByRole('button',{name:'현재 자산 CSV 내려받기'}).waitFor();
 const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'현재 자산 CSV 내려받기'}).click();
 const download=await downloadPromise;const source=fs.readFileSync(await download.path(),'utf8');
 assert(source.includes('사용시작일'));assert(source.includes('원본 아이폰'));assert(source.includes('수정 불가'));
 const edited=source.replace('원본 아이폰','CSV 수정 아이폰');
 const picker=page.getByLabel('일괄 수정 CSV');
 await picker.setInputFiles({name:'전체.csv',mimeType:'text/csv',buffer:Buffer.from(edited)});
 await page.locator('section[role=alert]').filter({hasText:'수정 불가'}).waitFor();assert.equal(await page.getByRole('button',{name:'1건 수정 반영'}).count(),0);
 // 잠긴 행을 제외하고 올리면 미리보기 가능
 const rows=edited.trimEnd().split('\r\n');const allowed=[rows[0],rows[1]].join('\r\n')+'\r\n';
 await picker.setInputFiles({name:'수정.csv',mimeType:'text/csv',buffer:Buffer.from(allowed)});
 await page.getByRole('button',{name:'1건 수정 반영'}).waitFor();
 // 미리보기 이후 새로 생긴 처분 내역도 최종 반영 순간 다시 검사
 await page.evaluate(({uid,disp})=>localStorage.setItem(`assetly.u.${uid}.disposals`,JSON.stringify([disp,{...disp,id:'late',assetId:'a1'}])),{uid,disp});
 await page.getByRole('button',{name:'1건 수정 반영'}).click();await page.locator('section[role=alert]').waitFor();
 let records=await page.evaluate(uid=>JSON.parse(localStorage.getItem(`assetly.u.${uid}.assets`)),uid);assert.equal(records[0].name,'원본 아이폰');
 await page.evaluate(({uid,disp})=>localStorage.setItem(`assetly.u.${uid}.disposals`,JSON.stringify([disp])),{uid,disp});
 await picker.setInputFiles({name:'수정.csv',mimeType:'text/csv',buffer:Buffer.from(allowed)});
 await page.getByRole('button',{name:'1건 수정 반영'}).click();await page.getByRole('status').filter({hasText:'1건을 기기에 반영'}).waitFor();
 records=await page.evaluate(uid=>JSON.parse(localStorage.getItem(`assetly.u.${uid}.assets`)),uid);
 assert.equal(records[0].name,'CSV 수정 아이폰');assert.equal(records[0].useStartDate,'2026-01-02');assert.deepEqual(records[1],second);
 // 일괄 수정의 재적용은 소비된 파일이므로 거절
 await picker.setInputFiles({name:'수정.csv',mimeType:'text/csv',buffer:Buffer.from(allowed)});await page.locator('section[role=alert]').waitFor();
 // 개별 등록 시 사용 시작일 저장 및 수정 화면 복원
 await page.goto(base+'/assets/new/',{waitUntil:'networkidle'});
 await page.getByPlaceholder('예: 맥북 프로 14인치').fill('사용일 테스트');await page.getByLabel('사용 시작일',{exact:true}).fill('2026-08-15');
 await page.locator('button[type=submit]').click();await page.waitForURL('**/assets/view/**');
 await page.getByText('사용 시작일',{exact:true}).waitFor();
 const id=new URL(page.url()).searchParams.get('id');
 records=await page.evaluate(uid=>JSON.parse(localStorage.getItem(`assetly.u.${uid}.assets`)),uid);assert.equal(records.find(a=>a.id===id).useStartDate,'2026-08-15');
 await page.goto(base+`/assets/edit/?id=${id}`,{waitUntil:'networkidle'});assert.equal(await page.getByLabel('사용 시작일',{exact:true}).inputValue(),'2026-08-15');
 // 처분 폼: 자유 입력 채널, 숫자 구매 순서, 구매자 이름 없이 다음 단계
 await page.goto(base+'/disposals/view/?id=d2',{waitUntil:'networkidle'});
 const channel=page.getByLabel('구매 채널',{exact:true});await channel.fill('동네 편집숍 직접 구매');assert.equal(await channel.getAttribute('list'),null);
 const order=page.getByLabel('내 구매 순서',{exact:true});await order.selectOption('10차');
 const labels=await order.locator('option').allTextContents();for(let i=1;i<=10;i++)assert(labels.some(s=>s.trim()===String(i)));assert(labels.includes('모름'));
 await page.getByRole('button',{name:/다음/}).click();await page.getByRole('heading',{name:'증빙·서류',exact:true}).waitFor();
 const saved=await page.evaluate(uid=>JSON.parse(localStorage.getItem(`assetly.u.${uid}.disposals`)).find(d=>d.id==='d2'),uid);
 assert.equal(saved.purchaseChannel,'동네 편집숍 직접 구매');assert.equal(saved.ownerStage,'10차');assert.equal(saved.stage,'document');assert(!saved.recipientName);
 // 모바일 폭을 넘기는 레이아웃 없음
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
 assert.deepEqual(errors,[]);
 const report={csvDownload:true,lockedRowBlocksAll:true,recheckBeforeApply:true,bulkEditPersisted:true,unrelatedAssetPreserved:true,replayBlocked:true,useStartCreateEditDetail:true,freeTextChannel:true,ownerOptions1to10Unknown:true,buyerNameOptional:true,mobileViewport:'390x844',javascriptErrors:errors,scope:'Built Chromium UI; Auth and server sync mocked, not live Supabase'};
 console.log(JSON.stringify(report,null,2));fs.writeFileSync('bulk-edit-browser-results.json',JSON.stringify(report,null,2));
 await page.screenshot({path:'/home/user/assetly-198-form.png',fullPage:true});await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
