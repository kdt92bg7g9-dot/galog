from playwright.sync_api import sync_playwright
import json
js=open('ds-errlog.js',encoding='utf8').read()
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page()
    got=[]
    def route(r):
        u=r.request.url
        if 'report_client_error' in u: got.append(json.loads(r.request.post_data)); return r.fulfill(status=204, body='')
        if 'rpc/biz_bad' in u: return r.fulfill(status=400, content_type='application/json', body=json.dumps({'code':'P0001','message':'NOT_MASTER'}))
        if 'rest/v1/biz_entries' in u: return r.fulfill(status=403, content_type='application/json', body=json.dumps({'code':'42501','message':'new row violates row-level security policy for (예시) 홍길동'}))
        if 'rpc/ok' in u: return r.fulfill(status=200, content_type='application/json', body='1')
        if 'rpc/auth' in u: return r.fulfill(status=401, content_type='application/json', body='{}')
        return r.fulfill(status=200, content_type='text/html', body='<html><body><div id="toast"></div></body></html>')
    pg.route('**/*', route)
    pg.goto('https://galog.kr/kr/home/'); pg.add_script_tag(content=js)
    B='https://rnyfvhttbqkuaixotloc.supabase.co'
    pg.evaluate("async (B) => { await fetch(B + '/rest/v1/rpc/biz_bad', {method:'POST', body:'{\"secret\":1}'}); await fetch(B + '/rest/v1/biz_entries?id=eq.123&select=*', {method:'PATCH'}); await fetch(B + '/rest/v1/rpc/ok', {method:'POST'}); await fetch(B + '/rest/v1/rpc/auth', {method:'POST'}); await fetch(B + '/rest/v1/rpc/biz_bad', {method:'POST'}); }", B)
    pg.evaluate("() => { var t = document.getElementById('toast'); t.textContent = '「(예시) 콩이 간식 12,000원」을 저장하지 못했습니다'; }"); pg.wait_for_timeout(200)
    pg.evaluate("() => { var t = document.getElementById('toast'); t.textContent = '저장했습니다'; }"); pg.wait_for_timeout(400)
    for g in got: print(g['p_page'], '|', g['p_msg'])
    b.close()
