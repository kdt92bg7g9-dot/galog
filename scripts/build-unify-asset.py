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
EXTRA += r"""
/* ── Asset 다크 모드: 변수 + Tailwind 로 구워진 밝은 색을 통일 토큰으로 ── */
html[data-ds-theme="dark"]{--ink:var(--u-ink);--ink-2:var(--u-ink2);--ink-3:var(--u-mid);--ink-4:var(--u-mid2);--line:var(--u-hair);--line-strong:var(--u-hair2);--paper:var(--u-bg);--brand:var(--u-acc);--gain:#4CC38A;--loss:#E5697A;--hold:#E8B04B;color-scheme:dark}
html[data-ds-theme="dark"] body{background:var(--u-bg);color:var(--u-ink)}
html[data-ds-theme="dark"] .bg-white,html[data-ds-theme="dark"] .bg-white\/70,html[data-ds-theme="dark"] .bg-white\/80{background-color:var(--u-surf)}
html[data-ds-theme="dark"] .bg-slate-50,html[data-ds-theme="dark"] .bg-slate-100,html[data-ds-theme="dark"] .bg-\[\#F4F6F9\],html[data-ds-theme="dark"] .bg-\[\#F7F9FC\]{background-color:var(--u-bg)}
html[data-ds-theme="dark"] .bg-slate-200,html[data-ds-theme="dark"] .bg-slate-400{background-color:var(--u-hair2)}
html[data-ds-theme="dark"] .bg-blue-50,html[data-ds-theme="dark"] .bg-blue-50\/60{background-color:var(--u-soft)}
html[data-ds-theme="dark"] .bg-amber-50{background-color:rgba(232,176,75,.14)}
html[data-ds-theme="dark"] .bg-green-50{background-color:rgba(76,195,138,.14)}
html[data-ds-theme="dark"] .bg-red-50{background-color:rgba(229,105,122,.14)}
html[data-ds-theme="dark"] .bg-\[\#F4EEF9\]{background-color:rgba(199,155,224,.16)}
html[data-ds-theme="dark"] .border-slate-100,html[data-ds-theme="dark"] .border-slate-200{border-color:var(--u-hair)}
html[data-ds-theme="dark"] .border-slate-300,html[data-ds-theme="dark"] .border-slate-400{border-color:var(--u-hair2)}
html[data-ds-theme="dark"] .border-amber-200,html[data-ds-theme="dark"] .border-amber-300{border-color:rgba(232,176,75,.4)}
html[data-ds-theme="dark"] .border-green-100,html[data-ds-theme="dark"] .border-green-200,html[data-ds-theme="dark"] .border-green-300{border-color:rgba(76,195,138,.4)}
html[data-ds-theme="dark"] .border-red-200,html[data-ds-theme="dark"] .border-red-400{border-color:rgba(229,105,122,.45)}
html[data-ds-theme="dark"] .border-blue-200{border-color:var(--u-hair2)}
html[data-ds-theme="dark"] .text-slate-900,html[data-ds-theme="dark"] .text-slate-800,html[data-ds-theme="dark"] .text-slate-700,html[data-ds-theme="dark"] .text-\[\#0f172a\]{color:var(--u-ink)}
html[data-ds-theme="dark"] .text-slate-600,html[data-ds-theme="dark"] .text-slate-500{color:var(--u-mid)}
html[data-ds-theme="dark"] .text-slate-400,html[data-ds-theme="dark"] .text-slate-300{color:var(--u-mid2)}
html[data-ds-theme="dark"] .text-amber-700,html[data-ds-theme="dark"] .text-amber-800,html[data-ds-theme="dark"] .text-amber-900{color:#E8B04B}
html[data-ds-theme="dark"] .text-green-700,html[data-ds-theme="dark"] .text-green-800,html[data-ds-theme="dark"] .text-green-900{color:#4CC38A}
html[data-ds-theme="dark"] .text-red-500,html[data-ds-theme="dark"] .text-red-600,html[data-ds-theme="dark"] .text-red-700,html[data-ds-theme="dark"] .text-\[\#B5342A\]{color:#E5697A}
html[data-ds-theme="dark"] .text-blue-900,html[data-ds-theme="dark"] .text-blue-600{color:var(--u-acc)}
html[data-ds-theme="dark"] .text-\[\#7A3E9D\]{color:#C79BE0}
html[data-ds-theme="dark"] .bg-\[\#0C1E36\].text-white,html[data-ds-theme="dark"] .bg-blue-700.text-white,html[data-ds-theme="dark"] .bg-blue-600.text-white{color:var(--u-on)}
html[data-ds-theme="dark"] .hover\:bg-slate-50:hover,html[data-ds-theme="dark"] .active\:bg-slate-50:active,html[data-ds-theme="dark"] .active\:bg-slate-100:active{background-color:var(--u-soft2)}
html[data-ds-theme="dark"] .disabled\:bg-slate-100:disabled{background-color:var(--u-hair)}
"""
open(os.path.join(R,'datasmith-unify-asset.css'),'w',encoding='utf-8').write(s+EXTRA)
print(len(s))
