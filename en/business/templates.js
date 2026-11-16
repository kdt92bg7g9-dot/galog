/**/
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
    name: '직접 만들기', desc: '빈 상태로 시작해서 항목을 직접 추가합니다',
    cats: [['revenue', 'Sales'], ['cogs', '원가'], ['expense', '운영비', 'fixed']]
  }
};

/**/
window.BIZ_TEMPLATE_ITEMS = {
  cafe: [['원두', 'kg', 3, 30], ['우유', 'L', 10, 7], ['시럽', '병', 3, 365], ['파우더·토핑', 'kg', 2, 180], ['컵', '개', 200, null], ['디저트 재료', 'kg', 2, 14]],
  restaurant: [['육류', 'kg', 5, 5], ['해산물', 'kg', 3, 3], ['채소·과일', 'kg', 5, 5], ['쌀·곡물', 'kg', 10, 180], ['소스·양념', '통', 3, 90], ['주류·음료', '병', 12, 365], ['포장용기', '개', 100, null]]
};
