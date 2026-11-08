#!/usr/bin/env python3
"""멱등 SQL 여러 개를 순서대로 이어 붙여 한 번에 실행할 수 있는 묶음 파일을 만듭니다 (대표님이 SQL Editor 에 한 번만 붙여 넣도록)."""
import os
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))+'/sql/'
B={
 'BUNDLE-A-business.sql':('Business 저장소 전체(1010→1016)','Business 화면의 「데이터 저장소를 준비하고 있습니다」를 해결합니다. 실행 순서가 중요해서 아래 순서대로 이어 붙였습니다.',['1010-business-service.sql','1011-business-core.sql','1012-service-labels-final.sql','1013-business-inventory.sql','1014-business-ops.sql','1015-business-members.sql','1016-business-bills.sql']),
 'BUNDLE-B-workout.sql':('Workout 저장소 전체(1017→1019, 1021→1023)','Workout 화면의 「저장소를 준비하는 중입니다」와 몸 분석·흐름·직접 만든 종목을 해결합니다. 멤버십 개편(1020)은 포함하지 않습니다(따로 실행). ※ 1018 은 1019 실행 후에는 다시 실행하지 마세요.',['1017-workout-core.sql','1018-workout-community.sql','1019-workout-ranking.sql','1021-workout-body.sql','1022-workout-flows.sql','1023-workout-custom-sports.sql']),
}
for fn,(t,d,fs) in B.items():
    out=f'-- ============================================================\n-- [묶음] {t}\n--   {d}\n--   실행 위치: Supabase SQL Editor → 전체 붙여넣기 → Run (이미 실행된 부분이 있어도 안전한 파일들만 이어 붙였습니다)\n--   포함: '+', '.join(fs)+'\n--   자동 생성: scripts/build-sql-bundles.py (개별 파일을 고치면 다시 생성)\n-- ============================================================\n\n'
    for f in fs:
        out+=f'\n-- >>>>>>>>>> {f} <<<<<<<<<<\n'+open(R+f,encoding='utf-8').read().rstrip()+'\n'
    open(R+fn,'w',encoding='utf-8').write(out); print(fn,len(out))
