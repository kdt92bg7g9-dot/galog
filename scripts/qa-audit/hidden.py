import sys; sys.path.insert(0,'scripts/qa-crud'); import run as R
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=R.CHROME,args=['--no-sandbox']); c=b.new_context(viewport={'width':402,'height':874},locale='ko-KR',service_workers='block')
    c.add_init_script(R.INIT); c.route('**/*',R.handler); pg=c.new_page()
    for u in ['ledger/','pet/?preview=1','baby/','account.html','care/','login.html','welcome.html']:
        pg.goto('https://galog.kr/'+u,wait_until='commit'); pg.wait_for_timeout(4200)
        r=pg.evaluate("""()=>[].slice.call(document.querySelectorAll('[hidden]')).filter(e=>{var r=e.getBoundingClientRect();return r.width>1&&r.height>1&&getComputedStyle(e).display!=='none'}).map(e=>e.tagName+'#'+e.id+'.'+String(e.className).slice(0,40)+' :: '+(e.innerText||'').replace(/\\s+/g,' ').slice(0,50))""")
        print(u, r)
    b.close()
