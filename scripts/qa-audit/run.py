"""화면 전체 검수(2026-11-29 대표 「전체 검수 · 꼼꼼히」): 가짜 서버로 화면 · 창을 실제로 열어 넘침 · 잘림 · 가운데 · 누르는 칸 · 옛말을 찾는다.\n  python3 scripts/qa-audit/run.py <폭> <ledger,pet,baby> [탭마다 누를 단추 수]  → /tmp/audit/r-<폭>-<서비스>.json\n  python3 scripts/qa-audit/pages.py   (welcome · 로그인 · 내 계정 · 약관 등 낱장 화면)\n  python3 scripts/qa-audit/hidden.py  (hidden 인데 보이는 칸)"""
import sys, json, pathlib, copy, datetime, re
sys.path.insert(0, 'scripts/qa-crud')
import run as R
from playwright.sync_api import sync_playwright
W = int(sys.argv[1]); SV = sys.argv[2].split(','); MAXC = int(sys.argv[3]) if len(sys.argv) > 3 else 45
URL = {'ledger': 'https://galog.kr/ledger/', 'pet': 'https://galog.kr/pet/?preview=1', 'baby': 'https://galog.kr/baby/'}
STALE0 = ['어르신','부모님','조부모','플랜','베타','살림','장부','예비 엄마','임산부','특별한 돌봄','올해 결산','사업','함께 모으기','커뮤니티','공방','크레딧','칭호','이력서','스포츠','Everwalk','시니어','펫케어','DATASMITH','내 자산','나눠 갚기','결제 수단','멤버십','해요','아기','육아','돌봄','목표']
STALE = [w for w in STALE0 if w not in ('아기','베타','사업','육아','목표')]
CHECK = r"""
(STALE) => {
  var out = [], vw = window.innerWidth, vh = window.innerHeight;
  function vis(e){ var r=e.getBoundingClientRect(); if(r.width<2||r.height<2) return false; var s=getComputedStyle(e); if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0) return false; for(var p=e;p&&p!==document.documentElement;p=p.parentElement){ var ps=getComputedStyle(p); if(ps.display==='none'||ps.visibility==='hidden') return false; if(p.hidden) return false; } return true; }
  function sel(e){ var s=e.tagName.toLowerCase(); if(e.id) s+='#'+e.id; var c=(e.className&&e.className.baseVal===undefined?String(e.className):'').trim().split(/\s+/).filter(Boolean).slice(0,3).join('.'); if(c) s+='.'+c; return s; }
  function path(e){ var a=[]; for(var p=e,i=0;p&&i<3&&p!==document.body;p=p.parentElement,i++) a.unshift(sel(p)); return a.join(' > '); }
  function txt(e){ return (e.innerText||e.textContent||'').replace(/\s+/g,' ').trim().slice(0,40); }
  function scrollX(e){ for(var p=e.parentElement;p&&p!==document.body;p=p.parentElement){ var s=getComputedStyle(p); if(/(auto|scroll)/.test(s.overflowX)&&p.scrollWidth>p.clientWidth+1) return true; if(s.overflowX==='hidden'||s.overflow==='hidden') { var pr=p.getBoundingClientRect(); if(pr.left>=-1&&pr.right<=vw+1) return true; } } return false; }
  if (document.documentElement.scrollWidth > vw + 1) out.push(['가로 스크롤', 'html', document.documentElement.scrollWidth + ' > ' + vw]);
  var all = document.querySelectorAll('body *'), top = document.querySelector('#sheetWrap:not([hidden]) .sheet, .modal-backdrop .modal, .sheet-backdrop .sheet, #ds-acsh .sh');
  for (var i=0;i<all.length;i++){ var e=all[i]; if(e.closest('#ds-load,#ds-intro,script,style,svg')&&e.tagName!=='svg') continue; if(!vis(e)) continue; var r=e.getBoundingClientRect(), s=getComputedStyle(e);
    if (r.bottom < 0 || r.top > vh*6) continue;
    if ((r.right > vw + 1.5 || r.left < -1.5) && s.position!=='fixed' && !scrollX(e) && r.width < vw*3) out.push(['화면 밖으로 나감', path(e), txt(e)+' ['+Math.round(r.left)+'~'+Math.round(r.right)+'/'+vw+']']);
    var own = [].some.call(e.childNodes,function(n){return n.nodeType===3&&n.nodeValue.trim().length>0;});
    if (own) {
      if ((s.overflow==='hidden'||s.overflowX==='hidden') && e.scrollWidth > e.clientWidth + 1 && s.textOverflow!=='ellipsis' && s.whiteSpace==='nowrap') out.push(['글 잘림(가로)', path(e), txt(e)]);
      if ((s.overflow==='hidden'||s.overflowY==='hidden') && e.scrollHeight > e.clientHeight + 3 && !(s.webkitLineClamp&&s.webkitLineClamp!=='none') && e.clientHeight>0 && e.clientHeight < 80) out.push(['글 잘림(세로)', path(e), txt(e)+' ['+e.scrollHeight+'>'+e.clientHeight+']']);
      var par = e.parentElement; if (par) { var pr = par.getBoundingClientRect(); if ((r.right > pr.right + 2.5 || r.left < pr.left - 2.5) && getComputedStyle(par).overflow==='visible' && !scrollX(e) && s.position==='static' && r.width>6 && pr.width>6 && /^(B|SPAN|SMALL|P|DIV|I|STRONG)$/.test(e.tagName) && !/inline/.test(getComputedStyle(par).display)===true) out.push(['부모 칸 넘침', path(e), txt(e)+' ['+Math.round(r.width)+'>'+Math.round(pr.width)+']']); }
      if (parseFloat(s.fontSize) > 0 && parseFloat(s.fontSize) < 10.5) out.push(['글자 너무 작음', path(e), txt(e)+' ['+s.fontSize+']']);
    }
    if (e.tagName==='IMG' && e.complete && e.naturalWidth===0) out.push(['그림 깨짐', path(e), e.getAttribute('src')||'']);
    if (e.tagName==='IMG' && e.naturalWidth>0 && s.objectFit==='fill') { var a1=e.naturalWidth/e.naturalHeight, a2=r.width/r.height; if (Math.abs(a1-a2)/a1 > 0.08) out.push(['그림 찌그러짐', path(e), Math.round(a1*100)/100+' vs '+Math.round(a2*100)/100]); }
    var isBtn = e.tagName==='BUTTON' || (e.tagName==='A'&&/btn|chip|pill/.test(e.className||'')) ;
    if (isBtn) {
      if (r.height < 30 && r.width < 200 && txt(e)) out.push(['누르는 칸 작음', path(e), txt(e)+' ['+Math.round(r.width)+'x'+Math.round(r.height)+']']);
      var kids = e.childNodes, onlyText = kids.length===1 && kids[0].nodeType===3;
      if (onlyText && txt(e)) { var rg=document.createRange(); rg.selectNodeContents(e); var tr=rg.getBoundingClientRect(); if (tr.width>0) { var gl=tr.left-r.left, gr=r.right-tr.right, gt=tr.top-r.top, gb=r.bottom-tr.bottom;
        if ((s.textAlign==='center'||s.justifyContent==='center') && Math.abs(gl-gr) > 3) out.push(['단추 글 좌우 가운데 아님', path(e), txt(e)+' [왼'+Math.round(gl)+' 오'+Math.round(gr)+']']);
        if (Math.abs(gt-gb) > 3.5 && r.height < 70 && !e.closest('#tabs,#ds-tabs')) out.push(['단추 글 위아래 가운데 아님', path(e), txt(e)+' [위'+Math.round(gt)+' 아래'+Math.round(gb)+']']);
        if (gl < 3 || gr < 3) out.push(['단추 글이 테두리에 붙음', path(e), txt(e)+' [왼'+Math.round(gl)+' 오'+Math.round(gr)+']']); } }
    }
    if (/(^|\s)(card|sheet|modal|gl-wg|h4-pan|h4-f)(\s|$)/.test(String(e.className&&e.className.baseVal===undefined?e.className:''))) { var pl=parseFloat(s.paddingLeft), prr=parseFloat(s.paddingRight); if (Math.abs(pl-prr) > 1) out.push(['카드 좌우 여백 다름', path(e), '왼'+pl+' 오'+prr]);
      var kidsE=[].filter.call(e.children,vis); kidsE.forEach(function(k){ var kr=k.getBoundingClientRect(); if (kr.right > r.right + 1.5 && getComputedStyle(k).position==='static' && s.overflow==='visible') out.push(['카드 밖으로 나감', path(k), txt(k)+' [+'+Math.round(kr.right-r.right)+']']); }); }
  }
  /* 형제 칸 높이 · 간격: 격자(grid) 안 칸들의 높이가 같은 줄에서 다르면 */
  document.querySelectorAll('.quick,.sk-g4,.h4-ps,.h4-fams,.gl-grid,.tt-grid,.fw-g,.g4,.g2,.two').forEach(function(g){ if(!vis(g)) return; var rows={}; [].forEach.call(g.children,function(k){ if(!vis(k)) return; var kr=k.getBoundingClientRect(); var key=Math.round(kr.top); (rows[key]=rows[key]||[]).push(kr); });
    Object.keys(rows).forEach(function(k){ var L=rows[k]; if(L.length<2) return; var hs=L.map(function(x){return Math.round(x.height);}); if (Math.max.apply(0,hs)-Math.min.apply(0,hs) > 2) out.push(['같은 줄 칸 높이 다름', path(g), hs.join(',')]);
      var gaps=[]; L.sort(function(a,b){return a.left-b.left;}); for(var j=1;j<L.length;j++) gaps.push(Math.round(L[j].left-L[j-1].right)); if (gaps.length>1 && Math.max.apply(0,gaps)-Math.min.apply(0,gaps) > 2) out.push(['칸 사이 간격 다름', path(g), gaps.join(',')]); }); });
  var body = (top||document.body).innerText || '';
  STALE.forEach(function(w){ var i=body.indexOf(w); if(i>=0) out.push(['옛말·닫은 기능', w, body.slice(Math.max(0,i-18), i+w.length+18).replace(/\s+/g,' ')]); });
  return out;
}
"""
F = {}
def rec(svc, state, items):
    for t, where, info in items:
        key = (svc, t, where, info if t == '옛말·닫은 기능' else re.sub(r'\d+', '#', info)[:60])
        F.setdefault(key, {'states': set(), 'info': info})['states'].add(state)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=R.CHROME, args=['--no-sandbox'])
    for svc in SV:
        c = b.new_context(viewport={'width': W, 'height': 874 if W < 700 else 900}, device_scale_factor=1, locale='ko-KR', service_workers='block')
        c.add_init_script(R.INIT + '\ntry { localStorage.setItem("ds-a2hs-re:galog.kr", "1"); localStorage.setItem("ds.help.intro", "1"); } catch (e) {}')
        c.route('**/*', R.handler); pg = c.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)[:160])); pg.on('dialog', lambda d: d.dismiss())
        pg.goto(URL[svc], wait_until='commit'); pg.wait_for_timeout(4500); R.clean(pg)
        if svc == 'baby' and pg.evaluate("!!document.querySelector('[data-newkid=baby]')"):
            pg.click('[data-newkid=baby]'); pg.wait_for_timeout(300); pg.fill('#fName', '(예시) 봄이'); pg.fill('#fBirth', '2026-08-01'); pg.click('[data-savekid]'); pg.wait_for_timeout(900)
        home = pg.url
        for _ in range(8):
            if pg.evaluate("() => document.querySelectorAll('#tabs > button, #ds-tabs > button').length"): break
            pg.wait_for_timeout(800)
        tabs = pg.evaluate("() => [].slice.call(document.querySelectorAll('#tabs > button, #ds-tabs > button')).filter(function (x) { return x.getBoundingClientRect().width > 2; }).map(function (x) { return (x.textContent || '').trim(); }).filter(function (t) { return t && t !== '+' && t !== '＋' && t !== '입력'; })") or ['']
        for tb in tabs:
            def goto_tab():
                pg.evaluate("l => { try { closeSheet(); } catch (e) {} try { closeModal(); } catch (e) {} document.querySelectorAll('#gr-pick,.modal-backdrop,.sheet-backdrop').forEach(function (x) { x.remove(); }); var b = [].slice.call(document.querySelectorAll('#tabs > button, #ds-tabs > button')).filter(function (x) { return (x.textContent || '').trim() === l; })[0]; b && b.click(); window.scrollTo(0, 0); }", tb)
                pg.wait_for_timeout(700)
            goto_tab(); pg.wait_for_timeout(900)
            rec(svc, tb, pg.evaluate(CHECK, STALE))
            n = pg.evaluate("() => { var L = [].slice.call(document.querySelectorAll('#view button, #view [role=button], .quick button, .h4 button, #spbar button, header button, .gr-plus')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && !e.disabled; }); window.__AU = L; return L.length; }")
            for i in range(min(n, MAXC)):
                try:
                    lab = pg.evaluate("i => { var L = [].slice.call(document.querySelectorAll('#view button, #view [role=button], .quick button, .h4 button, #spbar button, header button, .gr-plus')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && !e.disabled; }); var e = L[i]; if (!e) return null; var t = (e.getAttribute('aria-label') || e.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 24); if (/로그아웃|탈퇴|삭제|지우|내려받|인스타|공유|인쇄|PDF/.test(t)) return '~skip'; e.scrollIntoView({ block: 'center' }); e.click(); return t; }", i)
                    if not lab or lab == '~skip': continue
                    pg.wait_for_timeout(420)
                    if pg.url.split('#')[0].split('?')[0] != home.split('#')[0].split('?')[0]:
                        pg.goto(home, wait_until='commit'); pg.wait_for_timeout(3200); R.clean(pg); goto_tab(); continue
                    rec(svc, tb + ' › ' + lab, pg.evaluate(CHECK, STALE))
                    goto_tab()
                except Exception as ex:
                    try: pg.goto(home, wait_until='commit'); pg.wait_for_timeout(3200); R.clean(pg); goto_tab()
                    except Exception: pass
        for e in set(errs): rec(svc, '-', [['스크립트 오류', '-', e]])
        c.close()
    b.close()
out = [{'svc': k[0], 'type': k[1], 'where': k[2], 'info': v['info'], 'n': len(v['states']), 'states': sorted(v['states'])[:4]} for k, v in F.items()]
pathlib.Path('/tmp/audit').mkdir(exist_ok=True)
json.dump(out, open('/tmp/audit/r-%d-%s.json' % (W, '_'.join(SV)), 'w'), ensure_ascii=False, indent=0)
print(W, SV, len(out))
