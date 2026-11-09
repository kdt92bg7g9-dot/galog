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

# ---- 앱 안 「샘플로 둘러보기」용 RPC(sql/1052-sample-data-rpc.sql) ----
# 위 서비스별 원본(asset/pet/cv/workout/business/cnc 의 삽입·정리 블록)을 그대로 문자열로 담은 함수 + 손으로 쓴 머리 부분(sample-rpc-head.sql).
# 원본 sql/demo/*.sql 을 고친 뒤 이 스크립트를 다시 실행하면 1052 도 함께 갱신됩니다.
def body(f):
    lines=rd(f).split('\n')
    i=0
    while i<len(lines) and (lines[i].startswith('--') or not lines[i].strip()): i+=1
    return '\n'.join(lines[i:]).rstrip()+'\n'
TAG='$ds_src$'
srcs=[]
for kind in ('seed','clear'):
    for n in order:
        b=body(n+('-cleanup' if kind=='clear' else '')+'.sql')
        assert TAG not in b and '$ds_fn$' not in b
        srcs.append("    when '%s_%s' then %s\n%s%s"%(kind,n,TAG,b,TAG))
src_fn=("-- 서비스별 원본 SQL(자동 생성 — sql/demo/<서비스>.sql, <서비스>-cleanup.sql 의 본문. 직접 고치지 마세요)\n"
        "create or replace function public._ds_sample_src(p_name text) returns text\nlanguage sql immutable set search_path = pg_catalog as $ds_fn$\n  select case p_name\n"
        + '\n'.join(srcs) + "\n    end\n$ds_fn$;\n")
head=rd('sample-rpc-head.sql')
marker='-- 설치된 스키마 이름 고르기'
i=head.index(marker)
out=head[:i]+src_fn+'\n'+head[i:]
open(os.path.join(D,'..','1052-sample-data-rpc.sql'),'w',encoding='utf8').write(out)
print('built 1052')
