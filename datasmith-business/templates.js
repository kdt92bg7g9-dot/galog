/* DATASMITH Business — 업종 템플릿 레지스트리
   새 업종을 추가하려면 아래 객체에 항목 하나만 더하면 화면의 선택 목록·가입 후 항목 생성에 자동 반영됩니다.
   kind: revenue(매출) · cogs(원가: 팔린 만큼 드는 재료·외주비) · expense(운영비)
   behavior: fixed(고정비: 매출과 무관) · variable(변동비: 매출에 따라 늘어남) — 손익분기점 계산에 쓰입니다.
   템플릿은 시작점일 뿐이며, 만든 뒤에는 「항목」 탭에서 자유롭게 추가·이름 변경·보관·삭제할 수 있습니다. */
window.BIZ_TEMPLATES = {
  cafe: {
    name: '카페', desc: '매장·배달 매출, 원두·유제품·디저트 원가, 임대료·인건비',
    cats: [
      ['revenue', '매장 매출'], ['revenue', '배달·포장 매출'], ['revenue', '원두·MD 판매'],
      ['cogs', '원두·커피 재료'], ['cogs', '우유·유제품'], ['cogs', '시럽·파우더·토핑'], ['cogs', '디저트·베이커리 원가'], ['cogs', '컵·포장재'],
      ['expense', '임대료', 'fixed'], ['expense', '인건비', 'fixed'], ['expense', '공과금(전기·수도·가스)', 'fixed'], ['expense', '장비 리스·감가', 'fixed'],
      ['expense', '배달 수수료', 'variable'], ['expense', '카드 수수료', 'variable'], ['expense', '보험료', 'fixed'], ['expense', '세금·사회보험', 'fixed'], ['expense', '수리·유지보수', 'variable'], ['expense', '소모품·비품', 'variable'], ['expense', '마케팅', 'variable'], ['expense', '기타 운영비', 'variable']
    ]
  },
  restaurant: {
    name: '식당', desc: '홀·배달 매출, 식자재·주류 원가, 임대료·인건비',
    cats: [
      ['revenue', '홀 매출'], ['revenue', '배달 매출'], ['revenue', '포장 매출'],
      ['cogs', '식자재(육류·해산물)'], ['cogs', '식자재(채소·곡물·기타)'], ['cogs', '주류·음료 원가'], ['cogs', '소스·양념'], ['cogs', '포장·일회용품'],
      ['expense', '임대료', 'fixed'], ['expense', '인건비', 'fixed'], ['expense', '공과금(전기·수도·가스)', 'fixed'], ['expense', '위생·청소', 'fixed'],
      ['expense', '배달 수수료', 'variable'], ['expense', '카드 수수료', 'variable'], ['expense', '보험료', 'fixed'], ['expense', '세금·사회보험', 'fixed'], ['expense', '수리·유지보수', 'variable'], ['expense', '소모품·비품', 'variable'], ['expense', '마케팅', 'variable'], ['expense', '기타 운영비', 'variable']
    ]
  },
  freelancer: {
    name: '프리랜서·1인 사업자', desc: '프로젝트·유지보수 수입, 외주비, 사무실·구독·장비비',
    cats: [
      ['revenue', '프로젝트 수입'], ['revenue', '정기·유지보수 수입'], ['revenue', '기타 수입'],
      ['cogs', '외주·협업 비용'], ['cogs', '프로젝트 직접비(소재·라이선스)'],
      ['expense', '사무공간·공유오피스', 'fixed'], ['expense', '소프트웨어 구독', 'fixed'], ['expense', '통신비', 'fixed'], ['expense', '장비·감가', 'fixed'], ['expense', '세금·사회보험', 'fixed'],
      ['expense', '교통·출장', 'variable'], ['expense', '세무·기장 비용', 'fixed'], ['expense', '교육·도서', 'variable'], ['expense', '접대비', 'variable'], ['expense', '마케팅·영업', 'variable'], ['expense', '기타 운영비', 'variable']
    ]
  },
  custom: {
    name: '직접 만들기', desc: '빈 상태에서 시작해 항목을 직접 추가합니다',
    cats: [['revenue', '매출'], ['cogs', '원가'], ['expense', '운영비', 'fixed']]
  }
};

/* 재고 추천 품목 — 템플릿 키별로 [이름, 단위, 안전재고, 기본 유통기한(일)]. 없으면 추천 버튼이 나타나지 않습니다. */
window.BIZ_TEMPLATE_ITEMS = {
  cafe: [['원두', 'kg', 3, 30], ['우유', 'L', 10, 7], ['시럽', '병', 3, 365], ['파우더·토핑', 'kg', 2, 180], ['컵', '개', 200, null], ['디저트 재료', 'kg', 2, 14]],
  restaurant: [['육류', 'kg', 5, 5], ['해산물', 'kg', 3, 3], ['채소·과일', 'kg', 5, 5], ['쌀·곡물', 'kg', 10, 180], ['소스·양념', '통', 3, 90], ['주류·음료', '병', 12, 365], ['포장용기', '개', 100, null]]
};
