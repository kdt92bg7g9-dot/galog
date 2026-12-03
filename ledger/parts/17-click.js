  /* ---------- 내 계정 ---------- */
  function initial() { var n = ME.name || ME.email || '·'; return n.charAt(0).toUpperCase(); }
  function sheetAccount() {
    var mode = (window.DS_THEME && DS_THEME.get()) || 'dark';
    var I = { gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0', sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5', help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01', doc: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10' };
    var ic = function (d) { return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; };
    var row = function (href, d, t, sub) { return '<a class="ac-row" href="' + href + '">' + ic(d) + '<span style="flex:1;display:flex;flex-direction:column"><b>' + t + '</b>' + (sub ? '<span class="sub">' + sub + '</span>' : '') + '</span><span aria-hidden="true">›</span></a>'; };
    var seg = [['light', '밝게'], ['dark', '어둡게'], ['system', '기기대로']].map(function (m) { return '<button type="button" data-theme="' + m[0] + '"' + (mode === m[0] ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"') + '>' + m[1] + '</button>'; }).join('');
    openSheet('<div class="sh-h" style="align-items:flex-start"><span style="display:flex;gap:14px;align-items:center;min-width:0;flex:1"><span class="ac-av big">' + esc(initial()) + '</span><span style="display:flex;flex-direction:column;gap:3px;min-width:0"><b style="font-size:18px">' + esc(ME.name || '이름 없음') + '</b><span class="sub" style="overflow-wrap:anywhere">' + esc(ME.email) + '</span>' + (function () { try { var v = JSON.parse(sessionStorage.getItem('ds-is-super') || 'null'); return v && v.ok ? '<span class="tag" style="align-self:flex-start;color:var(--u-acc);background:var(--u-soft)">최고관리자</span>' : ''; } catch (e) { return ''; } })() + '</span></span>' + XB + '</div>'
      + '<div class="ac-list">' + row('/account.html', I.gear, '계정 설정', '이메일 · 글자 크기 · 백업 · 함께 쓰기') + (window.DS_GUIDE ? row('#ds-guide', I.help, '사용법', '처음 쓰는 법부터 단계별 안내') : '') + row('/account.html#pw-card', I.user, '비밀번호 바꾸기', '가록 로그인 비밀번호') + row('/account.html#notif', I.bell, '알림 설정', '받을 알림 선택')
      + (window.DS_EN_OPEN ? '<a class="ac-row" href="#" data-ds-lang-to="' + (window.DS_LANG === 'en' ? 'kr' : 'en') + '" data-ds-new="2026-11-25">' + ic(I.gear) + '<span style="flex:1;display:flex;flex-direction:column"><b>Language \u00b7 \uc5b8\uc5b4</b><span class="sub">' + (window.DS_LANG === 'en' ? 'English \u2192 \ud55c\uad6d\uc5b4' : '\ud55c\uad6d\uc5b4 \u2192 English') + '</span></span><span aria-hidden="true">›</span></a>' : '')   /* 2026-11-25 언어 바꾸기 */
      + row('/support.html', I.help, '문의하기', 'hello@galog.kr') + row('/policies/terms.html', I.doc, '이용약관') + row('/policies/privacy.html', I.doc, '개인정보 처리방침')
      + row('/account.html#wd-box', I.doc, '회원 탈퇴', '절차를 확인한 뒤 계정과 기록을 삭제합니다')
      + '</div><button type="button" class="btn" id="logoutBtn" style="background:var(--u-surf);color:var(--u-ink);border:1.5px solid var(--u-hair2);gap:8px">' + ic(I.out) + '로그아웃</button>', true);
  }

  window.DS_GUIDE_CLOSE = function () { try { closeSheet(); } catch (e) {} };
  /* ---------- 누르기 ---------- */
  function go(view) { S.view = view; render(); window.scrollTo(0, 0); }
  if (window.DS_QUICK) DS_QUICK.bind('semteo.quick.use', 'data-qu');
  /* 해야 할 일 팝업(2026-12-03 대표 「해야 할 일은 팝업으로 대신 띄우고, 닫더라도 한 번씩 보여줘 · 시간은 추천 · 지정해도 됨」):
     가족 홈 「전체」에서 챙길 일이 있으면 아래에서 올라오는 창으로. 닫으면 30분 뒤에 다시(5분은 글 쓰는 중에 자주 끼어들어 30분으로 정함) · 「오늘은 그만 보기」면 그날은 안 띄움.
     다른 창이 떠 있거나 글을 쓰는 중이면 건너뜀. 창을 열 뿐 기록을 바꾸지 않음 */
  var TODO_GAP = 30 * 60000;
  function todoPop(now) { try {
    if (S.view !== 'glance' || !S.glTodoN || S.glOpen || document.hidden || window.top !== window) return;
    if (!document.getElementById('gl-feedonly') || localStorage.getItem('ds.todo.pop.skip') === '1' || localStorage.getItem('ds.todo.pop.off') === TODAY) return;
    var sw = $('sheetWrap'); if ((sw && !sw.hidden) || document.querySelector('#ds-onb, #fh, #fam-sh, #ds-acsh, #ds-cnpop, #one-more, #ds-load, [data-ds-tour-on]')) return;
    var ae = document.activeElement; if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    if (Date.now() - (+localStorage.getItem('ds.todo.pop.at') || 0) < TODO_GAP) return;
    if (now !== true && window.DS_NUDGE && DS_NUDGE.who && DS_NUDGE.who() && DS_NUDGE.who() !== 'todo' && performance.now() < 60000) return;   /* 들어오자마자 다른 안내가 차례를 잡았으면 한 차례 쉼 */
    if (window.DS_NUDGE) DS_NUDGE.take('todo');
    localStorage.setItem('ds.todo.pop.at', String(Date.now())); S.glOpen = 'todo'; render();
  } catch (eTp) {} }
  setTimeout(todoPop, 2600); setInterval(todoPop, 60000); window.DS_LEDGER_TODOPOP = todoPop;
  /* 넓은 화면: 가족 홈 「전체」의 창은 바깥을 누르거나 Esc 로 닫음(좁은 화면은 galog-onescreen 이 함) */
  document.addEventListener('click', function (e) { try { if (innerWidth <= 760 || !S.glOpen || !document.getElementById('gl-feedonly')) return; var t = e.target; if (t.closest && (t.closest('.gl-wopen') || t.closest('[data-glw]') || t.closest('#sheetWrap') || t.closest('.gl-foot'))) return; S.glOpen = ''; render(); } catch (eC) {} });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && innerWidth > 760 && S.glOpen && document.getElementById('gl-feedonly')) { S.glOpen = ''; render(); } });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) { if (e.target === $('sheetWrap')) closeSheet(); return; }
    if (b.disabled) return;
    if (b.hasAttribute('data-dbar')) { var dh = document.querySelector('[data-dayh="' + b.getAttribute('data-dbar') + '"]'); if (dh) { dh.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; } return toast('이날은 기록이 없습니다'); }
    if (b.id === 'spBtn') return sheetSpaces();
    if (b.id === 'acBtn') return window.DS_ACCOUNT_SHEET ? DS_ACCOUNT_SHEET() : sheetAccount();   /* 2026-11-27 시안 「내 계정 창」 — 공통 창(datasmith-acsheet.js) */
    if (b.id === 'svBtn') { closeSheet(true); C.sel = TODAY; C.on = { me: true, fam: true, store: true }; return go('glance'); }   /* 2026-11-29 대표 「서비스 바꾸기 창은 없애고 로고 누르면 홈으로」 */
    if (b.id === 'fab') return sheetAdd();
    if (b.id === 'logoutBtn') { b.disabled = true; b.textContent = '로그아웃하는 중입니다'; var out = function () { location.replace('/login.html'); };   /* 닫음(2026-11-19): 다시 열 때 /welcome.html */ try { sb.auth.signOut().then(out, out); } catch (x) { out(); } return; }
    if (b.hasAttribute('data-theme')) { if (window.DS_THEME) DS_THEME.set(b.getAttribute('data-theme')); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); return; }
    if (b.hasAttribute('data-close')) return closeSheet();
    /* 창 안에서 다른 기록 창을 열면 지금 창을 쌓아 두었다가, 그 창을 저장하거나 닫으면 돌아옵니다(2026-11-25 대표) */
    if (b.closest('#sheet') && (b.hasAttribute('data-ret') || b.matches('[data-pmed],[data-newasset],[data-newplan],[data-newcal],[data-fixinc],[data-newfixed],[data-goalnew]'))) sheetPush();
    if (b.hasAttribute('data-href')) { location.href = b.getAttribute('data-href'); return; }
    /* 우리 가족 올해 결산(2026-11-27) */
    if (b.hasAttribute('data-goyear')) { YR.from = S.view === 'report' ? 'report' : 'glance'; var gy = +b.getAttribute('data-goyear'); if (gy >= 2026 && gy <= +TODAY.slice(0, 4)) { if (gy !== YR.y) YR.img = ''; YR.y = gy; } return go('year'); }
    if (b.hasAttribute('data-yback')) { if (YR.from === 'report') { tabOn('report'); return go('report'); } C.sel = TODAY; C.on = { me: true, fam: true, store: true }; return go('glance'); }
    if (b.hasAttribute('data-yy')) { YR.y = +b.getAttribute('data-yy'); YR.img = ''; return render(); }
    if (b.hasAttribute('data-ymake')) { try { YR.img = yearImg(); } catch (e) { return toast('그림을 만들지 못했습니다'); } return render(); }
    if (b.hasAttribute('data-yshare')) { (async function () { try { var bl = await (await fetch(YR.img)).blob(), fl = new File([bl], 'galog-' + YR.y + '.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [fl] })) await navigator.share({ files: [fl], title: YR.y + ' 우리 가족 결산' }); else toast('이 기기에서는 바로 공유할 수 없습니다. 「그림 저장」 뒤 보내 주시길 바랍니다'); } catch (e) {} })(); return; }
    if (b.hasAttribute('data-goyearto')) { if (S.sp !== 'me') setSpace('me'); S.giveType = '전체'; return go('give'); }
    if (b.hasAttribute('data-gl-all')) { var am = document.querySelector('#ds-sf-bot .ds-sf-more'); if (am) am.click(); return; }
    if (b.hasAttribute('data-todo-off')) { try { localStorage.setItem('ds.todo.pop.off', TODAY); } catch (eO) {} S.glOpen = ''; render(); return toast('오늘은 다시 띄우지 않습니다. 맨 아래 「해야 할 일」에서 언제든 볼 수 있습니다'); }
    if (b.hasAttribute('data-glw')) { var gw = b.getAttribute('data-glw'); S.glOpen = S.glOpen === gw ? '' : gw; render(); if (S.glOpen) setTimeout(function () { var o = document.querySelector('.gl-wopen'); if (o && o.getBoundingClientRect().top > innerHeight - 120) try { o.scrollIntoView({ block: 'start', behavior: 'smooth' }); scrollBy(0, -90); } catch (e) {} }, 60); return; }   /* 「오늘」 위젯 펼치기(2026-11-28) */
    if (b.hasAttribute('data-easyall')) { S.easyAll = true; return render(); }   /* 조부모 보기: 나머지 홈 펼치기(2026-11-27) */
    if (b.hasAttribute('data-glance')) { closeSheet(true); C.sel = TODAY; C.on = { me: true, fam: true, store: true }; return go('glance'); }
    if (b.hasAttribute('data-allbud') && window.__allbHtml) return openSheet('<span class="grip"></span><div class="sh-h"><b>공간별 이번 달 · 예산</b>' + XB + '</div>' + window.__allbHtml());
    if (b.hasAttribute('data-sp')) { closeSheet(); return setSpace(b.getAttribute('data-sp'), b.getAttribute('data-spid')); }
    if (b.hasAttribute('data-famlinks')) return sheetFamLinks(b.getAttribute('data-famlinks'));
    if (b.hasAttribute('data-famlinkx')) return famLinkX(b);
    if (b.hasAttribute('data-pinnote')) { closeSheet(true); return pinStart(); }
    if (b.hasAttribute('data-note')) return sheetNote(b.getAttribute('data-note'), b.getAttribute('data-nlabel'));
    if (b.hasAttribute('data-nsend')) return noteSend(b);
    if (b.hasAttribute('data-nres')) return noteResolve(b);
    if (b.hasAttribute('data-ndel')) return noteDel(b);
    if (b.hasAttribute('data-nmen')) { var ta = $('nNew'); if (ta) { var lb = b.textContent; if (ta.value.indexOf(lb) < 0) ta.value = (lb + ' ' + ta.value).trim() + ' '; b.setAttribute('aria-pressed', 'true'); b.classList.add('on'); try { ta.focus(); } catch (e) {} } return; }
    if (b.hasAttribute('data-greq')) { var gid = b.getAttribute('data-greq'), gok = b.getAttribute('data-ok') === '1'; b.disabled = true;
      sb.rpc('ds_give_respond', { p_id: gid, p_accept: gok }).then(function (x) { if (x && x.error) { b.disabled = false; return toast('처리하지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); } toast(gok ? '추가했습니다. 내 주고받은 돈에서 함께 봅니다' : '거절했습니다'); loadEnv().then(render, render); }, function () { b.disabled = false; toast('처리하지 못했습니다'); }); return; }
    if (b.hasAttribute('data-pick')) { var pi = $('fPerson'), pp = $('fPeer'); if (pp) pp.value = b.getAttribute('data-peer') || ''; if (pi) { pi.value = b.getAttribute('data-pick'); pListPaint(false); var fa = $('fAmt'); if (fa) try { fa.focus(); } catch (e) {} } return; }
    if (b.hasAttribute('data-spmanage')) return sheetSpaceList();
    if (b.hasAttribute('data-bdgset')) return sheetBadges();
    if (b.hasAttribute('data-bdsave')) return bdgSave(b, false);
    if (b.hasAttribute('data-bdreset')) return bdgSave(b, true);
    if (b.hasAttribute('data-spmv')) { if (S.busy) return; var L2 = spaces().slice(), ix = L2.findIndex(function (x) { return x.id === b.getAttribute('data-spmv'); }), to = ix + (+b.getAttribute('data-d') || 0);
      if (ix < 0 || to < 0 || to >= L2.length) return; var it = L2.splice(ix, 1)[0]; L2.splice(to, 0, it); S.busy = true;
      saveSpaces(L2).then(function () { S.busy = false; render(); sheetSpaceList(); setTimeout(function () { var nb = document.querySelector('[data-spmv="' + it.id + '"][data-d="' + (to < ix ? -1 : 1) + '"]:not([disabled])') || document.querySelector('[data-spedit="' + it.id + '"]'); if (nb) try { nb.focus(); } catch (e) {} }, 60); toast('순서를 바꿨습니다'); }, function () { S.busy = false; toast('순서를 바꾸지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); }); return; }
    if (b.hasAttribute('data-spedit')) return sheetSpaceEdit(b.getAttribute('data-spedit'));
    if (b.hasAttribute('data-pool')) return sheetPool(b.getAttribute('data-pool'));
    if (b.hasAttribute('data-poolnew')) return sheetPoolEdit(null);
    if (b.hasAttribute('data-pooledit')) return sheetPoolEdit(b.getAttribute('data-pooledit'));
    if (b.hasAttribute('data-poolm')) { if (S.pool) sheetPool(S.pool.id, b.getAttribute('data-poolm')); return; }
    if (b.hasAttribute('data-poolck')) return poolCheck(b);
    if (b.hasAttribute('data-poolsave')) return poolSave(b);
    if (b.hasAttribute('data-pooldel')) return poolDelete(b);
    if (b.hasAttribute('data-poolended')) { S.poolEnded = !S.poolEnded; return render(); }
    if (b.hasAttribute('data-famwho')) return sheetFamWho(b.getAttribute('data-famwho'));
    if (b.hasAttribute('data-fwhok')) { var fk = b.getAttribute('data-fwhok'); if (S.fwho) { S.fwho.on[fk] = !S.fwho.on[fk]; b.classList.toggle('on', !!S.fwho.on[fk]); b.setAttribute('aria-pressed', String(!!S.fwho.on[fk])); } return; }
    if (b.hasAttribute('data-fwhosave')) return famWhoSave(b);
    if (b.hasAttribute('data-faminvite')) return famInvite(b.getAttribute('data-faminvite'), b);
    if (b.hasAttribute('data-fampx') || b.hasAttribute('data-fampd') || b.hasAttribute('data-fampre') || b.hasAttribute('data-fampmore')) return famPickTap(b);
    if (b.hasAttribute('data-nvk')) return nvToggle(b.getAttribute('data-nvk'));
    if (b.hasAttribute('data-fampk')) { if (FAMPICK) { FAMPICK.pet = !FAMPICK.pet; famInvitePick(FAMPICK.id); } return; }
    if (b.hasAttribute('data-fammk')) return famInvite(b.getAttribute('data-fammk'), b, true);
    if (b.hasAttribute('data-fampkback')) return famInvitePick(b.getAttribute('data-fampkback'));
    if (b.hasAttribute('data-famshare')) return famShare();
    if (b.hasAttribute('data-famcopy')) return famCopy();
    if (b.hasAttribute('data-famrevoke')) return famRevoke(b);
    if (b.hasAttribute('data-famjoin')) return famJoinDo(b.getAttribute('data-famjoin') === '1', b);
    if (b.hasAttribute('data-spnew')) return sheetSpaceEdit(null, b.getAttribute('data-spnew'), b.getAttribute('data-sub'));
    if (b.hasAttribute('data-spsub')) { if (S.spEdit) S.spEdit.sub = b.getAttribute('data-spsub'); b.parentNode.querySelectorAll('[data-spsub]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); }); var fn = $('fName'); if (fn) fn.placeholder = S.spEdit && S.spEdit.sub === 'club' ? '예: 독서 모임 · 동창 모임' : '예: 우리 가족 · 본가'; return; }
    if (b.hasAttribute('data-spsave')) return spaceSave(b);
    if (b.hasAttribute('data-spdel')) return spaceDel(b);
    if (b.hasAttribute('data-go')) return setSpace(b.getAttribute('data-go'));
    if (b.hasAttribute('data-godash')) { closeSheet(true); tabOn('dash'); go('dash'); try { window.scrollTo(0, 0); } catch (eS) {} return; }   /* 가족 홈 「지출」 칸의 「가계부 열기」 */
    if (b.getAttribute('data-tab') === 'dash') { if (S.view === 'glance') { try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (eT) { window.scrollTo(0, 0); } return; } return window.DS_LEDGER_HOME(); }   /* 「대시보드」 = 가족 홈(2026-11-29) — 가계부 대시보드는 홈 「지출」 칸에서 */
    if (b.hasAttribute('data-tab')) { tabOn(b.getAttribute('data-tab')); return go(b.getAttribute('data-tab')); }
    if (b.hasAttribute('data-back')) { if (S.view === 'asset') { S.mtab = 'asset'; tabOn('manage'); return go('manage'); } tabOn('dash'); return go('dash'); }
    if (b.hasAttribute('data-give')) { S.giveType = '전체'; S.gKind = ''; return go('give'); }
    if (b.hasAttribute('data-gt')) { S.giveType = b.getAttribute('data-gt'); return render(); }
    if (b.hasAttribute('data-gkind')) { S.gKind = b.getAttribute('data-gkind'); S.gQ = ''; S.gYear = ''; window.scrollTo(0, 0); return render(); }
    if (b.hasAttribute('data-gkback')) { S.gKind = ''; S.gQ = ''; return render(); }
    if (b.hasAttribute('data-gyear')) { S.gYear = b.getAttribute('data-gyear'); return render(); }
    if (b.hasAttribute('data-plan')) { S.plan = b.getAttribute('data-plan'); return go('plan'); }
    if (b.hasAttribute('data-finv')) return finvAnswer(b.getAttribute('data-finv'), b.getAttribute('data-ok') === '1');
    if (b.hasAttribute('data-pinv')) return pinvAnswer(b.getAttribute('data-pinv'), b.getAttribute('data-ok') === '1');
    if (b.hasAttribute('data-ppeople')) { pmemLoad(b.getAttribute('data-ppeople')); return sheetPlanPeople(b.getAttribute('data-ppeople')); }
    if (b.hasAttribute('data-paddask')) { var pid0 = b.getAttribute('data-paddask'), box0 = b.parentNode; box0.innerHTML = '<button type="button" class="pill" data-padd="' + esc(pid0) + '" data-role="view">보기만</button><button type="button" class="pill on" data-padd="' + esc(pid0) + '" data-role="edit">함께 수정</button>'; return; }   /* 「+ 추가」 → 권한 고르기(2026-11-26) */
    if (b.hasAttribute('data-padd')) return pmemRun(sb.rpc('ds_proj_add_linked', { p_proj: S.ppl, p_user: b.getAttribute('data-padd'), p_role: b.getAttribute('data-role') }), '계획에 참여했습니다. 상대에게 알림을 보냈습니다', S.ppl);
    if (b.hasAttribute('data-prole')) return pmemRun(sb.rpc('ds_proj_member_set', { p_id: b.getAttribute('data-prole'), p_role: b.getAttribute('data-v') }), '권한을 바꿨습니다', S.ppl);
    if (b.hasAttribute('data-pout')) { if (!window.confirm('이 사람을 계획에서 빼시겠습니까? 그 사람이 남긴 할 일과 지출은 그대로 남습니다.')) return; return pmemRun(sb.rpc('ds_proj_member_set', { p_id: b.getAttribute('data-pout'), p_role: null }), '계획에서 뺐습니다', S.ppl); }
    if (b.hasAttribute('data-pleave')) { if (!window.confirm('이 계획에서 나오시겠습니까? 내가 남긴 할 일과 지출은 계획에 그대로 남습니다.')) return; return pmemRun(sb.rpc('ds_proj_member_set', { p_id: b.getAttribute('data-pleave'), p_role: null }), '계획에서 나왔습니다', null).then(function (ok) { if (ok) { load(['proj']).then(function () { go('dash'); }); } }); }
    if (b.hasAttribute('data-pspedit')) { S.pspEdit = S.plan; return render(); }
    if (b.hasAttribute('data-pspace')) { S.pspEdit = 0; PSPACE[S.plan] = b.getAttribute('data-pspace'); lsSet('semteo.planSpace.v1', PSPACE); toast(spName(PSPACE[S.plan]) + ' 공간의 계획으로 봅니다'); return render(); }
    if (b.hasAttribute('data-task')) return toggleTask(b.getAttribute('data-task'));
    if (b.hasAttribute('data-plancost')) return formPlanCost(b.getAttribute('data-plancost'));
    if (b.hasAttribute('data-newplan')) return sheetNewPlan(S.sp, b.getAttribute('data-newplan'));
    if (b.hasAttribute('data-pk')) { var pkv = b.getAttribute('data-pk'), pk0 = $('fPk'), ti0 = $('fTitle'); if (!pk0) return; var pv0 = pk0.value; pk0.value = pkv;
      [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      var DEF = { shop: '장보기', todo: '우리 집 할 일', plan: '' }; if (ti0 && (!ti0.value || ti0.value === DEF[pv0])) ti0.value = DEF[pkv];
      var mo = $('fPlanMore'); if (mo) mo.hidden = pkv !== 'plan'; var sv = document.querySelector('#sheet [data-save="plan"]'); if (sv) sv.textContent = pkv === 'plan' ? '계획 만들기' : '목록 만들기'; return; }
    if (b.hasAttribute('data-qadd')) return listAdd(b.getAttribute('data-qadd'));
    if (b.hasAttribute('data-ldone')) { var ld = b.getAttribute('data-ldone'); S.ldone = S.ldone === ld ? null : ld; return render(); }
    if (b.hasAttribute('data-psp')) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); $('fSp').value = b.getAttribute('data-psp'); return; }
    if (b.hasAttribute('data-addgive')) { var t = b.getAttribute('data-addgive'); formGive(t === '1' ? (S.giveType === '전체' ? '경조사' : S.giveType) : t, b.getAttribute('data-person'), b.getAttribute('data-setdir')); var pa = b.getAttribute('data-amt'); if (pa && $('fAmt')) fillV('fAmt', pa); lpPreview(); return; }
    if (b.hasAttribute('data-gtype')) return formGive(b.getAttribute('data-gtype'), val('fPerson'));
    if (b.hasAttribute('data-dir')) { $('fDir').value = b.getAttribute('data-dir'); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); lpToggle(); var bk = $('fBook'); if (bk && val('fType') === '경조사') bk.checked = b.getAttribute('data-dir') === 'out'; return; }
    if (b.hasAttribute('data-form')) { var f = b.getAttribute('data-form'); if (f === 'book:expense') return formBook('expense'); if (f === 'book:income') return formBook('income'); if (f === 'give') return formGive(S.giveType !== '전체' ? S.giveType : '경조사'); if (f === 'plancost') return formPlanCost(S.view === 'plan' ? S.plan : null); if (f === 'biz') return formBiz(); return; }
    if (b.hasAttribute('data-save')) return save(b.getAttribute('data-save'), b);
    if (b.hasAttribute('data-bulk')) return sheetBulk();
    if (b.hasAttribute('data-bkcopy')) { var pt = bulkPrompt(); try { navigator.clipboard.writeText(pt).then(function () { toast('명령어를 복사했습니다. 가진 파일과 함께 AI에 붙여 넣으시길 바랍니다'); }, function () { $('bkText').value = pt; toast('복사하지 못해 아래 칸에 명령어를 넣었습니다. 길게 눌러 복사하시길 바랍니다'); }); } catch (x2) { $('bkText').value = pt; } return; }
    if (b.hasAttribute('data-bkfile')) { var fi = $('bkFile'); if (fi) fi.click(); return; }
    if (b.hasAttribute('data-bkcheck')) return bulkCheck();
    if (b.hasAttribute('data-bkgo')) return bulkGo(b);
    if (b.hasAttribute('data-upd-days')) { try { localStorage.setItem('ds.sem.updays', b.getAttribute('data-upd-days')); } catch (e2) {} return render(); }
    if (b.hasAttribute('data-mtab')) { S.mtab = b.getAttribute('data-mtab'); return render(); }
    if (b.hasAttribute('data-mym')) { var dm = new Date(+S.mym.slice(0, 4), +S.mym.slice(5, 7) - 1 + +b.getAttribute('data-mym'), 1); S.mym = dk(dm).slice(0, 7); return render(); }
    if (b.hasAttribute('data-fgo')) { closeSheet(); tabOn('manage'); return go('manage'); }   /* 가족 이번 달 카드 → 그 가족의 기록(공간을 바꾸지 않음) */
    if (b.hasAttribute('data-mgo')) { var mg = b.getAttribute('data-mgo'), spx = { book: 'me', fixed: 'me', asset: 'me', people: 'fam', give: 'fam', biz: 'store', cats: 'store', staff: 'store' }[mg]; closeSheet(); if (S.sp !== spx) setSpace(spx); if (setGo(mg)) return; S.mtab = mg; tabOn('manage'); return go('manage'); }
    if (b.hasAttribute('data-ebook')) return editBook(b.getAttribute('data-ebook'));
    if (b.hasAttribute('data-whosh')) return whoSheet(b.getAttribute('data-whosh'));
    if (b.hasAttribute('data-bcat')) { var bc = b.getAttribute('data-bcat'); S.bcat = bc && S.bcat !== bc ? bc : ''; return render(); }
    if (b.hasAttribute('data-whoadd')) { var wa = b.getAttribute('data-whoadd'); closeSheet(); formBook('expense'); return setTimeout(function () { try { DS_WHO.pickSet(wa, true); } catch (e) {} }, 30); }
    if (b.hasAttribute('data-efixed')) return editFixed(b.getAttribute('data-efixed'));
    if (b.hasAttribute('data-newfixed')) return editFixed(null, b.getAttribute('data-newfixed'));
    if (b.hasAttribute('data-easset')) return editAsset(b.getAttribute('data-easset'));
    if (b.hasAttribute('data-vasset')) { S.asset = b.getAttribute('data-vasset'); return go('asset'); }
    if (b.hasAttribute('data-iprate')) { $('ipR').value = b.getAttribute('data-iprate'); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); return ipPreview(); }
    if (b.hasAttribute('data-planimp')) return planImp(b.getAttribute('data-planimp'));
    if (b.hasAttribute('data-pgiveadd')) { S.gPlan = b.getAttribute('data-pgiveadd'); S.gPlanFilled = 0; return formGive('경조사', '', 'in'); }
    if (b.hasAttribute('data-pgiveimp')) return pgImp(b.getAttribute('data-pgiveimp'));
    if (b.hasAttribute('data-pgivelist')) return pgList(b.getAttribute('data-pgivelist'));
    if (b.hasAttribute('data-pgpick')) { var gk = b.getAttribute('data-pgpick'); if (S.pgimp.sel[gk]) delete S.pgimp.sel[gk]; else S.pgimp.sel[gk] = 1; return pgImpPaint(); }
    if (b.hasAttribute('data-pggo')) { if (S.busy) return; S.busy = true; b.disabled = true; var gpid = S.pgimp.pid;
      return pgLink(gpid, Object.keys(S.pgimp.sel)).then(function (n) { S.busy = false; closeSheet(); render(); toast(n + '건을 이 계획에 이었습니다'); }, function (er) { S.busy = false; b.disabled = false; toast(/row-level|permission|42501/.test((er && er.message) || '') ? '이 계획에 더할 권한이 없습니다' : '잇지 못했습니다'); }); }
    if (b.hasAttribute('data-pipick') && S.pimp) { var pk = b.getAttribute('data-pipick'); if (S.pimp.sel[pk]) delete S.pimp.sel[pk]; else S.pimp.sel[pk] = 1; return planImpPaint(); }
    if (b.hasAttribute('data-pigo') && S.pimp) return planImpGo(b);
    if (b.hasAttribute('data-taxsave')) { var gv = +String(val('taxGross') || '').replace(/[^0-9]/g, ''); if (!(gv >= 1000000)) { toast('총급여를 원 단위로 입력해 주시길 바랍니다'); return; } try { localStorage.setItem(TAXK, String(gv)); } catch (e) {} S.taxEdit = 0; privPush(); render(); toast(psyncOn() ? '저장했습니다' : '이 기기에 저장했습니다'); return; }
    if (b.hasAttribute('data-psync')) {
      if (b.getAttribute('data-psync') === 'on') return psyncSheet();
      if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 끔'; return; }
      syncOp('prefs', 'ledger-private', null, true).then(function () { try { localStorage.setItem('semteo.psync', '0'); localStorage.removeItem('semteo.psync.ca'); } catch (e) {} render(); toast('껐습니다. 계정의 사본을 지우고 이 기기 것은 그대로 두었습니다'); }).catch(function () { toast('끄지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); });
      return;
    }
    if (b.hasAttribute('data-psyncok')) {
      if (!psyncOpen()) return; var ca0 = new Date().toISOString();
      try { localStorage.setItem('semteo.psync', '1'); localStorage.setItem('semteo.psync.ca', ca0); } catch (e) {}
      var pv0 = privVal(ca0); try { localStorage.setItem('semteo.psync.at', String(pv0.at)); } catch (e) {}
      syncOp('prefs', 'ledger-private', pv0).then(function () { closeSheet(); render(); toast('켰습니다. 다른 기기에서도 같게 보입니다'); }).catch(function () { try { localStorage.setItem('semteo.psync', '0'); } catch (e) {} toast('켜지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); });
      return;
    }
    if (b.hasAttribute('data-pmed')) { return pmSheet(b.getAttribute('data-pmed')); }
    if (b.hasAttribute('data-pmpay')) { pmGrab(); S.pm.pay = b.getAttribute('data-pmpay'); if (S.pm.pay !== 'card') { S.pm.ck = ''; S.pm.ben.type = ''; } else if (!S.pm.ck) S.pm.ck = 'credit'; return pmDraw(); }
    if (b.hasAttribute('data-pmck')) { pmGrab(); S.pm.ck = b.getAttribute('data-pmck'); return pmDraw(); }
    if (b.hasAttribute('data-pmben')) { pmGrab(); S.pm.ben.type = b.getAttribute('data-pmben'); return pmDraw(); }
    if (b.hasAttribute('data-pmexcl')) { pmGrab(); var ex0 = b.getAttribute('data-pmexcl'), xs = S.pm.ben.excl, xi = xs.indexOf(ex0); if (xi >= 0) xs.splice(xi, 1); else xs.push(ex0); return pmDraw(); }
    if (b.hasAttribute('data-pmai')) { pmGrab(); return pmAiSheet(); }
    if (b.hasAttribute('data-pmaiback')) return pmDraw();
    if (b.hasAttribute('data-pmaicp')) { var tx = pmAiPrompt(); try { navigator.clipboard.writeText(tx).then(function () { toast('요청문을 복사했습니다. AI 도구에 사진과 함께 붙여 넣으시길 바랍니다'); }, function () { prompt('아래 글을 복사하시길 바랍니다', tx); }); } catch (e) { prompt('아래 글을 복사하시길 바랍니다', tx); } return; }
    if (b.hasAttribute('data-pmaigo')) { try { var pr = pmAiParse(($('pmAiIn') || {}).value); S.pm.ben = pr.ben; if (!String(S.pm.name || '').trim()) S.pm.name = pr.name || '내 카드'; S.pm.pay = 'card'; S.pmr = -1; pmDraw(); toast('혜택 ' + pr.ben.rules.length + '줄' + (pr.ben.tiers.length ? ' · 실적 ' + pr.ben.tiers.length + '구간' : '') + '을 채웠습니다. 「저장」을 누르면 반영됩니다'); } catch (er) { toast(er.message || '읽지 못했습니다'); } return; }
    if (b.hasAttribute('data-pmtier')) { pmGrab(); var tb = S.pm.ben; if (b.getAttribute('data-pmtier') === '1') { if (!tb.tiers.length && tb.minPrev) tb.tiers.push({ min: tb.minPrev, cap: tb.cap || 0 }); tb.tiers.push({ min: 0, cap: 0 }); } else tb.tiers.pop(); return pmDraw(); }
    if (b.hasAttribute('data-pmrule')) { pmGrab(); var rv = b.getAttribute('data-pmrule'); if (rv === 'new' || rv === 'rest') { S.pmRuleNew = newRule(rv === 'rest' ? 'rest' : 'cats'); S.pmr = S.pm.ben.rules.length; } else { S.pmRuleNew = null; S.pmr = +rv; } return ruleDraw(); }
    if (b.hasAttribute('data-prmatch')) { ruleGrab(); (S.pm.ben.rules[S.pmr] || S.pmRuleNew).match = b.getAttribute('data-prmatch'); return ruleDraw(); }
    if (b.hasAttribute('data-prcat')) { ruleGrab(); var rr = S.pm.ben.rules[S.pmr] || S.pmRuleNew, rc = b.getAttribute('data-prcat'), rcs = rr.cats || (rr.cats = []), ri = rcs.indexOf(rc); if (ri >= 0) rcs.splice(ri, 1); else rcs.push(rc); return ruleDraw(); }
    if (b.hasAttribute('data-prkind')) { ruleGrab(); var rk = S.pm.ben.rules[S.pmr] || S.pmRuleNew; if (rk.kind !== b.getAttribute('data-prkind')) { rk.kind = b.getAttribute('data-prkind'); rk.val = ''; } return ruleDraw(); }
    if (b.hasAttribute('data-prdays')) { ruleGrab(); (S.pm.ben.rules[S.pmr] || S.pmRuleNew).days = b.getAttribute('data-prdays'); return ruleDraw(); }
    if (b.hasAttribute('data-prok')) return ruleOk();
    if (b.hasAttribute('data-prback')) { S.pmr = -1; S.pmRuleNew = null; return pmDraw(); }
    if (b.hasAttribute('data-prdel')) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 삭제'; return; } S.pm.ben.rules.splice(S.pmr, 1); S.pmr = -1; return pmDraw(); }
    if (b.hasAttribute('data-pmsave')) return pmCommit();
    if (b.hasAttribute('data-pmdel')) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 삭제'; return; } var di = b.getAttribute('data-pmdel'); pmSave(pmList().filter(function (x) { return x.id !== di; })); privPush(); S.pm = null; closeSheet(); render(); toast('삭제했습니다'); return; }
    if (b.hasAttribute('data-pfopen')) { var pw = $('pfWrap'); if (pw) { pw.hidden = false; var pfi = $('fPayFrom'); if (pfi) { var onp = document.querySelector('[data-pmpick].on'); if (onp) { onp.classList.remove('on'); onp.setAttribute('aria-pressed', 'false'); pfi.value = ''; } try { pfi.focus(); } catch (e) {} } } var pfr = b.closest('.pm-more'); if (pfr) b.remove(); return; }
    if (b.hasAttribute('data-pmpick') && b.classList.contains('on') && $('pfWrap') && $('pfWrap').hidden) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); if ($('fPayFrom')) $('fPayFrom').value = ''; if ($('pmHint')) $('pmHint').textContent = ''; return; }   /* 고른 카드를 다시 누르면 선택 해제 */
    if (b.hasAttribute('data-pfopen')) { var pw = $('pfWrap'); if (pw) { pw.hidden = false; var onp = document.querySelector('[data-pmpick].on'); if (onp) { onp.classList.remove('on'); onp.setAttribute('aria-pressed', 'false'); } var pfi = $('fPayFrom'); if (pfi) { pfi.value = ''; try { pfi.focus(); } catch (e) {} } } b.remove(); return; }   /* 2026-11-26 목록에 없는 카드 · 통장만 직접 입력 */
    if (b.hasAttribute('data-pmpick') && b.classList.contains('on') && $('pfWrap') && $('pfWrap').hidden) { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); if ($('fPayFrom')) $('fPayFrom').value = ''; if ($('pmHint')) $('pmHint').textContent = ''; return; }   /* 고른 카드를 다시 누르면 선택 해제 */
    if (b.hasAttribute('data-pmpick')) { var pm0 = pmList().filter(function (x) { return x.id === b.getAttribute('data-pmpick'); })[0]; if (pm0) { var pb0 = document.querySelector('[data-pay="' + pm0.pay + '"]'); if (pb0) { pb0.setAttribute('data-pmsync', '1'); pb0.click(); pb0.removeAttribute('data-pmsync'); } if (pm0.pay === 'card' && pm0.ck) { var cb0 = document.querySelector('[data-ckind="' + pm0.ck + '"]'); if (cb0) cb0.click(); } if ($('fPayFrom')) $('fPayFrom').value = pm0.name; if ($('pmHint')) $('pmHint').textContent = pmWordHint(pm0); [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); } return; }
    if (b.hasAttribute('data-taxkids')) { try { localStorage.setItem('semteo.taxkids', b.getAttribute('data-taxkids')); } catch (e) {} privPush(); return render(); }
    if (b.hasAttribute('data-taxedit')) { S.taxEdit = 1; render(); return; }
    if (b.hasAttribute('data-taxcancel')) { S.taxEdit = 0; render(); return; }
    if (b.hasAttribute('data-ckind')) { var pon2 = document.querySelector('[data-pmpick].on'), pmo2 = pon2 ? pmList().filter(function (x) { return x.id === pon2.getAttribute('data-pmpick'); })[0] : null;
      if (pmo2 && pmo2.ck && pmo2.ck !== b.getAttribute('data-ckind')) { pon2.classList.remove('on'); pon2.setAttribute('aria-pressed', 'false'); if ($('fPayFrom') && pmMatch(pmo2, $('fPayFrom').value)) $('fPayFrom').value = ''; } }
    if (b.hasAttribute('data-ckind')) { $('fCardKind').value = b.getAttribute('data-ckind'); try { localStorage.setItem('semteo.ckind.last', b.getAttribute('data-ckind')); } catch (e) {} [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return; }
    if (b.hasAttribute('data-pay') && !b.hasAttribute('data-pmsync')) { var npy = b.getAttribute('data-pay'), pon = document.querySelector('[data-pmpick].on'), pmo = pon ? pmList().filter(function (x) { return x.id === pon.getAttribute('data-pmpick'); })[0] : null;
      if (pmo && pmo.pay !== npy) { pon.classList.remove('on'); pon.setAttribute('aria-pressed', 'false'); if ($('fPayFrom') && pmMatch(pmo, $('fPayFrom').value)) $('fPayFrom').value = ''; } }
    if (b.hasAttribute('data-pay')) { var ckr = $('ckRow'); if (ckr) ckr.style.display = b.getAttribute('data-pay') === 'card' && !ckr.hasAttribute('data-slim') ? '' : 'none'; $('fPay').value = b.getAttribute('data-pay'); [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return ipPreview(); }
    if (b.hasAttribute('data-sd')) return sheetSpend(b.getAttribute('data-sd'), b.getAttribute('data-sdym'));
    if (b.hasAttribute('data-famstart')) return famStart(b);
    if (b.hasAttribute('data-famrec')) return famForm(b.getAttribute('data-famrec'));
    if (b.hasAttribute('data-efam')) { var fe = X.biz.filter(function (x) { return x.id === b.getAttribute('data-efam'); })[0]; if (!fe) return; var fc = X.cats.filter(function (c) { return c.id === fe.category_id; })[0]; return famForm(fc && fc.kind === 'revenue' ? 'revenue' : 'expense', fe); }
    if (b.hasAttribute('data-famsave')) return famSave(b);
    if (b.hasAttribute('data-famdel')) return famDel(b);
    if (b.hasAttribute('data-fsel')) { var fv = b.getAttribute('data-fsel'); if (fv === 'toggle') { S.fselOn = !S.fselOn; S.fsel = {}; } else { S.fsel = S.fsel || {}; if (S.fsel[fv]) delete S.fsel[fv]; else S.fsel[fv] = 1; } render(); return; }
    if (b.hasAttribute('data-fselgo')) return famToThings(b);
    if (b.hasAttribute('data-rsort')) { S.rsort = b.getAttribute('data-rsort'); try { localStorage.setItem('semteo.rsort', S.rsort); } catch (e) {} render(); return; }
    if (b.hasAttribute('data-bkmode')) { [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); return; }
    if (b.hasAttribute('data-bkto')) { var bon = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', bon); b.classList.toggle('on', bon); b.textContent = (bon ? '✓ ' : '') + b.textContent.replace(/^✓ /, ''); bkHintPaint(); return; }
    if (b.hasAttribute('data-shmode') && S.share) { S.share.mode = b.getAttribute('data-shmode'); [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); }); return sharePaint(); }
    if (b.hasAttribute('data-moveall')) { if (S.busy) return; if (b.getAttribute('data-ok') !== '1') { b.setAttribute('data-ok', '1'); b.textContent = '한 번 더 누르면 이전합니다 (내 가계부에서 빠집니다)'; return; }
      var Lm = myShared(b.getAttribute('data-moveall')).map(function (e) { return e.source_ref.slice(5); }); S.busy = true; b.disabled = true;
      return moveShared(b.getAttribute('data-moveall'), Lm).then(function (n) { S.busy = false; render(); toast(n + '건을 이 공간으로 이전했습니다. 내 가계부에서는 빠졌습니다'); }, function (er) { S.busy = false; b.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '이전하지 못했습니다'); }); }
    if (b.hasAttribute('data-moveone')) { if (S.busy) return; if (b.getAttribute('data-ok') !== '1') { b.setAttribute('data-ok', '1'); b.textContent = '한 번 더 누르면 이전합니다'; return; }
      S.busy = true; b.disabled = true; return moveShared(X.pid, [b.getAttribute('data-moveone')]).then(function (n) { S.busy = false; closeSheet(); render(); toast(n ? '이 공간으로 이전했습니다. 내 가계부에서는 빠졌습니다' : '이전하지 못했습니다'); }, function (er) { S.busy = false; b.disabled = false; toast('이전하지 못했습니다'); }); }
    if (b.hasAttribute('data-famshare')) return sharePick(X.pid);
    if (b.hasAttribute('data-shpick') && S.share) { var sk = b.getAttribute('data-shpick'); if (S.share.sel[sk]) delete S.share.sel[sk]; else S.share.sel[sk] = 1; return sharePaint(); }
    if (b.hasAttribute('data-shgo') && S.share) { var ids0 = Object.keys(S.share.sel); if (!ids0.length || S.busy) return; S.busy = true; b.disabled = true;
      var mv0 = S.share.mode === 'move', pid0 = S.share.pid;
      return shareTo(pid0, ids0).then(function (n) { return mv0 ? moveShared(pid0, ids0) : n; }).then(function (n) { S.busy = false; closeSheet(); render(); toast(n ? n + '건을 ' + (mv0 ? '이 공간으로 이전했습니다. 내 가계부에서는 빠졌습니다' : '공유했습니다') : '이미 공유한 기록입니다'); }, function (er) { S.busy = false; b.disabled = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '공유하지 못했습니다'); }); }
    if (b.hasAttribute('data-shareone')) { var rid = b.getAttribute('data-shareone'), Ls = spaces().filter(function (x) { return ledOf(x); });
      if (!X.srcOk) return toast('공유 기능을 준비하고 있습니다. 서버 준비가 끝나면 쓸 수 있습니다');
      return openSheet('<span class="grip"></span><div class="sh-h"><b>어느 공간에 공유합니까?</b>' + XB + '</div><span class="sub">고른 공간 사람들이 이 기록을 봅니다. 내 가계부에서 수정 · 삭제하면 그 공간에서도 함께 바뀝니다.</span>' + Ls.map(function (x) { return '<button type="button" class="opt" data-shto="' + esc(ledOf(x)) + '" data-rid="' + esc(rid) + '">' + avatar(x.kind, 36, x.id) + '<b style="flex:1">' + esc(x.name) + '</b><span aria-hidden="true">›</span></button>'; }).join('')); }
    if (b.hasAttribute('data-shto')) { if (S.busy) return; S.busy = true; return shareTo(b.getAttribute('data-shto'), [b.getAttribute('data-rid')]).then(function (n) { S.busy = false; closeSheet(); render(); toast(n ? '공유했습니다' : '이미 공유한 기록입니다'); }, function (er) { S.busy = false; toast((er && er.message && /[가-힣]/.test(er.message)) ? er.message : '공유하지 못했습니다'); }); }
    if (b.hasAttribute('data-sdm') && S.sd) { var sm = new Date(+S.sd.ym.slice(0, 4), +S.sd.ym.slice(5, 7) - 1 + +b.getAttribute('data-sdm'), 1); S.sd.ym = dk(sm).slice(0, 7); return sdPaint(); }
    if (b.hasAttribute('data-sdwho') && S.sd) { S.sd.who = b.getAttribute('data-sdwho'); S.sd.cat = ''; return sdPaint(); }
    if (b.hasAttribute('data-sdcat') && S.sd) { S.sd.cat = b.getAttribute('data-sdcat'); return sdPaint(); }
    if (b.hasAttribute('data-sdpay') && S.sd) { S.sd.pay = b.getAttribute('data-sdpay'); return sdPaint(); }
    if (b.hasAttribute('data-sdsort') && S.sd) { S.sd.sort = b.getAttribute('data-sdsort'); return sdPaint(); }
    if (b.hasAttribute('data-sdfix') && S.sd) { S.sd.fixed = b.getAttribute('data-sdfix') === '1'; return sdPaint(); }
    if (b.hasAttribute('data-acat')) { S.acat = b.getAttribute('data-acat') || ''; return render(); }
    if (b.hasAttribute('data-asort')) { S.asort = b.getAttribute('data-asort'); return render(); }
    if (b.hasAttribute('data-aspf')) { S.aspf = b.getAttribute('data-aspf') || ''; return render(); }
    if (b.hasAttribute('data-aspace')) { $('fASp').value = b.getAttribute('data-aspace'); [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return; }
    if (b.hasAttribute('data-i2bsp')) { [].forEach.call(b.parentNode.children, function (x) { var o = x === b; x.classList.toggle('on', o); x.setAttribute('aria-pressed', o); }); return; }
    if (b.hasAttribute('data-fxselon')) { S.fxsel = {}; return render(); }
    if (b.hasAttribute('data-fxselx')) { S.fxsel = null; return render(); }
    if (b.hasAttribute('data-fxsel')) { var fxi = b.getAttribute('data-fxsel'); if (S.fxsel) { if (S.fxsel[fxi]) delete S.fxsel[fxi]; else S.fxsel[fxi] = 1; } return render(); }
    if (b.hasAttribute('data-fxseldel')) return delFixed(b);
    if (b.hasAttribute('data-mvrec')) return mvSheet(b.getAttribute('data-mvrec'));
    if (b.hasAttribute('data-mvrecto')) return mvDo(b.getAttribute('data-mvrecto'), b);
    if (b.hasAttribute('data-mvopen')) return moveSheet(b.getAttribute('data-mvopen'));
    if (b.hasAttribute('data-mvto')) return moveTo(b.getAttribute('data-mvto'), b);
    if (b.hasAttribute('data-bselon')) { S.bsel = {}; return render(); }
    if (b.hasAttribute('data-bselx')) { S.bsel = null; return render(); }
    if (b.hasAttribute('data-bselall')) { if (S.bsel) X.book.forEach(function (r) { if (inYM(r.date, S.mym)) S.bsel[r.id] = 1; }); return render(); }
    if (b.hasAttribute('data-bsel')) { var bi = b.getAttribute('data-bsel'); if (S.bsel) { if (S.bsel[bi]) delete S.bsel[bi]; else S.bsel[bi] = 1; } return render(); }
    if (b.hasAttribute('data-bbulk')) { S.bk = { pay: '', ck: '', pm: '', cat: '' }; return bulkSheet(); }
    if (b.hasAttribute('data-bkpm')) { var bm = pmList().filter(function (x) { return x.id === b.getAttribute('data-bkpm'); })[0]; if (bm) { if (S.bk.pm === bm.id) { S.bk.pm = ''; } else { S.bk.pm = bm.id; S.bk.pay = bm.pay; S.bk.ck = bm.ck || ''; } } return bulkSheet(); }
    if (b.hasAttribute('data-bkpay')) { S.bk.pm = ''; S.bk.pay = b.getAttribute('data-bkpay'); if (S.bk.pay !== 'card') S.bk.ck = ''; return bulkSheet(); }
    if (b.hasAttribute('data-bkcat')) { S.bk.cat = b.getAttribute('data-bkcat'); return bulkSheet(); }
    if (b.hasAttribute('data-bkck')) { S.bk.pm = ''; S.bk.ck = b.getAttribute('data-bkck'); return bulkSheet(); }
    if (b.hasAttribute('data-bkapply')) return bulkApply(b);
    if (b.hasAttribute('data-aselon')) { S.asel = {}; return render(); }
    if (b.hasAttribute('data-aselx')) { S.asel = null; return render(); }
    if (b.hasAttribute('data-asel')) { var ai = b.getAttribute('data-asel'); if (S.asel) { if (S.asel[ai]) delete S.asel[ai]; else S.asel[ai] = 1; } return render(); }
    if (b.hasAttribute('data-aseldel')) return delAssets(b);
    if (b.hasAttribute('data-repeat')) return doRepeat(b);
    if (b.hasAttribute('data-rgo')) { S.asset = b.getAttribute('data-rgo'); render(); window.scrollTo(0, 0); return; }
    if (b.hasAttribute('data-market')) return addMarket(b);
    if (b.hasAttribute('data-dispose')) return sheetDispose();
    if (b.hasAttribute('data-dodispose')) return doDispose(b);
    if (b.hasAttribute('data-toasset')) return bookToAsset(b);
    if (b.hasAttribute('data-a2b')) return assetToBook(b.getAttribute('data-a2b'));
    if (b.hasAttribute('data-shtip')) return shTip();
    if (b.hasAttribute('data-goalfirst')) { var gs = spById(b.getAttribute('data-goalfirst')); if (gs) { closeSheet(); setSpace(gs.kind, gs.id); setTimeout(function () { sheetGoal(null); }, 60); } return; }
    if (b.hasAttribute('data-goalnew')) return OFF.goal ? null : sheetGoal(null);
    if (b.hasAttribute('data-goaled')) return sheetGoal(b.getAttribute('data-goaled'));
    if (b.hasAttribute('data-goaldep')) { S.gdep = null; return sheetGoalDep(b.getAttribute('data-goaldep')); }
    if (b.hasAttribute('data-gdepm')) { S.gdep.ym = b.getAttribute('data-gdepm'); return sheetGoalDep(S.gdep.id); }
    if (b.hasAttribute('data-gdepsave')) return goalDepSave(b);
    if (b.hasAttribute('data-fxfirst')) return fxFirstSave();
    if (b.hasAttribute('data-gdepfill')) { var gi = $('gDep'); if (gi) { fillV('gDep', b.getAttribute('data-gdepfill')); gi.focus(); } return; }
    if (b.hasAttribute('data-goalsave')) return goalSave(b);
    if (b.hasAttribute('data-goaldel')) return goalDel(b);
    if (b.hasAttribute('data-trash')) return sheetTrash();
    if (b.hasAttribute('data-famperm')) return sheetFamPerm(b.getAttribute('data-famperm'));
    if (b.hasAttribute('data-memperm')) return sheetFamPerm('', b.getAttribute('data-memperm'), b.getAttribute('data-nm') || '');
    if (b.hasAttribute('data-fpk')) return fpToggle(b);
    if (b.hasAttribute('data-ehide')) return sheetEntHide(b.getAttribute('data-ehide'));
    if (b.hasAttribute('data-ehk')) return ehToggle(b.getAttribute('data-ehk'));
    if (b.hasAttribute('data-ehsave')) return ehSave(b);
    if (b.hasAttribute('data-fpermv')) { S.fperm.lv = b.getAttribute('data-fpermv'); [].forEach.call(b.parentNode.querySelectorAll('[data-fpermv]'), function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }); return; }
    if (b.hasAttribute('data-fpermsave')) return famPermSave(b);
    if (b.hasAttribute('data-benpick')) return benPick(b);
    if (b.hasAttribute('data-cashpick')) return cashPick(b);
    if (b.hasAttribute('data-cashmode')) return cashMode(b);
    if (b.hasAttribute('data-sur')) return sheetSurplus(b.getAttribute('data-sur'));
    if (b.hasAttribute('data-sursave')) return surSave(b);
    if (b.hasAttribute('data-surto')) { S.surTo = b.getAttribute('data-surto'); document.querySelectorAll('[data-surto]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); var sa = $('surA'); if (sa) sa.innerHTML = surAssetPick(); return; }
    if (b.hasAttribute('data-obgo')) return obFlush();
    if (b.hasAttribute('data-fxhgo')) return fxHintGo(b.getAttribute('data-fxhgo'));
    if (b.hasAttribute('data-fxhno')) { var fi0 = {}; try { fi0 = JSON.parse(localStorage.getItem(fxHintIgnKey()) || '{}') || {}; } catch (e) {} fi0[b.getAttribute('data-fxhno')] = 1; try { localStorage.setItem(fxHintIgnKey(), JSON.stringify(fi0)); } catch (e) {} render(); return toast('다시 묻지 않습니다'); }
    if (b.hasAttribute('data-dupdel')) return dupDel(b);
    if (b.hasAttribute('data-dupsone')) return dupOne(b);
    if (b.hasAttribute('data-dupskeep')) return dupKeep(b.getAttribute('data-dupskeep'));
    if (b.hasAttribute('data-dupign')) { var ig = dupIgn(); ig[b.getAttribute('data-dupign')] = 1; try { localStorage.setItem(dupIgnKey(), JSON.stringify(ig)); } catch (e) {} render(); return toast('다시 묻지 않습니다'); }
    if (b.hasAttribute('data-untrash')) return untrash(b);
    if (b.hasAttribute('data-trashclr')) { if (b.getAttribute('data-armed') !== '1') { b.setAttribute('data-armed', '1'); b.textContent = '한 번 더 누르면 비웁니다 · 되살릴 수 없습니다'; return; } trashSave([]); closeSheet(); render(); return toast('휴지통을 비웠습니다'); }
    if (b.hasAttribute('data-fixinc')) return sheetFixInc(b.getAttribute('data-fixinc'));
    if (b.hasAttribute('data-fik') || b.hasAttribute('data-fisave') || b.hasAttribute('data-fiend') || b.hasAttribute('data-fidel')) return fixIncAct(b);
    if (b.hasAttribute('data-goalbud')) return goalBudget(b);
    if (b.hasAttribute('data-goalk')) { S.goal.kind = b.getAttribute('data-goalk'); [].forEach.call(b.parentNode.children, function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); var bz = spById(S.goal.sid).kind === 'store'; $('goalNameW').hidden = S.goal.kind !== 'custom'; $('gAmtL').textContent = goalAmtLabel(bz, S.goal.kind); $('goalSavedW').hidden = bz && /profit|sales|cost/.test(S.goal.kind); return; }
    if (b.hasAttribute('data-newasset')) return OFF.asset ? null : editAsset(null);
    if (b.hasAttribute('data-egive')) return editGive(b.getAttribute('data-egive'));
    if (b.hasAttribute('data-ebiz')) return editBiz(b.getAttribute('data-ebiz'));
    if (b.hasAttribute('data-eitem')) return editItem(b.getAttribute('data-eitem'));
    if (b.hasAttribute('data-item2book')) return item2book(b);
    if (b.hasAttribute('data-newtask')) return newTask(b.getAttribute('data-newtask'));
    if (b.hasAttribute('data-eplan')) return editPlan(b.getAttribute('data-eplan'));
    if (b.hasAttribute('data-planstatus')) return planStatus(b.getAttribute('data-planstatus'));
    if (b.hasAttribute('data-newcal')) return newCal();
    if (b.hasAttribute('data-lockcal')) return lockOpen();
    if (b.hasAttribute('data-lksave')) return lockSave();
    if (b.hasAttribute('data-lkos')) return lkOs(b.getAttribute('data-lkos'));
    if (b.hasAttribute('data-lkset')) { var lv = b.getAttribute('data-v'); return lockSet(b.getAttribute('data-lkset'), /^\d+$/.test(lv) ? +lv : lv); }
    if (b.hasAttribute('data-vcal')) return viewCal(b.getAttribute('data-vcal'));
    if (b.hasAttribute('data-calsp')) {   /* 누를 때마다 그 공간을 넣고 뺌(하나는 남김) — 창은 닫지 않음 */
      var cid = S.edit, sid = b.getAttribute('data-calsp'), cc0 = X.cal.filter(function (x) { return x.id === cid; })[0]; if (!cc0) return;
      var cur = calSpaces(cc0).slice(), ix = cur.indexOf(sid), add = ix < 0; if (add) cur.push(sid); else { if (cur.length < 2) return toast('한 곳은 골라 두어야 합니다'); cur.splice(ix, 1); }
      b.disabled = true; calSet(cid, cur).then(function () { if (C.on) C.on[calSpace(cc0)] = true; render(); if (S.edit === cid && !$('sheetWrap').hidden) viewCal(cid); toast(add ? spName(sid) + ' 공간에도 보입니다' : spName(sid) + ' 공간에서 뺐습니다'); }).catch(function () { b.disabled = false; toast('바꾸지 못했습니다. 잠시 뒤 다시 시도해 주시길 바랍니다'); }); return; }
    if (b.hasAttribute('data-newcalsp')) { var f0 = $('fCalSp'), L0 = String(f0.value || '').split(',').filter(Boolean), s0 = b.getAttribute('data-newcalsp'), i0 = L0.indexOf(s0); if (i0 < 0) L0.push(s0); else { if (L0.length < 2) return toast('한 곳은 골라 두어야 합니다'); L0.splice(i0, 1); } f0.value = L0.join(','); [].forEach.call(b.parentNode.children, function (x) { var on = L0.indexOf(x.getAttribute('data-newcalsp')) >= 0; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); return; }
    if (b.hasAttribute('data-spbud-save')) return saveSpBudget(b.getAttribute('data-spbud-save'), b);
    if (b.hasAttribute('data-spbud')) return sheetSpBudget(b.getAttribute('data-spbud'));
    if (b.hasAttribute('data-calday')) { var cd = b.getAttribute('data-calday'); closeSheet(); if (okDate(cd)) { C.sel = cd; C.y = +cd.slice(0, 4); C.m = +cd.slice(5, 7) - 1; } C.on = { me: true, fam: true, store: true }; return go('cal'); }
    if (b.hasAttribute('data-delcal')) { S.edit = b.getAttribute('data-delcal'); return del('cal', b); }
    if (b.hasAttribute('data-invite')) return sheetInvite();
    if (b.hasAttribute('data-addok')) return addLinked(b);
    if (b.hasAttribute('data-addinv')) return inviteLinked(b);
    if (b.hasAttribute('data-binvrs')) return invResend(b);
    if (b.hasAttribute('data-addmem')) { if (b.getAttribute('data-addmem') === 'store' || (S.sp === 'fam' && curSpace() && curSpace().led)) return sheetAddMember(); return toast('먼저 그 공간에서 「이 공간 가계부 만들기」를 누르시길 바랍니다'); }
    if (b.hasAttribute('data-newbiz')) return sheetNewBiz();
    if (b.hasAttribute('data-newcat')) { S.catBack = b.getAttribute('data-newcat') === 'back'; return sheetNewCat(); }
    if (b.hasAttribute('data-draw')) return sheetDraw();
    if (b.hasAttribute('data-drawed')) return sheetDraw(b.getAttribute('data-drawed'));
    if (b.hasAttribute('data-drawdel')) return drawDel(b);
    if (b.hasAttribute('data-upd')) return upd(b.getAttribute('data-upd'), b);
    if (b.hasAttribute('data-delplan')) { if (!b.getAttribute('data-sure')) { b.setAttribute('data-sure', '1'); b.textContent = '한 번 더 누르면 할 일 · 지출과 함께 삭제'; return; } S.edit = b.getAttribute('data-delplan'); return del('plan', b); }   /* 계획 화면 밖에서 바로 삭제(2026-11-20 대표 「삭제를 밖에다가 빼 줘」) — 두 번 눌러야 */
    if (b.hasAttribute('data-ipdel')) return ipDel(b);
    if (b.hasAttribute('data-ipopen')) return sheetIp(b.getAttribute('data-ipopen'));
    if (b.hasAttribute('data-iplater')) return ipLater(b);
    if (b.hasAttribute('data-del')) return del(b.getAttribute('data-del'), b);
    if (b.hasAttribute('data-nrep')) return noteReport(b.getAttribute('data-nrep'), b);
    if (b.hasAttribute('data-nblock')) return noteBlock(b.getAttribute('data-nblock'), b.getAttribute('data-nbname'), b);
    if (b.hasAttribute('data-nunblock')) { noteBlockSet([]); toast('차단을 해제했습니다'); if (S.note) sheetNote(S.note.v, S.note.label); return; }
    if (b.hasAttribute('data-endfixed')) return endFixed(b);
    if (b.hasAttribute('data-hadd')) return histAdd(b);
    if (b.hasAttribute('data-hdel')) return histDel(b);
    if (b.hasAttribute('data-hsame')) return histToSame(b);
    if (b.hasAttribute('data-hconv')) return histConvert(b);
    if (b.hasAttribute('data-hall')) { var ha = X.assets.filter(function (x) { return x.id === b.getAttribute('data-hall'); })[0]; S.histAll = S.histAll === b.getAttribute('data-hall') ? null : b.getAttribute('data-hall'); if (ha) histReopen(ha); return; }
    if (b.hasAttribute('data-copy')) { var lk = b.getAttribute('data-copy'); try { navigator.clipboard.writeText(lk).then(function () { toast('링크를 복사했습니다'); }, function () { toast('복사하지 못했습니다. 링크를 길게 눌러 복사해 주시길 바랍니다'); }); } catch (x) { toast('복사하지 못했습니다'); } return; }
    if (b.hasAttribute('data-cal')) { C.on = S.sp === 'all' ? { me: true, fam: true, store: true } : { me: S.sp === 'me', fam: S.sp === 'fam', store: S.sp === 'store' }; return go('cal'); }
    if (b.hasAttribute('data-con')) { var ck = b.getAttribute('data-con'); C.on[ck] = !C.on[ck]; return render(); }
    if (b.hasAttribute('data-mon')) { C.m += +b.getAttribute('data-mon'); if (C.m < 0) { C.m = 11; C.y--; } if (C.m > 11) { C.m = 0; C.y++; } return render(); }
    if (b.hasAttribute('data-day')) { C.sel = b.getAttribute('data-day'); return render(); }
    if (b.hasAttribute('data-look')) { closeSheet(); if (S.sp === 'all') setSpace('fam'); tabOn('settings'); return go('settings'); }
    if (b.hasAttribute('data-icon')) { curLook().icon = b.getAttribute('data-icon'); curLook().photo = ''; saveLook(); topMark(); return render(); }
    if (b.hasAttribute('data-nophoto')) { curLook().photo = ''; saveLook(); topMark(); return render(); }
    if (b.hasAttribute('data-color')) { curLook().color = b.getAttribute('data-color'); saveLook(); applyColors(); topMark(); return render(); }
  });
  document.addEventListener('paste', function (e) { if (e.target && e.target.id === 'bkText') setTimeout(function () { if (val('bkText')) bulkCheck(); }, 60); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.hasAttribute && t.hasAttribute('data-lkmoney')) { lockSet('money', t.checked ? 1 : 0); return; }
    if (t.id === 'bkFile' && t.files && t.files[0]) { var f0 = t.files[0]; t.value = ''; f0.text().then(function (tx) { $('bkText').value = tx; bulkCheck(); }); return; }
    if (t.id === 'photoIn' && t.files && t.files[0]) {
      if (!/^image\//.test(t.files[0].type)) return toast('그림 파일만 고를 수 있습니다');
      var lk0 = curLook(); shrink(t.files[0]).then(function (u) { lk0.photo = u; saveLook(); topMark(); render(); }, function (er) { toast(er.message); });
      return;
    }
    if (t.id === 'colorIn') { curLook().color = t.value; saveLook(); applyColors(); topMark(); return render(); }
    if (t.hasAttribute && t.hasAttribute('data-share')) return setShare(t);
    if (t.id === 'dMethod') return sheetDispose(t.value);
    if (t.id === 'pidSel') { lsSet('semteo.pid', t.value); X.loaded = false; render(); load(['biz']).then(render); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheetWrap').hidden) closeSheet(); });
  /* 다른 화면(가계부 등)에서 적고 돌아오면 다시 불러옵니다 */
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && X.loaded && !S.busy && $('sheetWrap').hidden) load().then(render); });

  /* ---------- 들어오기 (2026-11-19 대표 지시: 가계부 · 계획서 · 매출·손익 · 캘린더를 가록 안에서 하나로 — 회원에게 엶) ----------
     · 가계부를 쓸 수 있는 계정만 들어옵니다(다른 서비스 화면과 같은 기준 my_service_access). 기록 자체는 서버가 계정별로 한 번 더 지킵니다.
     · 매출·손익 · 경조사 · 계획서는 그 서비스를 쓸 수 있는 계정에만 적는 길을 보여 줍니다(ACC). */
  var ACC = { asset: true, business: true, envelope: true, project: true };
  /* 기능 도움말(help/ctx.js)이 읽기만 하는 창 — 지금 공간 · 화면 · 권한 · 기록 수(2026-11-20) */
  window.DS_LEDGER = { ready: function () { return !!X.loaded && !$('app').hidden; }, evPlans: function () { return (X.proj || []).filter(evPlan).length; }, sp: function () { return S.sp; }, view: function () { return S.view; }, acc: function () { return ACC; },
    n: function (k) { return ({ book: X.book.length, assets: X.assets.length, proj: X.proj.length, biz: X.biz.length, give: X.env.length, cal: X.cal.length })[k] || 0; },
    spaces: function () { try { return spaces().map(function (x) { return { id: x.id, kind: x.kind, led: !!ledOf(x) }; }); } catch (e) { return []; } },
    /* 기록 신호(ledger/signals.js)가 읽기만 하는 창 — 나의 가계부 줄 · 이번 달 고정비(이름 · 금액 · 결제일) · 분류 이름 */
    /* 카드 실적 신호용(읽기만): 구간이 있는 카드마다 이번 달 실적 · 다음 구간 */
    cardTiers: function () { try { if (OFF.pay) return []; return pmList().map(function (m) { var c = benCalc(m, YM); if (!c) return null; var b = c.b, T = (b.tiers && b.tiers.length) ? b.tiers : (b.minPrev ? [{ min: b.minPrev, cap: b.cap || 0 }] : []); if (!T.length) return null; var got = -1; T.forEach(function (t, i) { if (c.cur >= t.min) got = i; }); var nx = got < T.length - 1 ? T[got + 1] : null; return { name: m.name, cur: c.cur, got: got, n: T.length, next: nx ? nx.min : 0, nextCap: nx ? nx.cap || 0 : 0 }; }).filter(Boolean); } catch (e) { return []; } },
    sig: function () { var y = NOW.getFullYear(), m = NOW.getMonth() + 1; return { book: X.book, fixed: (function () { try { return fixedLines().map(function (l) { var cyc = l.a.billingCycle || 'monthly'; return { name: l.name, amount: l.loan ? 0 : fixedMonth(l.a, y, m), day: +l.a.billingDay || 0, yearly: cyc === 'yearly' || l.a.amountVariability === 'yearly' }; }); } catch (e) { return []; } })(),
      /* 나눠 갚기 · 나눠 받기의 다음 회차(2026-11-23 대표 「빌린 돈 상환 알림」) — 사람마다 아직 끝나지 않은 가장 이른 회차 하나 */
      loans: (function () { try { if (OFF.lp) return []; var seen = {}, out = []; X.env.forEach(function (r) { var g = gType(r); if (r._sh || !(X.lplan || {})[r.id] || LOANG.indexOf(g) < 0) return; var key = g + '|' + r.person; if (seen[key]) return; seen[key] = 1; var P = lpPerson(g, r.person); if (!P || !P.next) return; out.push({ g: g, p: r.person, k: P.next.k, n: P.next.n, d: P.next.d, amt: +P.next.amt || 0, late: P.next.d < TODAY }); }); return out; } catch (e) { return []; } })() }; },
    goGive: function () { S.giveType = '전체'; S.gKind = ''; go('give'); },
    /* 새 틀(galog-shell.js): 하단바 「일정」 · 기록 탭 「돈」이 가계부 화면을 엶 */
    show: function (v) { if (!X.loaded) return; if (v === 'cal') { C.sel = TODAY; C.on = C.on || { me: true, fam: true, store: true }; return go('cal'); } if (v === 'give') { S.giveType = '전체'; S.gKind = ''; return go('give'); }
      if (v === 'money') v = 'manage'; if (['manage', 'report', 'settings'].indexOf(v) >= 0) { if (S.sp !== 'me') setSpace('me'); tabOn(v); go(v); } },
    catName: function (k) { return nameIn(EXP.concat(INC), k) || k; } };
  function deny() { location.replace('/account.html'); }
  async function mfaNeed() {
    try { if (!sb.auth.mfa) return false; var r = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); var d = r && r.data; return !!(d && d.nextLevel === 'aal2' && d.currentLevel !== 'aal2'); } catch (e) { return false; }
  }
  function mfaAsk() {
    var g = $('gate'); if (g) g.hidden = true;
    var ov = document.createElement('div'); ov.id = 'mfaGate'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '2단계 인증');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:var(--u-bg);color:var(--u-ink);display:flex;align-items:center;justify-content:center;padding:20px';
    ov.innerHTML = '<div class="card" style="width:100%;max-width:380px;gap:10px;padding:26px 22px">'
      + '<b style="font-size:18px">2단계 인증</b><span class="sub">이 계정은 2단계 인증이 켜져 있습니다. 인증 앱에 보이는 6자리 숫자를 입력하시면 기록이 열립니다.</span>'
      + '<input id="mfaCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" aria-label="인증 코드 6자리" style="width:100%;font:inherit;font-size:24px;letter-spacing:.4em;text-align:center;padding:12px;border-radius:14px;border:1px solid var(--u-hair2);background:var(--u-surf);color:var(--u-ink)">'
      + '<span id="mfaMsg" role="alert" class="sub" style="min-height:1.4em"></span>'
      + '<div class="grid2"><button type="button" class="btn ghost" id="mfaOut">로그아웃</button><button type="button" class="btn" id="mfaOk">확인</button></div></div>';
    document.body.appendChild(ov);
    var inp = $('mfaCode'), msg = $('mfaMsg'), busy = false; try { inp.focus(); } catch (e) {}
    async function ok() {
      var c = String(inp.value || '').replace(/\D/g, ''); if (busy) return;
      if (c.length !== 6) { msg.textContent = '6자리 숫자를 입력해 주시길 바랍니다.'; return; }
      busy = true; msg.textContent = '확인하는 중입니다';
      try {
        var f = await sb.auth.mfa.listFactors(), l = ((f && f.data && f.data.totp) || []).filter(function (x) { return x.status === 'verified'; });
        if (!l.length) throw new Error('nofactor');
        var ch = await sb.auth.mfa.challenge({ factorId: l[0].id }); if (ch.error) throw ch.error;
        var v = await sb.auth.mfa.verify({ factorId: l[0].id, challengeId: ch.data.id, code: c }); if (v.error) throw v.error;
        msg.textContent = '확인했습니다'; setTimeout(function () { location.reload(); }, 250);
      } catch (e) { busy = false; inp.value = ''; try { inp.focus(); } catch (e2) {} msg.textContent = e && e.message === 'nofactor' ? '등록된 인증 앱을 찾지 못했습니다. 로그아웃한 뒤 다시 로그인해 주시길 바랍니다.' : '코드가 맞지 않습니다. 다시 입력해 주시길 바랍니다.'; }
    }
    $('mfaOk').onclick = ok; inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') ok(); }); inp.addEventListener('input', function () { if (String(inp.value).replace(/\D/g, '').length === 6) ok(); });
    $('mfaOut').onclick = function () { sb.auth.signOut().catch(function () {}).then(function () { location.replace('/login.html'); }); };
  }
  (async function () {
    try {
      if (!window.supabase) return deny();
      sb = window.supabase.createClient('https://rnyfvhttbqkuaixotloc.supabase.co', 'sb_publishable_ORQT2nyVAI9mWN151sAc8A_leBcX5f-');
      var s = await sb.auth.getSession();
      if (!(s && s.data && s.data.session)) return location.replace('/login.html?next=' + encodeURIComponent(location.pathname + location.search));
      /* 2단계 인증을 켠 계정인데 이번 로그인이 코드 입력 전이면, 서버가 기록을 내주지 않아 빈 화면처럼 보입니다(2026-11-20 대표 「2단계 인증 창부터 띄워야지」).
         그래서 기록을 읽기 전에 코드 입력 창부터 띄우고, 맞으면 새로 엽니다 */
      if (await mfaNeed()) return mfaAsk();
      var pAcc = sb.rpc('my_service_access');   /* 2026-11-28 대표 「로딩 시간이 길다」: 이용 권한 확인을 기다리지 않고 화면 · 기록 불러오기와 함께 */
      var accOk = function (a) {
      if (a && !a.error && Array.isArray(a.data)) {
        var m = {}; a.data.forEach(function (r) { if (r && r.service_key) m[r.service_key] = r.allowed === true; });
        ACC = { asset: m.asset === true, business: m.business === true, envelope: m.envelope === true, project: m.project === undefined ? (m.asset === true) : m.project === true };
        if (!ACC.asset) { deny(); return false; }
      }
      return true; };
      var u = s.data.session.user || {}, md = u.user_metadata || {};
      UID = u.id; ME.email = u.email || ''; ME.name = String(md.display_name || md.full_name || md.name || ME.email.split('@')[0] || '');
      $('acBtn').textContent = initial();
      try { if (window.DS_FX) { window.addEventListener('ds-fx', function () { try { render(); } catch (e) {} }); DS_FX.pull(sb).then(function () { setTimeout(fxAsk, 1800); return DS_FX.load(); }); } } catch (e) {}   /* 기본 통화(2026-11-24) */
      try { if (window.DS_EARLY) { window.addEventListener('ds-early', function () { try { render(); } catch (e) {} }); DS_EARLY.check(sb); } } catch (e) {}   /* 12월 기능 시험 계정(2026-11-24) */
      /* 빨간 점은 화면에 보이는 안 읽은 알림만 셉니다 — 감춘 예전 알림(체험 · 플랜 등)까지 세어 점만 뜨고 목록은 비던 것(2026-11-20 대표 지적, global-nav POP_OLD 와 같은 기준) */
      try { sb.rpc('my_notifications').then(function (r) { if ((r && !r.error ? (r.data || []) : []).filter(function (n) { return !n.read_at && !/칭호|크레딧|공방|챌린지|이용 권한이 추가됐습니다|무료 체험|체험이 (시작|끝)|DATASMITH에 오신 것을 환영|플랜/.test(String(n.title || '')) && !/^\/(workshop|community)(\/|$)/.test(String(n.href || '')); }).length > 0) $('bellDot').hidden = false; }, function () {}); } catch (e2) {}
      applyColors();
      S.mym = YM; $('gate').hidden = true; $('app').hidden = false; setSpace('all');
      window.DS_HOME = Object.assign(window.DS_HOME || {}, { sb: sb, uid: UID, access: ACC });
      window.__dsA2hsUid = UID; try { if (window.__dsA2hs) window.__dsA2hs(UID); } catch (e3) {}   /* 홈 화면 추가 · 즐겨찾기 안내(install-prompt.js)는 로그인한 뒤에만 */   /* 한 줄 기록(datasmith-qa.js)이 일정 · 메모를 바로 남기고 내 기록 이름을 읽게 */
      var pLoad = load();
      if (!accOk(await pAcc)) return;
      window.DS_HOME.access = ACC;
      await pLoad; render(); qaHandoff(); tplOpen(); addOpen(); inviteOpen(); famJoinOpen();
      noteCounts(true).then(function () { if (NOTE.on) render();
        var nq = null; try { nq = new URLSearchParams(location.search).get('note'); } catch (e) {}
        var pq2 = null; try { pq2 = new URLSearchParams(location.search).get('plan'); } catch (e) {}
        if (pq2 && X.proj.some(function (x) { return x.id === pq2; })) { S.plan = pq2; go('plan'); try { history.replaceState(null, '', location.pathname); } catch (e) {} }
        if (nq && NOTE.on) { var nt = nParse(nq); if (nt.scope === 'proj') { S.plan = nt.profile; S.view = 'plan'; render(); } else if (nt.scope === 'biz') { var nsp = spaces().filter(function (x) { return x.led === nt.profile; })[0]; if (nsp) setSpace(nsp.kind, nsp.id); else setSpace('store'); }   /* 가족 · 모임 공간의 말풍선 알림은 그 공간으로(예전에는 늘 사업 공간) */ else if (nt.owner && nt.owner !== UID) setSpace('fam'); sheetNote(nq); try { history.replaceState(null, '', location.pathname); } catch (e) {} } });
    } catch (err) { location.replace('/'); }
  })();
  /* 공간 순서: 꾹 눌러 위아래로 옮기기(2026-11-23 대표 「꾹 눌러서 위아래 배치」 — 화살표 단추 대신).
     0.35초 누르면 줄이 떠오르고, 손가락을 따라 다른 줄과 자리를 바꿈. 놓으면 바뀐 순서만 저장(saveSpaces). 화살표 단추는 화면 읽기 · 키보드용으로 숨겨 둠. */
  (function () {
    var D = null, T = null, sx = 0, sy = 0, eat = false;
    function rows(list) { return [].slice.call(list.querySelectorAll(':scope > .sprow')); }
    function end(save) {
      clearTimeout(T); T = null; if (!D) return; var d = D; D = null;
      d.row.classList.remove('spdrag'); d.row.style.transform = ''; d.list.classList.remove('spdragging');
      var ids = rows(d.list).map(function (r) { return r.getAttribute('data-spid'); });
      if (!save || ids.join() === d.before) return;
      var L0 = spaces(), L2 = ids.map(function (id) { return L0.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
      if (L2.length !== L0.length || S.busy) { sheetSpaceList(); return; }
      S.busy = true;
      saveSpaces(L2).then(function () { S.busy = false; render(); sheetSpaceList(); toast('순서를 바꿨습니다'); }, function () { S.busy = false; sheetSpaceList(); toast('순서를 바꾸지 못했습니다. 잠시 뒤 다시 해 주시길 바랍니다'); });
    }
    document.addEventListener('pointerdown', function (e) {
      var row = e.target.closest && e.target.closest('[data-sporder] > .sprow'); if (!row || e.button > 0) return;
      var list = row.parentNode; if (rows(list).length < 2) return;
      sx = e.clientX; sy = e.clientY; clearTimeout(T);
      T = setTimeout(function () {
        D = { row: row, list: list, y0: sy, before: rows(list).map(function (r) { return r.getAttribute('data-spid'); }).join() };
        row.classList.add('spdrag'); list.classList.add('spdragging'); eat = true;
        try { navigator.vibrate && navigator.vibrate(12); } catch (x) {}
      }, 350);
    });
    document.addEventListener('pointermove', function (e) {
      if (T && !D && (Math.abs(e.clientX - sx) > 8 || Math.abs(e.clientY - sy) > 8)) { clearTimeout(T); T = null; return; }
      if (!D) return;
      var dy = e.clientY - D.y0; D.row.style.transform = 'translateY(' + dy + 'px)';
      var R = rows(D.list), i = R.indexOf(D.row), r = D.row.getBoundingClientRect(), mid = r.top + r.height / 2;
      var prev = R[i - 1], next = R[i + 1];
      if (prev && mid < prev.getBoundingClientRect().top + prev.getBoundingClientRect().height / 2) { var h = prev.getBoundingClientRect().height; D.list.insertBefore(D.row, prev); D.y0 -= h; D.row.style.transform = 'translateY(' + (e.clientY - D.y0) + 'px)'; }
      else if (next && mid > next.getBoundingClientRect().top + next.getBoundingClientRect().height / 2) { var h2 = next.getBoundingClientRect().height; D.list.insertBefore(next, D.row); D.y0 += h2; D.row.style.transform = 'translateY(' + (e.clientY - D.y0) + 'px)'; }
    });
    document.addEventListener('touchmove', function (e) { if (D) e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerup', function () { if (T && !D) { clearTimeout(T); T = null; } end(true); if (eat) setTimeout(function () { eat = false; }, 80); });   /* 놓은 직후의 누름만 막고, 다음 누름은 그대로 */
    document.addEventListener('pointercancel', function () { end(false); });
    document.addEventListener('contextmenu', function (e) { if (e.target.closest && e.target.closest('[data-sporder] > .sprow')) e.preventDefault(); });
    document.addEventListener('click', function (e) { if (eat) { eat = false; if (e.target.closest && e.target.closest('[data-sporder]')) { e.preventDefault(); e.stopPropagation(); } } }, true);
  })();
  /* 주고받은 돈 · 종류 화면의 이름 찾기(2026-11-28) — 적는 대로 걸러 보이고 칸은 그대로 */
  document.addEventListener('input', function (e) { var t = e.target; if (!t || t.id !== 'fGq') return; S.gQ = t.value; var pos = t.selectionStart; render(); var n = document.getElementById('fGq'); if (n) { try { n.focus(); n.setSelectionRange(pos, pos); } catch (x) {} } });
})();
