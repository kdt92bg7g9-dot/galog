#!/usr/bin/env python3
"""Pet/CV 의 기존 CSS 에서 '밝은 하드코딩 색' 규칙을 찾아 어두운 모드용 덮어쓰기 규칙을 만들어
   datasmith-unify.css 의 GENERATED 구간에 넣습니다. (서비스 CSS 가 바뀌면 다시 실행)
   사용: python3 scripts/gen-unify-dark.py"""
import re,sys,os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def rd(p): return open(os.path.join(R,p),encoding='utf-8').read()
JS={'pet':['datasmith-pet/js/health.js','datasmith-pet/js/intake.js','datasmith-pet/js/bulk.js','datasmith-pet/js/walkfriends.js','datasmith-pet/js/walkmulti.js','datasmith-pet/js/walkparty.js','datasmith-pet/js/walkgps.js','datasmith-pet/js/behavior.js','datasmith-pet/js/aftercare.js','datasmith-pet/js/notify.js','datasmith-pet/js/app.js'],'cv':['datasmith-cv/cv-ui.js']}
SRC={'pet':['datasmith-pet/assets/css/styles.css','datasmith-pet/assets/css/premium.css','datasmith-pet/assets/css/unify.css','datasmith-pet/assets/css/mobile-drawer.css'],
     'cv':['datasmith-cv/index.html','datasmith-cv/cv-responsive.css','datasmith-cv/premium.css']}
def hexrgb(h):
    h=h.lstrip('#')
    if len(h)==3: h=''.join(c*2 for c in h)
    return tuple(int(h[i:i+2],16) for i in (0,2,4))
def lum(c): r,g,b=[x/255 for x in c]; return .2126*r+.7152*g+.0722*b
HEX=r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b'
def mapcolor(prop,val):
    out=[]
    def rep(m):
        t=m.group(0)
        if t.lower()=='white': c=(255,255,255)
        else: c=hexrgb(t)
        L=lum(c); sat=max(c)-min(c)
        if prop=='bg':
            if L>=.965: return 'var(--u-surf)'
            if L>=.80 and sat<60: return 'var(--u-bg)'
            if L>=.80: return 'var(--u-soft)'
            return t
        if prop=='fg':
            if L<=.30: return 'var(--u-ink)'
            if L<=.55 and sat<60: return 'var(--u-mid)'
            return t
        if prop=='bd':
            if L>=.70: return 'var(--u-hair2)'
            return t
    def rgba(m):
        r,g,b=int(m.group(1)),int(m.group(2)),int(m.group(3));L=lum((r,g,b));sat=max(r,g,b)-min(r,g,b)
        if prop=='bg' and L>=.80 and sat<60: return 'var(--u-bg)' if L<.965 else 'var(--u-surf)'
        return m.group(0)
    val=re.sub(r'rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*[\d.]+\s*)?\)',rgba,val)
    return re.sub(HEX+r'|\bwhite\b',rep,val)
def process(files):
    files=list(files)
    css=''
    for f in files:
        t=rd(f)
        if f.endswith('.html'): t='\n'.join(re.findall(r'<style[^>]*>(.*?)</style>',t,re.S))
        if f.endswith('.js'): t='\n'.join(re.findall(r"'((?:[.#][^'{}\n]*)\{[^'{}\n]*\})'",t))
        css+=t+'\n'
    css=re.sub(r'/\*.*?\*/','',css,flags=re.S)
    rules=[];seen=set()
    for m in re.finditer(r'([^{}@;]+)\{([^{}]*)\}',css):
        sel=m.group(1).strip();body=m.group(2)
        if not sel or sel.startswith('@') or re.match(r'^(from|to|\d+%)',sel): continue
        decls=[]
        for d in body.split(';'):
            if ':' not in d: continue
            p,v=d.split(':',1);p=p.strip().lower();v=v.strip()
            if re.search(r'gradient|url\(',v) : continue
            if p in('background','background-color'): n=mapcolor('bg',v)
            elif p=='color': n=mapcolor('fg',v)
            elif p in('border','border-top','border-bottom','border-left','border-right','border-color','outline'): n=mapcolor('bd',v)
            else: continue
            if n!=v and 'var(' in n: decls.append(f'{p}:{n}')
        if not decls: continue
        key=(sel,tuple(decls))
        if key in seen: continue
        seen.add(key);rules.append((sel,decls))
    return rules
def pref(svc,sel):
    parts=[s.strip() for s in sel.split(',') if s.strip()]
    ok=[]
    for s in parts:
        if re.search(r'(^|\s)(html|body|:root)\b',s) and False: continue
        if s.startswith(('html','body',':root')): continue
        ok.append(f'html[data-ds-service="{svc}"] {s}')
    return ','.join(ok)
out=['/* >>> GENERATED (scripts/gen-unify-dark.py) — 어두운 모드에서 남는 밝은 하드코딩 색을 통일 토큰으로 */','@media (prefers-color-scheme:dark){']
for svc,files in SRC.items():
    for sel,decls in process(files+JS.get(svc,[])):
        p=pref(svc,sel)
        if p: out.append(f'{p}{{{";".join(decls)}}}')
out+=['}','/* <<< GENERATED */','']
gen='\n'.join(out)
P=os.path.join(R,'datasmith-unify.css');s=open(P,encoding='utf-8').read()
s=re.sub(r'/\* >>> GENERATED.*?/\* <<< GENERATED \*/\n?','',s,flags=re.S).rstrip('\n')+'\n\n'+gen
open(P,'w',encoding='utf-8').write(s);print('rules',len(out)-4,'bytes',len(gen))
