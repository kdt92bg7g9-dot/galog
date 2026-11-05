// 글자·상자가 옆으로 삐져나오는 곳이 없는지 화면마다 실제로 재 봅니다.
const { chromium } = require('playwright');
const fs = require('fs');
const base = process.env.ASSETLY_TEST_URL || 'http://127.0.0.1:4807';
const uid = '11111111-1111-4111-8111-111111111111';
const tok = Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+
  Buffer.from(JSON.stringify({sub:uid,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})).toString('base64url')+'.t';
const session={access_token:tok,refresh_token:'t',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',
  user:{id:uid,email:'shot@example.invalid',email_confirmed_at:'2026-10-31T00:00:00Z',app_metadata:{},user_metadata:{}}};
const ab={workspaceId:'w',quantity:1,isPackage:false,createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-10-31T00:00:00Z',createdBy:uid,updatedBy:uid};
const assets=[
 {...ab,id:'a1',name:'휴대폰 (iPhone 16 Pro)',category:'electronics',status:'in_use',brand:'Apple',model:'iPhone 16 Pro 256GB 티타늄 블랙',purchasePrice:1550000,purchaseDate:'2025-09-20',usefulLifeYears:5},
 {...ab,id:'a2',name:'전세자금 대출',category:'loan',status:'in_use',purchasePrice:12000000,loanPlan:{principal:12000000,annualRate:4.2,months:36,method:'equal_payment',monthlyPayment:355000,remaining:8400000}},
 {...ab,id:'a3',name:'통신비',category:'fixedcost',status:'in_use',purchasePrice:89000,fixedCost:{cycle:'monthly',label:'통신비'}},
];
const json=(b)=>({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(b)});
const pages=[
 ['home','/'],['assets','/assets/'],['asset-view','/assets/view/?id=a1'],['asset-new','/assets/new/'],
 ['bulk','/assets/bulk/'],['bulk-edit','/assets/bulk-edit/'],['disposals-new','/disposals/new/?assetId=a1'],
 ['methods','/disposals/methods/'],['shared','/shared/'],['settings','/settings/'],
];
(async()=>{
 const browser=await chromium.launch();
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'ko-KR',timezoneId:'Asia/Seoul',deviceScaleFactor:2});
 await ctx.addInitScript(({session,uid,assets})=>{
   localStorage.setItem('sb-rnyfvhttbqkuaixotloc-auth-token',JSON.stringify(session));
   localStorage.setItem(`assetly.u.${uid}.assets`,JSON.stringify(assets));
   localStorage.setItem('assetly.scope.v1',uid);
 },{session,uid,assets});
 await ctx.route('**/auth/v1/user',(r)=>r.fulfill(json({id:uid,email:'shot@example.invalid',email_confirmed_at:'2026-10-31T00:00:00Z',app_metadata:{},user_metadata:{}})));
 for(const f of ['household_share_map','household_list','household_shared_snapshot']) await ctx.route('**/rest/v1/rpc/'+f,(r)=>r.fulfill(json(f==='household_list'?{members:[],invites:[]}:{})));
 await ctx.route('**/rest/v1/rpc/sync_account_changes',(r)=>r.fulfill(json({revision:1,entries:{},conflicts:[]})));
 for(const t of ['assets','disposals','transactions','account_sync_state']) await ctx.route('**/rest/v1/'+t+'*',(r)=>r.fulfill(json([])));
 const page=await ctx.newPage();
 const errs=[]; page.on('pageerror',(e)=>errs.push(e.message));
 const report=[];
 for(const [name,path] of pages){
   await page.goto(base+path,{waitUntil:'domcontentloaded'});
   await page.waitForTimeout(1800);
   // 넘침 측정: 화면 밖으로 나간 요소 + 자기 상자보다 넓은 글자 요소
   const m=await page.evaluate(()=>{
     const vw=document.documentElement.clientWidth;
     const bad=[];
     document.querySelectorAll('main *').forEach((el)=>{
       const r=el.getBoundingClientRect();
       if(r.width===0||r.height===0) return;
       if(r.right>vw+1||r.left<-1){ bad.push({kind:'outside',tag:el.tagName,cls:(el.className||'').toString().slice(0,60),text:(el.innerText||'').slice(0,30),right:Math.round(r.right)}); return; }
       const st=getComputedStyle(el);
       const isText=el.children.length===0 && (el.innerText||'').trim().length>0;
       if(isText && el.scrollWidth>el.clientWidth+1 && st.overflowX!=='auto' && st.overflowX!=='scroll' && st.overflowX!=='hidden')
         bad.push({kind:'text-clip',tag:el.tagName,cls:(el.className||'').toString().slice(0,60),text:(el.innerText||'').slice(0,30),sw:el.scrollWidth,cw:el.clientWidth});
     });
     return {vw,docScroll:document.documentElement.scrollWidth,bad:bad.slice(0,8),total:bad.length};
   });
   await page.screenshot({path:`shot-fit-${name}.png`,fullPage:false});
   report.push({screen:name,path,...m});
 }
 fs.writeFileSync('ui-fit-results.json',JSON.stringify({report,errors:errs},null,2));
 const bad=report.filter(r=>r.total>0||r.docScroll>r.vw+1);
 console.log(JSON.stringify({screens:report.map(r=>({s:r.screen,overflow:r.total,docScroll:r.docScroll,vw:r.vw})),problemScreens:bad.map(b=>b.screen),errors:errs},null,2));
 await browser.close();
 if(errs.length) process.exit(1);
})().catch((e)=>{console.error(e);process.exit(1);});
