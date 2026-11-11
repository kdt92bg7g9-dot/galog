/* Pet 참고 기준값 — 분기마다 정기 점검(docs/PERIODIC-REVIEW.md)에서 이 파일만 확인·수정합니다.
   · 하루 권장 칼로리 = 휴식 에너지(RER = 70 × 체중kg^0.75) × 아래 계수 (건강한 성체 평균값, 참고용)
   · 출처: MSD 수의학 매뉴얼(Daily Maintenance Energy Requirements), AAHA 영양·체중관리 가이드라인(2021)
   · 중성화 직후 급여량을 더 크게 줄이라는 자료(Purina Institute: 약 30%)가 있어 안내 문구에만 씁니다. */
window.DS_PET_REF = {
  checked: '2026-11-10',
  source: 'MSD 수의학 매뉴얼 · AAHA 영양 가이드',
  kcal: { dog: { neutered: 1.6, intact: 1.8 }, cat: { neutered: 1.2, intact: 1.4 } },
  postNeuterCutMax: 30
};
