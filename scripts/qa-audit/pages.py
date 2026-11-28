import sys,re,json; sys.path.insert(0,'scripts/qa-crud'); import run as R
from playwright.sync_api import sync_playwright
src=open('scripts/qa-audit/run.py').read(); CHECK=re.search(r'CHECK = r"""(.*?)"""',src,re.S).group(1)
STALE=['어르신','부모님','조부모','플랜','베타','살림','장부','예비 엄마','임산부','특별한 돌봄','올해 결산','함께 모으기','커뮤니티','공방','크레딧','칭호','시니어','펫케어','DATASMITH','내 자산','멤버십','구글 플레이','Google Play','체험']
PAGES=['welcome.html','login.html','account.html','care/','delete-account.html','policies/terms.html','policies/privacy.html','policies/upcoming/terms-2026-12-16.html','updates.html','closed-test/','unsubscribe.html']
out=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=R.CHROME,args=['--no-sandbox'])
    for w in [320,402,1280]:
        c=b.new_context(viewport={'width':w,'height':874},locale='ko-KR',service_workers='block'); c.add_init_script(R.INIT); c.route('**/*',R.handler); pg=c.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)[:140]))
        for u in PAGES:
            try:
                pg.goto('https://galog.kr/'+u,wait_until='commit'); pg.wait_for_timeout(2600)
                land=pg.url.replace('https://galog.kr/','')
                for t,wh,info in pg.evaluate(CHECK,STALE): out.append((w,u+('→'+land if land.split('?')[0]!=u else ''),t,wh[-60:],info[:80]))
            except Exception as e: out.append((w,u,'열기 실패','',str(e)[:80]))
        for e in set(errs): out.append((w,'-','스크립트 오류','',e))
        c.close()
    b.close()
import collections
A=collections.OrderedDict()
for w,u,t,wh,info in out: A.setdefault((u,t,wh,re.sub(r'\d+','#',info)[:50]),[set(),info])[0].add(w)
for k,v in sorted(A.items(),key=lambda kv:(kv[0][1],kv[0][0])): print('[%s] %s | %s | %s | 폭 %s'%(k[1],k[0],k[2],v[1],','.join(map(str,sorted(v[0])))))
