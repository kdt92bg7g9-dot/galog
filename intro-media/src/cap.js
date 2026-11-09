const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1.5});const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto('file:///tmp/claude-0/vid2/scene.html');await p.waitForTimeout(800);
const total=await p.evaluate(()=>TOTAL);console.log('total',total,errs.join('|'));
const only=process.argv[2];
if(only){for(const t of only.split(',')){await p.evaluate(t=>render(t),+t);await p.screenshot({path:`prev_${t}.png`})}await b.close();console.log(errs.join('|'));return}
const FPS=30;const n=Math.round(total*FPS);fs.mkdirSync('frames',{recursive:true});
const a0=+(process.argv[3]||0),a1=+(process.argv[4]||n);
for(let i=a0;i<Math.min(n,a1);i++){await p.evaluate(t=>render(t),i/FPS);await p.screenshot({path:`frames/f${String(i).padStart(5,'0')}.jpg`,type:'jpeg',quality:93})}
await b.close();console.log('done',n,errs.join('|'))})();
