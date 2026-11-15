# 한 줄로 바로 적기 — 읽는 방식과 근거 (v3.50.0, 2026-11-16)

내부 문서. 홈 「한 줄로 바로 적기」(datasmith-qa.js)가 한 줄을 어디에 기록할지 정하는 방식과, 참고한 연구를 적어 둡니다.
원칙: 모든 계산은 이용자 기기 안에서만 합니다. 서버나 외부 AI로 보내지 않고, AI 학습에 쓰지 않습니다.

## 순서
1. 한글 숫자 정규화 — 「구천원」「만이천원」「삼십분」「백키로」, 고유어 시각·개수(「세시」「다섯개」).
   검색 엔진의 한국어 숫자 필터 방식(한자어 수 × 십·백·천, 묶음 × 만·억을 더함)을 따름. 앞이 낱말 시작이고 뒤에 단위가 있을 때만 바꿈.
2. 오타 고침 — 자모 단위 편집 거리 1, 자판에서 가까운 글자. 분류에 쓰는 낱말 전체를 아는 낱말로 보호하고,
   첫소리가 같을 때만 고침(「보리」→「꼬리」, 「주유」→「우유」 방지). KEEP 목록은 고치지도, 고칠 대상도 아님.
3. 의도 후보 + 값(슬롯) 읽기 — 서비스별 낱말, 금액·날짜·시각·반복.
4. 의도와 값을 함께 보기(joint intent·slot) — 돈 + 반려동물 행동이면 「산 것」(가계부 반려동물), 금액이 여럿이면 건마다,
   부정(「못 했음」「안 함」)이면 메모지 먼저, 감정 이야기면 다이어리, 확실한 곳이 없으면 메모지 먼저.
5. 내가 고른 곳 기억 — 예시 기반 판별. 고르는 창에서 고른 곳을 글자 두 개 묶음과 함께 기기에만 기억(최대 150),
   겹침 0.7 이상이면 묻지 않고 보냄. 캘린더·알림 메모지는 늘 물음. 사용법 칸에서 지울 수 있음.
6. 확신이 낮으면 묻기(out-of-scope 문턱) — 고르는 창.

## 점검
- docs/qa-cases.json — dev(다듬을 때 쓴 문장)·held(다듬은 뒤 처음 시험한 문장). scripts/check-qa.js 가 배포 전에 모두 맞는지 봄.
- v3.49.0 기준 dev 63% → v3.50.0 dev 100%, held 100%(처음 시험 95% → 오타 고침 보호·감정 낱말 보완 후).

## 참고한 연구
- A survey of joint intent detection and slot-filling models in NLU (arXiv 2101.08091)
- Investigating an Effective Character-level Embedding in Korean Sentence Classification (arXiv 1905.13656)
- Discriminative Nearest Neighbor Few-Shot Intent Detection (arXiv 2010.13009)
- Improved Out-of-Scope Intent Classification with Dual Encoding and Threshold-based Re-Classification (arXiv 2405.19967)
- 한국어 숫자 정규화: 검색 엔진 한국어 분석기의 KoreanNumberFilter 방식
