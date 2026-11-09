#!/usr/bin/env python3
"""체험용 가짜 데이터 통합 파일 생성: sql/demo/DEMO-ALL.sql, DEMO-CLEANUP.sql (+ 이름 변경 후용 *-RENAMED.sql)"""
import os
D=os.path.join(os.path.dirname(__file__),'..','sql','demo')
rd=lambda f:open(os.path.join(D,f),encoding='utf8').read()
order=['asset','pet','cv','workout','business','cnc']
MAP=[('livfolio','datasmith_asset'),('moapet','datasmith_pet'),('resume_archive','datasmith_cv')]
def ren(s):
    import re
    for a,b in MAP: s=re.sub(r'\b'+a+r'(?=\s*\.\s*[a-z_"])',b,s)
    return s
def build(kind):
    parts=[rd('00-header.sql')]
    for n in order: parts.append('\n-- ===== '+n+' =====\n'+rd(n+('-cleanup' if kind=='cleanup' else '')+'.sql'))
    return '\n'.join(parts)
for kind,name in [('all','DEMO-ALL'),('cleanup','DEMO-CLEANUP')]:
    s=build(kind)
    open(os.path.join(D,name+'.sql'),'w',encoding='utf8').write(s)
    open(os.path.join(D,name+'-RENAMED.sql'),'w',encoding='utf8').write('-- (스키마 이름 변경 1048 적용 후 환경용)\n'+ren(s))
print('built')
