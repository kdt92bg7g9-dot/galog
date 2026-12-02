#!/usr/bin/env python3
"""? 안내 점검 (2026-11-23 대표 「모든 기능 · 앞으로 추가할 기능도」)
기능 도움말(help/<서비스>.js)의 모든 항목을 시험 화면(qa-crud 의 가짜 서버)에서 ? 안내로 처음부터 끝까지 따라가며,
단계마다 동그라미를 띄울 칸 · 단추를 실제 화면에서 찾는지 확인합니다. 찾은 단추는 이용자처럼 눌러 다음 화면으로 갑니다
(지우기 · 탈퇴 · 로그아웃 · 내려받기 · 보내기는 누르지 않음).
  python3 scripts/qa-tour/run.py              장부 · 반려동물 · 육아
  python3 scripts/qa-tour/run.py ledger pet   일부만
  python3 scripts/qa-tour/run.py ledger:give  항목 하나
결과: 항목마다 못 찾은 단계. 못 찾은 단계가 있으면 종료 코드 1."""
import sys, re, json, pathlib, os
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / 'scripts' / 'qa-crud'))
SRC = (ROOT / 'scripts' / 'qa-crud' / 'run.py').read_text()
INIT = re.search(r'INIT = """(.*?)"""', SRC, re.S).group(1)
MOCK = (ROOT / 'scripts' / 'qa-crud' / 'mock-crud.js').read_text()
# 가족 · 모임 공간(장부 있음) · 함께 모으기도 보이게 예시를 더함
MOCK = MOCK.replace("biz_profiles:[{id:'p1',name:'하루 꽃방 (예시)',user_id:UID}]", "biz_profiles:[{id:'p1',name:'하루 꽃방 (예시)',user_id:UID},{id:'p2',name:'(예시) 우리 가족',user_id:UID,template_key:'family',link_settings:{}}]")
MOCK = MOCK.replace("var entries={};", "var entries={}; entries['prefs/ledger-spaces']={revision:1,value:{list:[{id:'me',kind:'me',name:'나'},{id:'s1',kind:'fam',name:'(예시) 우리 가족',led:'p2'},{id:'store',kind:'store',name:'내 사업',biz:'p1'}]}};")
MOCK = MOCK.replace("ds_proj:[{id:'pj1',", "ds_proj:[{id:'pj2',title:'(예시) 봄이 돌잔치',kind:'baby',status:'on',due_on:fwd(60),budget:2000000,user_id:UID,created_at:day(5)},{id:'pj1',")
MOCK = MOCK.replace("ds_proj_items:[", "ds_proj_items:[{id:'it9',proj_id:'pj2',type:'task',title:'(예시) 장소 예약',done:false,sort:1},")
MOCK = MOCK.replace("var RPC={", "var RPC={ds_proj_members_list:{me:'owner',owner:'나',members:[]},ds_link_list:[],ds_pool_list:{owner:true,members:[{uid:UID,name:'나',owner:true},{uid:'u-fam',name:'(예시) 가족',owner:false}],pools:[{id:'pl1',name:'(예시) 모임 회비',per:30000,day:25,goal:600000,start:'2026-09',ended:false}],paid:[]},ds_pool_save:{ok:true,id:'pl1'},ds_pool_check:{ok:true,on:true},")
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
CT = {'.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/json', '.woff2': 'font/woff2'}
URL = {'ledger': 'https://galog.kr/ledger/', 'pet': 'https://galog.kr/pet/?preview=1', 'baby': 'https://galog.kr/baby/'}
SEED = """try{ if(!localStorage.getItem('qt.seed')){ localStorage.setItem('qt.seed','1');
  localStorage.setItem('semteo.trash.u-demo', JSON.stringify([{k:'book',v:{id:'bk-t',type:'entry',kind:'expense',date:'2026-11-20',amount:8000,category:'food',memo:'(예시) 지운 점심'},at:Date.now(),ctx:'',pid:null}]));
  localStorage.setItem('semteo.sp', JSON.stringify('me')); } }catch(e){}"""
DANGER = re.compile(r'삭제|지우기|탈퇴|로그아웃|내려받|보내기|초기화|끊기|나가기|그만 쓰기|복원')
def handler(route):
    u = route.request.url
    if 'supabase' in u and u.split('?')[0].endswith('.js'): return route.fulfill(body=MOCK, content_type='application/javascript')
    if 'walk-weather' in u: return route.fulfill(status=200, body='{"ok":true}', content_type='application/json', headers={'access-control-allow-origin': '*'})
    if '.supabase.co' in u: return route.fulfill(status=200, body='[]', content_type='application/json', headers={'access-control-allow-origin': '*'})
    if u.startswith('https://galog.kr/'):
        p = re.sub(r'[?#].*$', '', u[len('https://galog.kr/'):]) or 'index.html'; f = ROOT / p
        if f.is_dir(): f = f / 'index.html'
        if f.is_file(): return route.fulfill(path=str(f), content_type=CT.get(f.suffix, 'application/octet-stream'))
        return route.fulfill(status=404, body='')
    return route.abort()
STEP = """(a) => { const C = window.DS_HELP_CTX, n = C.node(a.id); if (!n) return {err: 'no node'};
  if (n.tour && n.tour[a.k] && n.tour[a.k].none) return {found: true, tag: '말풍선만', txt: '', input: true};
  const e = C.stepTarget(n, a.k); if (!e) return {found: false};
  const r = e.getBoundingClientRect(); return {found: true, tab: e.matches('[role=tab],[data-t],[data-tab]'), tag: e.tagName, txt: (e.innerText || e.placeholder || e.getAttribute('aria-label') || '').trim().slice(0, 30), input: /INPUT|TEXTAREA|SELECT/.test(e.tagName) || !!(n.tour && n.tour[a.k] && n.tour[a.k].nt) || /바로 저장|저장됩니다|시작/.test(((n.how || []).filter(Boolean))[a.k] || '') || (/^(기록|저장|저장하기|기록 저장|기록하기|확인|완료|등록)$/.test((e.innerText || '').trim()) && !e.matches('[role=tab],[data-t],[data-tab],[data-chip]'))}; }"""
FP = "() => document.body.innerText.length + ':' + document.querySelectorAll('*').length"   # 눌러서 화면이 바뀌었는지 보는 지문
CLICK = """(a) => { const C = window.DS_HELP_CTX, n = C.node(a.id), e = C.stepTarget(n, a.k); if (e) { e.scrollIntoView({block:'center'}); if (e.click) e.click(); else e.dispatchEvent(new MouseEvent('click', {bubbles: true})); } }"""
def main():
    want = sys.argv[1:] or ['ledger', 'pet', 'baby']
    bad = {}; total = 0; okc = 0; skipped = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None, args=['--no-sandbox'])
        for w in want:
            svc, one = (w.split(':') + [None])[:2]
            c = b.new_context(viewport={'width': 390, 'height': 844}, locale='ko-KR'); c.route('**/*', handler); c.add_init_script(INIT)
            c.add_init_script("try{localStorage.setItem('ds.help.intro','1');localStorage.setItem('ds-lang-pick','kr');if(sessionStorage.getItem('qt.gs'))localStorage.removeItem('ds.gs.off');else localStorage.setItem('ds.gs.off','1')}catch(e){}")   # ? 안내는 서비스 화면 그대로(새 틀은 qa-crud gs_* 가 봄)
            c.add_init_script(SEED)
            c.add_init_script("try{document.documentElement.setAttribute('data-ds-tour','1')}catch(e){}")   # ? 안내가 도는 동안과 같은 화면(한 화면 대시보드 · 접힌 가족 칸은 안내 동안 예전 배치 — help/ctx.js tour)
            pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            pg.goto(URL[svc], wait_until='commit'); pg.wait_for_timeout(4500)
            if svc == 'baby' and pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
                pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 콩이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
                try: pg.fill('#ds-qa-in', '분유 120'); pg.keyboard.press('Enter'); pg.wait_for_timeout(900); pg.click('[data-save="1"]'); pg.wait_for_timeout(900)
                except Exception: pass
            ids = [one] if one else pg.evaluate("(s) => Object.keys((window.DS_HELP_DATA[s]||{}).nodes||{})", svc)
            GS_ON = ('glance',)   # 새 틀(galog-shell.js) 위의 안내는 새 틀을 켜고 봄
            for nid in ids:
                try: pg.evaluate("(on) => { if (on) sessionStorage.setItem('qt.gs', '1'); else sessionStorage.removeItem('qt.gs'); }", nid in GS_ON)
                except Exception: pass
                for _t in range(3):   # 앞 항목이 화면을 옮기던 중이면 잠깐 기다렸다 다시 엶
                    try: pg.goto(URL[svc], wait_until='commit'); break
                    except Exception: pg.wait_for_timeout(1500)
                pg.wait_for_timeout(3000)
                for _t in range(4):   # 앞 항목이 다른 화면으로 옮겨 가던 중이면 도움말 엔진이 아직 없을 수 있음 — 다시 엶
                    if pg.evaluate("() => !!window.DS_HELP_CTX"): break
                    try: pg.goto(URL[svc], wait_until='commit')
                    except Exception: pass
                    pg.wait_for_timeout(3000)
                pg.evaluate("(function(){['ds-hi','ds-sigw','ds-gd','ds-help-intro'].forEach(function(i){var x=document.getElementById(i);x&&x.remove()})})()")
                fid = svc + ':' + nid
                info = pg.evaluate("(id) => { const n = window.DS_HELP_CTX.node(id); if (!n) return null; return {how: (n.how||[]).filter(Boolean), need: [].concat(n.need||[])}; }", fid)
                if not info: continue
                need = pg.evaluate("(a) => { const n = window.DS_HELP_CTX.node(a); const C = (window.DS_HELP_DATA[a.split(':')[0]]||{}).need||{}; for (const k of [].concat(n.need||[])) { const f = C[k]; if (f) { const m = f(); if (m) return m; } } return ''; }", fid)
                pg.evaluate("(id) => window.DS_HELP_CTX.tour(id)", fid); pg.wait_for_timeout(600)
                for _ in range(20):
                    st = pg.evaluate("() => window.DS_HELP_CTX.tourState()")
                    if not st or not st['moving']: break
                    pg.wait_for_timeout(300)
                k0 = (st or {}).get('k', 0) or 0   # 화면을 옮기며 이미 마친 단계는 건너뜀(화면의 ? 안내와 같게)
                pg.evaluate("() => window.DS_HELP_CTX.tourEnd()")
                pg.evaluate("() => { document.documentElement.setAttribute('data-ds-tour', '1'); try { if (window.DS_ONE) DS_ONE.sync(); } catch (e) {} try { if (window.DS_TABTILES) DS_TABTILES.all(true); } catch (e) {} }"); pg.wait_for_timeout(150)   # 단계는 안내가 도는 동안의 화면(예전 배치)에서 찾음
                for k, step in enumerate(info['how']):
                    total += 1
                    if k < k0: okc += 1; continue
                    r = pg.evaluate(STEP, {'id': fid, 'k': k})
                    for _ in range(6):  # 창이 늦게 열리는 때(기기가 바쁠 때)는 조금 기다렸다 다시 봄
                        if r.get('found'): break
                        pg.wait_for_timeout(400); r = pg.evaluate(STEP, {'id': fid, 'k': k})
                    if os.environ.get('QT_DEBUG'): print('   [%d]' % (k + 1), r)
                    if r.get('found'):
                        okc += 1
                        if not r['input'] and not DANGER.search(r['txt']) and k < len(info['how']) - 1:
                            for _h in range(3):  # 화면의 ? 안내처럼: 누른 뒤 같은 단계의 새 자리가 보이면 그것도 누름
                                try: fp0 = pg.evaluate(FP); pg.evaluate(CLICK, {'id': fid, 'k': k}); pg.wait_for_timeout(800)
                                except Exception: break
                                r2 = pg.evaluate(STEP, {'id': fid, 'k': k})
                                if not r2.get('found') or r2['input'] or DANGER.search(r2['txt']) or (r2['tag'], r2['txt']) == (r['tag'], r['txt']):
                                    if _h == 0 and r2.get('found') and (r2['tag'], r2['txt']) == (r['tag'], r['txt']) and not r2['input'] and (pg.evaluate(FP) == fp0 or r2.get('tab')): pg.wait_for_timeout(900); continue  # 화면이 아직 준비 중이라 안 넘어갔으면 한 번 더
                                    break
                                if os.environ.get('QT_DEBUG'): print('      →', r2)
                                r = r2
                    elif need:
                        okc += 1; skipped.append(fid)
                    else:
                        bad.setdefault(fid, []).append((k, step, need))
            if errs: print('  화면 오류', svc, errs[:3])
            c.close()
        b.close()
    for fid, L in bad.items():
        print(fid); [print('   %d. %s%s' % (k + 1, s, ('  [조건: ' + nd + ']') if nd else '')) for k, s, nd in L]
    if skipped: print('조건(시험 화면에 그 기록 · 날짜가 없음) 때문에 건너뜀:', ', '.join(sorted(set(skipped))))
    print('결과: 단계 %d개 가운데 화면에서 찾음 %d · 못 찾음 %d' % (total, okc, total - okc))
    json.dump({k: [[a, b2, c2] for a, b2, c2 in v] for k, v in bad.items()}, open('/tmp/qa-tour.json', 'w'), ensure_ascii=False)
    sys.exit(1 if bad else 0)
main()
