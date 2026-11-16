/**/
const VAX_CARE = {
  rabies: {
    observeH: 48, walkFreeH: 24, bathDays: 7, contactDays: 3,
    foods: ['처음 먹는 단백질', '고지방 간식', '생식·생고기'],
    actions: ['접종 당일은 10분 이내 배변 산책만', '목욕·미용은 7일 뒤', '주사 부위를 만지거나 문지르지 않기'],
    watch: ['주사 부위 부종·발적', '미열 (39.5℃ 이상)', '식욕 저하', '무기력'],
    emergency: ['얼굴·눈 주변 부종', '호흡 곤란', '전신 두드러기', '구토 3회 이상'],
    note: '접종 후 30분은 병원 근처에서 상태를 지켜보는 게 좋습니다.'
  },
  dhpp: {
    observeH: 48, walkFreeH: 24, bathDays: 7, contactDays: 3,
    foods: ['새 간식', '유제품', '고지방 간식'],
    actions: ['2~3일은 격한 운동 자제', '목욕은 7일 뒤', '사료는 평소 양의 80%부터'],
    watch: ['미열', '식욕 저하', '주사 부위 통증', '활동량 감소'],
    emergency: ['얼굴 부종', '반복 구토', '심한 무기력'],
    note: '2~3일 정도 조용한 건 흔한 반응입니다. 48시간이 지나도 계속되면 병원에 문의하시길 바랍니다.'
  },
  kennel: {
    observeH: 72, walkFreeH: 24, bathDays: 3, contactDays: 7,
    foods: ['새 간식', '고지방 간식'],
    actions: ['다른 개와의 접촉 5~7일 자제', '유치원·놀이터·카페 방문 미루기', '재채기·콧물 관찰'],
    watch: ['재채기', '콧물', '가벼운 기침', '식욕 저하'],
    emergency: ['고열', '호흡 곤란', '누런 콧물'],
    note: '비강 백신은 접종 후 5~7일간 백신 균주가 나올 수 있어서 다른 강아지에게 옮길 수 있습니다.'
  },
  lepto: {
    observeH: 48, walkFreeH: 24, bathDays: 3, contactDays: 3,
    foods: ['새 간식', '고지방 간식'],
    actions: ['24시간 격한 운동 자제', '물놀이·계곡 방문 미루기'],
    watch: ['미열', '식욕 저하', '주사 부위 통증'],
    emergency: ['반복 구토', '얼굴 부종', '호흡 곤란'],
    note: '렙토스피라는 야외·물놀이가 잦은 아이에게 권합니다.'
  },
  heartworm: {
    observeH: 24, walkFreeH: 0, bathDays: 0, contactDays: 0,
    foods: ['새 간식'],
    actions: ['투약 후 2시간은 지켜보기', '구토·침 흘림 확인'],
    watch: ['구토', '침 흘림', '식욕 저하', '주사 부위 반응'],
    emergency: ['반복 구토', '심한 무기력', '경련'],
    note: '백신이 아니라 구충제입니다. 한 달에 한 번 주기를 지켜 주시길 바랍니다.'
  },
  fvrcp: {
    observeH: 48, walkFreeH: 0, bathDays: 7, contactDays: 3,
    foods: ['새 사료', '유제품', '참치 통조림'],
    actions: ['실외 활동 48시간 자제', '목욕은 7일 뒤', '조용한 공간에서 휴식'],
    watch: ['미열', '식욕 저하', '주사 부위 통증', '숨는 행동 증가'],
    emergency: ['얼굴 부종', '호흡 곤란', '반복 구토'],
    note: '고양이는 접종 후 자꾸 숨을 수 있습니다. 억지로 꺼내지 마시길 바랍니다.'
  },
  felv: {
    observeH: 72, walkFreeH: 0, bathDays: 7, contactDays: 7,
    foods: ['새 사료', '유제품'],
    actions: ['다묘·실외 접촉 7일 자제', '주사 부위 3주 관찰'],
    watch: ['주사 부위 혹', '미열', '식욕 저하'],
    emergency: ['주사 부위가 3주 이상 커짐', '호흡 곤란'],
    note: '주사 부위에 혹이 생기면 크기 변화를 3주간 확인하고 병원에 알리시길 바랍니다.'
  },
  default: {
    observeH: 48, walkFreeH: 24, bathDays: 7, contactDays: 3,
    foods: ['처음 먹는 단백질', '고지방 간식', '생식'],
    actions: ['24시간 격한 운동 자제', '목욕은 7일 뒤', '평소 사료를 소량씩'],
    watch: ['미열', '식욕 저하', '주사 부위 반응', '활동량 변화'],
    emergency: ['얼굴 부종', '호흡 곤란', '반복 구토'],
    note: '접종 후 48시간은 평소보다 조용히 지켜봐 주시길 바랍니다.'
  }
};

const VAX_CARE_LABEL = { rabies: '광견병', dhpp: '종합백신', kennel: '켄넬코프', lepto: '렙토스피라', heartworm: '심장사상충', fvrcp: 'FVRCP', felv: 'FeLV' };

function careKeyFor(vax) {
  if (VAX_CARE[vax.key]) return vax.key;
  const n = (vax.name || '');
  if (/\uad11\uacac/.test(n)) return 'rabies';
  if (/\ucf04\ub12c|\uae30\uad00\uc9c0/.test(n)) return 'kennel';
  if (/\ub819\ud1a0/.test(n)) return 'lepto';
  if (/\uc2ec\uc7a5/.test(n)) return 'heartworm';
  if (/\ubc31\ud608\ubcd1|FeLV/i.test(n)) return 'felv';
  if (/FVRCP/i.test(n)) return 'fvrcp';
  if (/\uc885\ud569|DHP/i.test(n)) return 'dhpp';
  return 'default';
}

function foodVerdict(l) {
  const ing = `${l.ingredients || ''} ${l.name || ''}`;
  let an = null;
  try { an = analyzeIngredients(ing); } catch (e) {}
  if (an && an.pct >= 40 && an.hits.length) {
    return { v: 'risk', why: `등록된 알러지 성분(${an.hits[0].label})이 들어 있습니다. 접종 후에는 반응을 구분하기 어려우니 먹이지 마시길 바랍니다.` };
  }
  if (/\uc0dd\uace0\uae30|\uc0dd\uc2dd|\uc721\ud68c|\ub0a0\uac83/.test(ing)) return { v: 'risk', why: '생식·생고기는 면역 반응 중에 세균 감염 위험이 커질 수 있습니다.' };
  if (/\uce58\uc988|\ubc84\ud130|\uc6b0\uc720|\uc720\uccad|\ud06c\ub9bc|\uc694\uac70\ud2b8/.test(ing)) return { v: 'caution', why: '유제품은 접종 후 일시적으로 속이 불편해질 수 있습니다.' };
  if (/\uc0bc\uacb9|\ubca0\uc774\ucee8|\uc18c\uc2dc\uc9c0|\ud584|\uc721\ud3ec|\ud280\uae40|\uace0\uc9c0\ubc29/.test(ing)) return { v: 'caution', why: '고지방·가공육은 구토·설사가 나면 접종 반응과 구분하기 어렵습니다.' };
  if (l.type === '간식') return { v: 'caution', why: '접종 당일 간식은 소량만. 처음 먹는 간식은 반응 구분을 위해 미루시길 바랍니다.' };
  if (l.type === '사료') return { v: 'safe', why: '평소 먹던 사료는 그대로 줘도 됩니다. 다만 평소 양의 80%부터 시작하시길 바랍니다.' };
  if (l.type === '영양제' || l.type === '약') return { v: 'safe', why: '먹고 있는 영양제·약은 수의사 안내대로 이어가시길 바랍니다.' };
  return { v: 'safe', why: '기록된 성분에서 주의할 만한 게 없습니다.' };
}

function walkVerdict(w, care, startMs) {
  const h = (new Date(w.start).getTime() - startMs) / 36e5;
  const contact = /\ub180\uc774\ud130|\uc720\uce58\uc6d0|\uce74\ud398|\ud6c8\ub828|\uacf5\uc6d0/.test(w.place || '');
  if (h < 0) return { v: 'safe', why: '접종 전 활동입니다.' };
  if (h < care.walkFreeH && (w.distanceKm >= 2 || w.durationMin >= 30)) {
    return { v: 'risk', why: `접종 후 ${Math.max(0, Math.round(h))}시간 — 격한 산책은 주사 부위에 무리가 가고 체온이 오를 수 있습니다.` };
  }
  if (h < care.walkFreeH && w.durationMin > 15) {
    return { v: 'caution', why: '10~15분 안쪽의 짧은 배변 산책을 권합니다.' };
  }
  if (contact && h < care.contactDays * 24) {
    return { v: 'caution', why: `다른 동물과의 접촉은 접종 후 ${care.contactDays}일간 피하는 게 좋습니다.` };
  }
  if (w.durationMin <= 15) return { v: 'safe', why: '짧은 배변 산책은 오히려 도움이 됩니다.' };
  return { v: 'safe', why: '지켜보는 기간이 지난 활동입니다.' };
}

function aftercareReport(vax) {
  const key = careKeyFor(vax);
  const care = VAX_CARE[key] || VAX_CARE.default;
  const start = dparse(vax.date);
  const startMs = start.getTime();
  const hoursSince = Math.max(0, (Date.now() - startMs) / 36e5);
  const end = startMs + care.observeH * 36e5;

  const logs = (S.logs || []).filter(l => {
    const t = new Date(l.ts).getTime();
    return t >= startMs && t <= end;
  }).map(l => Object.assign({}, l, { verdict: foodVerdict(l) }));

  const walks = (S.walks || []).filter(w => {
    const t = new Date(w.start).getTime();
    return t >= startMs && t <= end;
  }).map(w => Object.assign({}, w, { verdict: walkVerdict(w, care, startMs) }));

  const riskyFood = logs.filter(l => l.verdict.v === 'risk').length;
  const riskyWalk = walks.filter(w => w.verdict.v === 'risk').length;

  let phase, headline, tone;
  if (hoursSince < 24) {
    phase = 'D+0 · 접종 당일';
    tone = 'a';
    headline = `${care.walkFreeH}시간은 격한 산책을 피하고 10분 이내 배변 산책만 하시길 바랍니다.`;
  } else if (hoursSince < care.observeH) {
    phase = `D+1 · ${Math.floor(hoursSince)}시간 경과`;
    tone = 'a';
    headline = '아직 지켜보는 기간입니다. 사료는 조금씩, 새 음식은 미뤄 주시길 바랍니다.';
  } else if (hoursSince < 24 * 7) {
    phase = `D+${Math.floor(hoursSince / 24)} · 관찰 종료`;
    tone = 'g';
    headline = '중요한 관찰 기간은 지났습니다. 목욕·접촉만 조금 더 조심해 주시길 바랍니다.';
  } else {
    phase = `D+${Math.floor(hoursSince / 24)} · 지난 접종`;
    tone = 'n';
    headline = '지난 접종 기록입니다. 그때 기록으로 위험했던 점을 돌아볼 수 있습니다.';
  }
  if (riskyFood || riskyWalk) {
    tone = 'r';
    headline = `접종 후 기록에서 주의할 기록이 ${riskyFood + riskyWalk}건 있습니다. 아래 결과를 확인해 보시길 바랍니다.`;
  }

  return { vax, key, care, hoursSince, phase, headline, tone, logs, walks, riskyFood, riskyWalk };
}

/* ---------- UI ---------- */
function aftercareModal(id) {
  const v = (S.vax || []).find(x => x.id === id);
  if (!v) return;
  const r = aftercareReport(v);
  const tagFor = vd => vd === 'risk' ? '<span class="tag r">위험</span>' : vd === 'caution' ? '<span class="tag a">주의</span>' : '<span class="tag g">안전</span>';

  openModal(`
    <div class="m-head">
      <div>
        <div class="row" style="gap:6px;margin-bottom:4px">
          <span class="tag ${r.tone === 'r' ? 'r' : r.tone === 'a' ? 'a' : 'g'}">${esc(r.phase)}</span>
          <span class="tag line">${esc(VAX_CARE_LABEL[r.key] || v.name)}</span>
        </div>
        <h3>접종 후 케어 가이드</h3>
        <div class="s">${fmtLong(v.date)} 접종 · ${esc(v.hospital || '병원 미입력')}</div>
      </div>
      <button class="icon-btn x" data-act="close-modal">✕</button>
    </div>
    <div class="m-body">
      <div class="alert ${r.tone === 'n' ? 'g' : r.tone}" style="margin-bottom:14px">
        <span class="ai">${r.tone === 'r' ? '▲' : 'i'}</span>
        <div>${esc(r.headline)}</div>
      </div>

      <div class="care3">
        <div class="care3-c"><div class="care3-t">산책 · 활동</div>
          <div class="care3-v mono">${r.care.walkFreeH}h</div>
          <div class="care3-d">${r.care.walkFreeH ? '격한 산책 X · 배변 산책만' : '실외 활동 자제'}</div></div>
        <div class="care3-c"><div class="care3-t">급여</div>
          <div class="care3-v mono">80%</div>
          <div class="care3-d">평소 사료량부터 · 새 음식 X</div></div>
        <div class="care3-c"><div class="care3-t">목욕 · 접촉</div>
          <div class="care3-v mono">${r.care.bathDays}일</div>
          <div class="care3-d">목욕 X · 접촉 ${r.care.contactDays}일 자제</div></div>
      </div>

      <div class="sec-head" style="margin:22px 0 10px"><h2>오늘 먹인 것</h2><span class="rule"></span><span class="side">${r.logs.length}건</span></div>
      ${r.logs.length ? r.logs.map(l => `
        <div class="ac-row">
          <div class="ac-main">
            <div class="ac-nm">${esc(l.name)} ${tagFor(l.verdict.v)}</div>
            <div class="ac-why">${esc(l.verdict.why)}</div>
          </div>
          <div class="mono ac-amt">${l.amount}${esc(l.unit)}</div>
        </div>`).join('') : `<div class="tiny" style="color:var(--ink-3);padding:8px 0">이 기간에 기록된 급여가 없습니다. 아래 기준을 참고하시길 바랍니다.</div>`}

      <div class="sec-head" style="margin:20px 0 10px"><h2>오늘 산책한 기록</h2><span class="rule"></span><span class="side">${r.walks.length}건</span></div>
      ${r.walks.length ? r.walks.map(w => `
        <div class="ac-row">
          <div class="ac-main">
            <div class="ac-nm">${esc(w.place || '산책')} ${tagFor(w.verdict.v)}</div>
            <div class="ac-why">${esc(w.verdict.why)}</div>
          </div>
          <div class="mono ac-amt">${w.distanceKm}km<br><span style="font-size:9px;color:var(--ink-4)">${w.durationMin}분</span></div>
        </div>`).join('') : `<div class="tiny" style="color:var(--ink-3);padding:8px 0">이 기간에 기록된 산책이 없습니다.</div>`}

      <div class="sec-head" style="margin:20px 0 10px"><h2>피해야 할 것</h2><span class="rule"></span></div>
      <div class="chip-wrap">
        ${r.care.foods.map(f => `<span class="tag a">${esc(f)}</span>`).join('')}
        ${r.care.actions.map(a => `<span class="tag n">${esc(a)}</span>`).join('')}
      </div>

      <div class="care-split">
        <div>
          <div class="eyebrow" style="margin-bottom:6px">관찰 항목</div>
          ${r.care.watch.map(x => `<div class="mini-row"><span class="k">${esc(x)}</span><span class="v" style="font-size:10px;color:var(--ink-4)">48h</span></div>`).join('')}
        </div>
        <div>
          <div class="eyebrow" style="margin-bottom:6px;color:var(--signal)">즉시 병원</div>
          ${r.care.emergency.map(x => `<div class="mini-row"><span class="k" style="color:var(--signal)">${esc(x)}</span></div>`).join('')}
        </div>
      </div>

      <div class="tiny" style="color:var(--ink-4);margin-top:14px;line-height:1.6">${esc(r.care.note)} 백신 종류나 아이 상태에 따라 다를 수 있으니 담당 수의사 안내를 먼저 따라 주시길 바랍니다.</div>
    </div>
    <div class="m-foot">
      <button class="btn btn-line" data-act="close-modal">닫기</button>
      <button class="btn btn-primary" style="flex:1" data-act="route" data-v="log">급여 기록 보기</button>
    </div>`, true);
}

function recentVaxStrip() {
  const list = (S.vax || []).filter(v => {
    const h = (Date.now() - dparse(v.date).getTime()) / 36e5;
    return h >= 0 && h < 24 * 7;
  }).sort((a, b) => dparse(b.date) - dparse(a.date));
  if (!list.length) return '';
  const v = list[0];
  const r = aftercareReport(v);
  return `<div class="card vz-care" style="margin-bottom:12px">
    <div class="card-pad" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:14px 18px">
      <span class="tag a">${esc(r.phase)}</span>
      <div style="flex:1;min-width:180px">
        <div style="font-size:13.5px;font-weight:600;letter-spacing:-.02em">${esc(v.name)} 접종 후 케어</div>
        <div class="tiny" style="color:var(--ink-3);margin-top:2px">${esc(r.headline)}</div>
      </div>
      <button class="btn btn-line btn-sm" data-act="aftercare" data-id="${v.id}">케어 보기</button>
    </div>
  </div>`;
}
