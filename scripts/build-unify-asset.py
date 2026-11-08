#!/usr/bin/env python3
"""Asset 은 Next.js 가 <html> 속성을 다시 그려서 data-ds-service 가 사라집니다.
   그래서 같은 규칙을 속성 없이 쓰는 datasmith-unify-asset.css 를 만듭니다 (datasmith-unify.css 에서 자동 생성)."""
import os,re
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s=open(os.path.join(R,'datasmith-unify.css'),encoding='utf-8').read()
s=re.sub(r'/\* >>> GENERATED.*?/\* <<< GENERATED \*/\n?','',s,flags=re.S)
s=s.replace('html[data-ds-service="asset"]{','html:root{').replace('html[data-ds-service]{','html:root{')
s=s.replace('html[data-ds-service="asset"]','html').replace('html[data-ds-service]','html')
s=re.sub(r'^/\* =+\n   DATASMITH UNIFY v1','/* (자동 생성 — scripts/build-unify-asset.py) DATASMITH UNIFY v1 · Asset 용',s,count=1)
EXTRA = r"""
/* ── Asset 전용: Tailwind 로 구워진 남색(#0C1E36)을 대표색(하늘/블루)으로 ── */
html .bg-\[\#0C1E36\],html .bg-blue-700{background-color:var(--u-acc)}
html .bg-\[\#0C1E36\]\/5,html .bg-\[\#0C1E36\]\/\[0\.04\]{background-color:var(--u-soft2)}
html .bg-blue-700\/25{background-color:color-mix(in srgb,var(--u-acc) 25%,transparent)}
html .text-\[\#0C1E36\],html .text-blue-700{color:var(--u-acc)}
html .border-\[\#0C1E36\],html .border-blue-700{border-color:var(--u-acc)}
html .border-\[\#0C1E36\]\/15{border-color:color-mix(in srgb,var(--u-acc) 15%,transparent)}
html .ring-\[\#0C1E36\]{--tw-ring-color:var(--u-acc)}
html .focus\:border-\[\#0C1E36\]:focus{border-color:var(--u-acc)}
html .active\:bg-blue-700:active{background-color:var(--u-acc2)}
html .btn-primary:active{background:var(--u-acc2)}
"""
open(os.path.join(R,'datasmith-unify-asset.css'),'w',encoding='utf-8').write(s+EXTRA)
print(len(s))
