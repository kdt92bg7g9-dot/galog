/**/
window.WK_REF = {
  checked: '2026-11-10',
  minAge: 19,
  activity: [
    { k: 'sed', label: '거의 안 움직입니다', desc: '주로 앉아서 지냅니다', f: 1.2 },
    { k: 'lig', label: '가벼운 활동', desc: '운동 주 1~3일', f: 1.375 },
    { k: 'mod', label: '보통 활동', desc: '운동 주 3~5일', f: 1.55 },
    { k: 'act', label: '활발한 활동', desc: '운동 주 6~7일', f: 1.725 },
    { k: 'vig', label: '매우 활발', desc: '하루 2번 운동·육체노동', f: 1.9 }
  ],
  goals: [
    { k: 'cut', label: '체중 줄이기', adj: -0.15, protein: [1.6, 2.2], note: '하루 약 15% 적게(주당 체중의 0.5% 안팎 감량 속도). 기초대사량 아래로는 내려가지 않습니다.' },
    { k: 'keep', label: '유지', adj: 0, protein: [1.2, 2.0], note: '하루 필요 에너지와 같게 먹습니다.' },
    { k: 'gain', label: '근육 늘리기', adj: 0.10, protein: [1.6, 2.0], note: '하루 약 10% 더 먹습니다. 근력운동과 함께해야 근육으로 갑니다.' }
  ],
  fatShare: 0.25,          /**/
  kcalPerG: { p: 4, f: 9, c: 4 }
};
