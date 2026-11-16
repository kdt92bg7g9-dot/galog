/**/
(function () {
  const C = window.DATASMITH_CONFIG || {};
  const CLOUD = !!(C.supabaseUrl && C.supabaseAnonKey);
  const BASE = (C.supabaseUrl || '').replace(/\/$/, '');
  const LS_SES = 'pet.session.v2';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  /**/
  async function netRetry(fn, ok = true) {
    let last;
    for (let i = 0; i < (ok ? 3 : 1); i++) {
      try { return await fn(); } catch (e) {
        last = e;
        if (!(e instanceof TypeError)) throw e;   
        await new Promise(r => setTimeout(r, 500 + i * 900));
      }
    }
    throw last;
  }

  function human(msg) {
    const m = String(msg || '');
    if (/already registered|already been registered|User already exists/i.test(m)) return '이미 가입된 이메일입니다. 로그인하거나 비밀번호를 재설정해 주시길 바랍니다.';
    if (/Invalid login credentials/i.test(m)) return '이메일 또는 비밀번호가 맞지 않습니다.';
    if (/Email not confirmed/i.test(m)) return '메일 인증이 아직 안 됐습니다. 받은 메일함을 확인해 주시길 바랍니다.';
    if (/Password should be at least/i.test(m)) return '비밀번호는 6자 이상으로 입력해 주시길 바랍니다.';
    if (/invalid_code/i.test(m)) return '없는 코드입니다. 다시 확인해 주시길 바랍니다.';
    if (/own_code/i.test(m)) return '내 계정 코드입니다.';
    if (/no_pet/i.test(m)) return '상대 계정에 등록된 반려동물이 없습니다. 상대가 앱에서 반려동물을 만든 뒤 다시 시도해 주시길 바랍니다.';
    if (/no_selection/i.test(m)) return '선택한 반려동물이 없습니다. 1마리 이상 골라 주시길 바랍니다.';
    if (/not_authenticated/i.test(m)) return '로그인 시간이 지났습니다. 다시 로그인해 주시길 바랍니다.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '연결이 불안정합니다. 네트워크 상태를 확인해 주시길 바랍니다.';
    if (/rate limit|too many/i.test(m)) return '요청이 너무 많습니다. 잠시 후 다시 시도해 주시길 바랍니다.';
    if (/PGRST106|schema/i.test(m)) return 'API Settings > Exposed schemas 에 datasmith_pet 을 추가해야 합니다.';
    return m || '문제가 생겼습니다. 잠시 후 다시 시도해 주시길 바랍니다.';
  }

  const Auth = {
    cloud: CLOUD,
    account: null,
    session: null,
    pendingEmail: '',

    /**/
    setSession(s) {
      this.session = Object.assign({}, s, { expires_at: Date.now() + (s.expires_in || 3600) * 1000 });
      write(LS_SES, this.session);
    },
    clearSession() { this.session = null; try { localStorage.removeItem(LS_SES); } catch (e) {} },
    /**/
    async reentryState(email) {
      try {
        const em = String(email || '').trim().toLowerCase();
        if (!em) return { locked: false };
        return await this.authFetch('/rest/v1/rpc/account_reentry_state', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_email: em })
        }) || { locked: false };
      } catch (e) { return { locked: false }; }
    },
    /**/
    async portalSession() {
      try {
        for (let i = 0; i < 25 && !(window.supabase && window.supabase.createClient); i++) await new Promise(r => setTimeout(r, 120));
        if (!(window.supabase && window.supabase.createClient)) return null;
        const sbp = window.__dsGateSb || (window.__dsGateSb = window.supabase.createClient(BASE, C.supabaseAnonKey));
        const r = await sbp.auth.getSession();
        const ss = r && r.data && r.data.session;
        if (!ss || !ss.access_token) return null;
        return ss;
      } catch (e) { return null; }
    },
    takePortal(ss) {
      const left = ss.expires_at ? Math.max(60, ss.expires_at - Math.floor(Date.now() / 1000)) : 3000;
      this.setSession({ access_token: ss.access_token, refresh_token: '', expires_in: left });
    },
    async ensureToken() {
      if (!this.session) throw new Error('not_authenticated');
      if (this.session.expires_at && Date.now() < this.session.expires_at - 60000) return;
      { const ps = await this.portalSession(); if (ps) { this.takePortal(ps); return; } }
      if (!this.session.refresh_token) throw new Error('not_authenticated');
      const r = await netRetry(() => fetch(BASE + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: { apikey: C.supabaseAnonKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: this.session.refresh_token })
      }));
      if (!r.ok) { this.clearSession(); throw new Error('not_authenticated'); }
      this.setSession(await r.json());
    },
    async rest(path, opts) {
      await this.ensureToken();
      const o = Object.assign({}, opts || {});
      o.headers = Object.assign({
        apikey: C.supabaseAnonKey, 'Content-Type': 'application/json',
        'Accept-Profile': 'datasmith_pet', 'Content-Profile': 'datasmith_pet',
        Authorization: 'Bearer ' + this.session.access_token
      }, o.headers || {});
      const r = await netRetry(() => fetch(BASE + path, o), !o.method || /^GET$/i.test(o.method));
      const tx = await r.text();
      const data = tx ? JSON.parse(tx) : null;
      if (!r.ok) throw new Error((data && (data.message || data.error_description || data.msg || data.hint || data.error)) || ('HTTP ' + r.status));
      return data;
    },
    async authFetch(path, body, token) {
      const r = await fetch(BASE + path, {
        method: 'POST',
        headers: { apikey: C.supabaseAnonKey, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: JSON.stringify(body || {})
      });
      const tx = await r.text();
      const data = tx ? JSON.parse(tx) : {};
      if (!r.ok) throw new Error(data.msg || data.error_description || data.message || data.error || ('HTTP ' + r.status));
      return data;
    },

    /**/
    async init() {
      if (!CLOUD) return { setup: true };
      if (location.hash && /access_token=/.test(location.hash)) {
        const p = new URLSearchParams(location.hash.slice(1));
        const type = p.get('type') || '';
        
        
        if (type === 'recovery' || type === 'signup' || type === 'magiclink' || type === 'invite') {
          this.setSession({
            access_token: p.get('access_token'), refresh_token: p.get('refresh_token'),
            expires_in: Number(p.get('expires_in') || 3600)
          });
          history.replaceState(null, '', location.pathname + location.search);
          if (type === 'recovery') return { recovery: true };
          try {
            const user = await this.rest('/auth/v1/user');
            if (user && (user.email_confirmed_at || user.confirmed_at)) return await this.buildAccount(user.id, user.email, user.user_metadata && user.user_metadata.display_name);
            this.clearSession();
            return null;
          } catch (e) { this.clearSession(); }
        }
      }
      /**/
      try {
        const ps0 = await this.portalSession();
        if (ps0 && ps0.user && (ps0.user.email_confirmed_at || ps0.user.confirmed_at)) {
          this.takePortal(ps0);
          return await this.buildAccount(ps0.user.id, ps0.user.email, ps0.user.user_metadata && ps0.user.user_metadata.display_name);
        }
      } catch (e) { if (/\ud0c8\ud1f4 \ucc98\ub9ac\ub41c/.test(e && e.message)) throw e; if (e instanceof TypeError) return null; }
      const saved = read(LS_SES, null);
      if (!saved || !saved.access_token) {
        
        try {
          var shared = JSON.parse(localStorage.getItem('sb-ocxnznvfunoorxyrfjnl-auth-token') || 'null');
          if (shared && shared.access_token) {
            var ur = await netRetry(() => fetch(BASE + '/auth/v1/user', { headers: { apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + shared.access_token } }));
            if (ur.ok) {
              var ud = await ur.json();
              if (ud && ud.email_confirmed_at) {
                this.setSession({ access_token: shared.access_token, refresh_token: '', expires_in: Number(shared.expires_in || 3600) });
                return await this.buildAccount(ud.id, ud.email, ud.user_metadata && ud.user_metadata.display_name);
              }
            }
          }
        } catch (e) {}
        return this.forcePortalLogin();
      }
      this.session = saved;
      try {
        await this.ensureToken();
        const user = await this.rest('/auth/v1/user');
        if (!user || !user.email_confirmed_at) { this.clearSession(); return this.forcePortalLogin(); }
        return await this.buildAccount(user.id, user.email, user.user_metadata && user.user_metadata.display_name);
      } catch (e) { if (e instanceof TypeError) return null; /**/ this.clearSession(); return this.forcePortalLogin(); }
    },

    /**/
    async mfaPending() {
      try {
        const tok = this.session && this.session.access_token; if (!tok) return false;
        const r = await fetch(BASE + '/rest/v1/profiles?select=id&limit=1', { headers: { apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + tok } });
        if (r.status !== 403) return false;
        const d = await r.json().catch(() => null);
        return !!(d && (d.message === 'MFA_REQUIRED' || d.code === 'PT403'));
      } catch (e) { return false; }
    },
    showMfaWait() {
      try { document.documentElement.classList.remove('ds-boot'); } catch (e) {}
      const host = document.getElementById('auth'); if (!host) return;
      document.body.classList.add('locked'); host.hidden = false;
      host.innerHTML = '<div class="auth auth-setup"><section class="auth-panel" style="max-width:420px;margin:110px auto 0;padding:0 16px;text-align:center">'
        + '<h2 class="auth-h2" style="margin-bottom:8px">2단계 인증이 필요합니다</h2>'
        + '<p class="auth-lead" style="color:var(--ink-3);max-width:none;margin-bottom:16px">인증 앱의 6자리 숫자를 입력하면 화면이 열립니다. 입력 창이 보이지 않으면 아래 단추를 눌러 주시길 바랍니다.</p>'
        + '<a href="/account.html" class="btn btn-primary auth-submit" style="display:flex;align-items:center;justify-content:center;text-decoration:none;margin-bottom:10px">인증 코드 입력하러 가기</a>'
        + '<button type="button" class="btn btn-line" id="pMfaRetry" style="width:100%">다시 확인</button></section></div>';
      const rb = host.querySelector('#pMfaRetry'); if (rb) rb.onclick = function () { location.reload(); };
    },

    async buildAccount(id, email, name) {
    if (await this.mfaPending()) { try { sessionStorage.removeItem('pet.portalLoop'); } catch (e) {} this.showMfaWait(); return { redirect: true, mfa: true }; }
    try {
      const st = await this.reentryState(email);
      if (st && st.locked) {
        this.clearSession();
        const d = st.until ? new Date(st.until) : null;
        const df = d && !isNaN(d) ? (d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0')) : '7일 후';
        throw new Error('탈퇴 처리된 계정입니다. ' + df + '부터 다시 가입할 수 있습니다.');
      }
    } catch (e) { if (/\ud0c8\ud1f4 \ucc98\ub9ac\ub41c/.test(e && e.message)) throw e; }
      try { sessionStorage.removeItem('pet.portalLoop'); } catch (e) {}
      let profile = null;
      try {
        const rows = await this.rest('/rest/v1/profiles?id=eq.' + id + '&select=id,display_name,invite_code');
        profile = rows && rows[0];
      } catch (e) {}
      if (!profile) {
        try {
          const rows = await this.rest('/rest/v1/profiles', {
            method: 'POST', headers: { Prefer: 'return=representation' },
            body: JSON.stringify([{ id, display_name: name || (email || '').split('@')[0] }])
          });
          profile = rows && rows[0];
        } catch (e) {}
      }
      if (!profile) throw new Error('계정 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주시길 바랍니다.');
      let pet = null;
      try {
        const pets = await this.rest('/rest/v1/pets?select=id,name&order=created_at.asc&limit=1');
        pet = pets && pets[0];
      } catch (e) {}
      this.account = {
        id, email,
        name: profile.display_name || name || (email || '').split('@')[0],
        code: String(profile.invite_code || '').replace(/^\s*MOA-/i, 'DS-'),
        petId: pet ? pet.id : null,
        petName: pet ? pet.name : ''
      };
      return this.account;
    },

    /**/
    async signUp(f) {
      const email = (f.email || '').trim().toLowerCase();
      const pw = f.pw || '';
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('이메일 주소가 올바르지 않습니다.');
      if (pw.length < 6) throw new Error('비밀번호는 6자 이상으로 입력해 주시길 바랍니다.');
      const data = await this.authFetch('/auth/v1/signup', {
        email, password: pw,
        
        data: { display_name: (f.name || '').trim() || email.split('@')[0], app: 'pet' },
        
        email_redirect_to: (location.origin + location.pathname).replace(/index\.html$/, '')
      });
      this.pendingEmail = email;
      if (!data.access_token) return { verify: true, email };
      this.setSession(data);
      const acc = await this.buildAccount(data.user.id, data.user.email, f.name);
      if (!acc.petId && (f.petName || '').trim()) {
        try {
          const rows = await this.rest('/rest/v1/pets', {
            method: 'POST', headers: { Prefer: 'return=representation' },
            body: JSON.stringify([{ owner_id: data.user.id, name: f.petName.trim() }])
          });
          if (rows && rows[0]) { acc.petId = rows[0].id; acc.petName = rows[0].name; }
        } catch (e) {}
      }
      return acc;
    },

    async signIn(f) {
      const email = (f.email || '').trim().toLowerCase();
      const pw = f.pw || '';
      if (!email || !pw) throw new Error('이메일과 비밀번호를 입력해 주시길 바랍니다.');
      const data = await this.authFetch('/auth/v1/token?grant_type=password', { email, password: pw });
      this.setSession(data);
      return await this.buildAccount(data.user.id, data.user.email);
    },

    async resendVerify(email) {
      await this.authFetch('/auth/v1/resend', { type: 'signup', email: email || this.pendingEmail });
      return true;
    },
    async sendReset(email) {
      await this.authFetch('/auth/v1/recover', { email });
      return true;
    },
    async updatePassword(pw) {
      if (!pw || pw.length < 6) throw new Error('비밀번호는 6자 이상으로 입력해 주시길 바랍니다.');
      await this.ensureToken();
      const r = await fetch(BASE + '/auth/v1/user', {
        method: 'PUT',
        headers: { apikey: C.supabaseAnonKey, 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.session.access_token },
        body: JSON.stringify({ password: pw })
      });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.msg || d.message || '비밀번호를 바꾸지 못했습니다.'); }
      this.clearSession();
      return true;
    },
    async updateEmail(email) {
      const v = String(email || '').trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) throw new Error('이메일 주소가 올바르지 않습니다.');
      await this.ensureToken();
      const r = await fetch(BASE + '/auth/v1/user', {
        method: 'PUT',
        headers: { apikey: C.supabaseAnonKey, 'Content-Type': 'application/json', Authorization: 'Bearer ' + this.session.access_token },
        body: JSON.stringify({ email: v })
      });
      if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.msg || d.message || '이메일을 바꾸지 못했습니다.'); }
      return true;
    },
    async signOut() {
      try {
        if (this.session) await fetch(BASE + '/auth/v1/logout', { method: 'POST', headers: { apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + this.session.access_token } });
      } catch (e) {}
      this.clearSession(); this.account = null;
    },

    /**/
    async joinByCode(code, petIds) {
      return await this.rest('/rest/v1/rpc/join_household_by_code', { method: 'POST', body: JSON.stringify({ _code: (code || '').trim().toUpperCase(), _pet_ids: (petIds && petIds.length) ? petIds : null }) });
    },
    async previewHousehold(code) {
      return await this.rest('/rest/v1/rpc/household_preview_by_code', { method: 'POST', body: JSON.stringify({ _code: (code || '').trim().toUpperCase() }) });
    },
    async partnerStates(seen) { return await this.rest('/rest/v1/rpc/household_partner_states', { method: 'POST', body: JSON.stringify({ _seen: seen || {} }) }); },
    async householdLinks() { return await this.rest('/rest/v1/rpc/household_links', { method: 'POST', body: '{}' }); },
    async ownerState() { return await this.rest('/rest/v1/rpc/household_owner_state', { method: 'POST', body: '{}' }); },
    async leaveHousehold() { return await this.rest('/rest/v1/rpc/leave_household', { method: 'POST', body: '{}' }); },
    async rotateCode() {
      const rows = await this.rest('/rest/v1/rpc/rotate_invite_code', { method: 'POST', body: '{}' });
      return rows;
    },
    async deleteAccount() { return await this.rest('/rest/v1/rpc/delete_my_account', { method: 'POST', body: '{}' }); },

    /**/
    showSetup() {
      try { document.documentElement.classList.remove('ds-boot'); } catch (e) {}
      const host = document.getElementById('auth');
      if (!host) return;
      document.body.classList.add('locked');
      host.hidden = false;
      const cfg = `window.DATASMITH_CONFIG = {\n  supabaseUrl: 'https://ocxnznvfunoorxyrfjnl.supabase.co',\n  supabaseAnonKey: 'eyJ...'\n};`;
      host.innerHTML = `
<div class="auth auth-setup">
  <section class="auth-panel" style="max-width:720px">
    <div class="auth-brand" style="margin-bottom:24px"><div class="ko">DATASMITH<span>PET</span></div><div class="en">DATASMITH PET</div></div>
    <h1 style="font-size:26px;line-height:1.35;margin:0 0 10px">서버 연결이 필요합니다</h1>
    <p class="auth-lead" style="color:var(--ink-3);max-width:none">Pet은 계정과 기기 간 동기화에 Supabase를 씁니다. 아래 4단계를 마치면 이메일 인증 가입을 바로 쓸 수 있습니다.</p>
    <ol class="setup-steps">
      <li><b>1</b><div>supabase.com 에서 새 프로젝트를 만드시길 바랍니다 (무료).</div></li>
      <li><b>2</b><div>SQL Editor 에 <code>sql/supabase_all_in_one.sql</code> 전체를 붙여넣고 Run.</div></li>
      <li><b>3</b><div>Authentication → Providers → Email 활성화. <b>Confirm email</b> 을 켜 두시길 바랍니다.</div></li>
      <li><b>4</b><div>Project Settings → API 의 URL 과 anon key 를 <code>js/config.js</code> 에 넣으시길 바랍니다.</div></li>
    </ol>
    <pre class="setup-code">${esc(cfg)}</pre>
    <div class="row" style="gap:8px;margin-top:6px">
      <button class="btn btn-primary" id="setupCheck">연결 확인</button>
      <a class="btn btn-line" href="https://supabase.com/dashboard" target="_blank" rel="noopener">Supabase 열기</a>
    </div>
    <div class="auth-err" id="setupErr" style="margin-top:10px"></div>
  </section>
</div>`;
      const btn = host.querySelector('#setupCheck');
      btn.onclick = async () => {
        const err = host.querySelector('#setupErr');
        btn.disabled = true;
        err.textContent = '연결을 확인하고 있습니다';
        try {
          var C = window.DATASMITH_CONFIG || {};
          var r = await fetch((C.supabaseUrl || '') + '/rest/v1/', { headers: { apikey: C.supabaseAnonKey || '', Authorization: 'Bearer ' + (C.supabaseAnonKey || '') } });
          err.textContent = r.ok ? '연결됐습니다. 설정이 잘 저장돼 있습니다.' : '서버 응답 코드가 ' + r.status + '입니다. URL과 키를 다시 확인해 주시길 바랍니다.';
        } catch (ex) { err.textContent = '연결하지 못했습니다. 네트워크 상태와 설정 값을 확인해 주시길 바랍니다.'; }
        btn.disabled = false;
      };
    },

    forcePortalLogin() {
    try { var pl = Number(sessionStorage.getItem('pet.portalLoop') || 0); if (pl && Date.now() - pl < 20000) return null; sessionStorage.setItem('pet.portalLoop', String(Date.now())); } catch (e) {}
    try { location.replace('/login.html?next=' + encodeURIComponent(location.pathname + location.search + location.hash)); } catch (e) {}
    return { redirect: true };
  },
  showGate(mode) {
      try { document.documentElement.classList.remove('ds-boot'); } catch (e) {}
      const host = document.getElementById('auth');
      if (!host) return;
      document.body.classList.add('locked');
      host.hidden = false;
      /**/
      if (mode !== 'reset') {
        host.innerHTML = '<div class="auth auth-setup"><section class="auth-panel" style="max-width:420px;margin:110px auto 0;padding:0 16px;text-align:center">'
          + '<h2 class="auth-h2" style="margin-bottom:8px">로그인 상태를 확인하지 못했습니다</h2>'
          + '<p class="auth-lead" style="color:var(--ink-3);max-width:none;margin-bottom:16px">네트워크가 불안정하거나 로그인 시간이 지났을 수 있습니다. 다시 확인해 주시길 바랍니다.</p>'
          + '<button type="button" class="btn btn-primary auth-submit" id="pRetry" style="width:100%;margin-bottom:10px">다시 확인</button>'
          + '<a href="/login.html?next=%2Fpet%2F" class="btn btn-line" style="display:flex;align-items:center;justify-content:center;text-decoration:none">DATASMITH 로그인으로 이동</a></section></div>';
        var rb = host.querySelector('#pRetry');
        if (rb) rb.onclick = function () { try { sessionStorage.removeItem('pet.portalLoop'); } catch (e) {} location.reload(); };
        return;
      }
      let view = mode || 'signin'; if (view === 'signup') view = 'signin'; // [REENTRY]
      const err = '';

      const draw = (message) => {
        const tab = 'signin'; 
        host.innerHTML = `
<div class="auth">
  <section class="auth-side">
    <div class="auth-brand"><div class="ko">DATASMITH<span>PET</span></div><div class="en">DATASMITH PET</div></div>
    <h1>한 아이의 하루를<br>한 곳에 모읍니다.</h1>
    <p class="auth-lead">급여·산책·접종·몸무게·알러지까지. 기록이 쌓이면 조심할 점을 먼저 알려 드립니다.</p>
    <ul class="auth-list">
      <li><b>01</b><div>성분표를 붙이면 알러지 위험을 알려 줍니다</div></li>
      <li><b>02</b><div>접종을 저장하면 그날의 케어까지 안내합니다</div></li>
      <li><b>03</b><div>계정 코드로 보호자 둘이 같은 기록을 함께 봅니다</div></li>
    </ul>
    <div class="auth-foot">기록·분석은 참고용입니다. 진단과 처방은 수의사와 상담하시길 바랍니다.</div>
  </section>
  <section class="auth-panel">
    ${view === 'verify' ? verifyBox() : view === 'reset' ? resetBox() : `
    <a class="btn btn-primary auth-submit" style="display:block;text-align:center;margin-bottom:12px;text-decoration:none" href="/login.html?next=/pet/">DATASMITH 계정으로 계속</a>
      <div class="auth-tabs" style="opacity:.55">
      <button type="button" data-go="signin" class="${tab === 'signin' ? 'on' : ''}">로그인</button>
    </div>
    <form class="auth-form" id="authForm" novalidate>
      ${view === 'signup' ? `<label class="af"><span>보호자 이름</span><input class="input" name="name" placeholder="홍길동" autocomplete="name"></label>` : ''}
      <label class="af"><span>이메일</span><input class="input" name="email" type="email" placeholder="you@example.com" autocomplete="email" required></label>
      ${view !== 'forgot' ? `<label class="af"><span>비밀번호</span><input class="input" name="pw" type="password" placeholder="6자 이상" autocomplete="${view === 'signup' ? 'new-password' : 'current-password'}" required></label>` : ''}
      ${view === 'signup' ? `<label class="af"><span>반려동물 이름 <em>선택</em></span><input class="input" name="petName" placeholder="몽치"></label>` : ''}
      <div class="auth-err" id="authErr">${esc(message || '')}</div>
      <button class="btn btn-primary auth-submit" type="submit">${view === 'signup' ? '계정 생성하기' : view === 'forgot' ? '재설정 메일 받기' : '로그인'}</button>
      <div class="auth-note">
        ${view === 'signup' ? '가입하면 인증 메일을 보내 드립니다. 메일 인증 후 로그인할 수 있고, 계정마다 <b>함께 쓰기 코드</b>가 생깁니다.' : ''}
        ${view === 'signin' ? '비밀번호가 기억나지 않으십니까? <b data-go="forgot" style="cursor:pointer;text-decoration:underline">재설정</b>' : ''}
        ${view === 'forgot' ? '가입한 이메일로 재설정 링크를 보내 드립니다.' : ''}
      </div>
    </form>`}
  </section>
</div>`;

        host.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { view = b.dataset.go; draw(''); });
        const form = host.querySelector('#authForm');
        if (form) form.onsubmit = async ev => {
          ev.preventDefault();
          const fd = new FormData(form);
          const btn = form.querySelector('.auth-submit');
          const errEl = host.querySelector('#authErr');
          btn.disabled = true; btn.textContent = '처리 중입니다';
          try {
            if (view === 'signup') {
              const res = await Auth.signUp({ email: fd.get('email'), pw: fd.get('pw'), name: fd.get('name'), petName: fd.get('petName') });
              if (res && res.verify) { Auth.pendingEmail = res.email; view = 'verify'; draw(''); bindSpecial(); return; }
              done(res);
            } else if (view === 'signin') {
              done(await Auth.signIn({ email: fd.get('email'), pw: fd.get('pw') }));
            } else if (view === 'forgot') {
              await Auth.sendReset((fd.get('email') || '').trim().toLowerCase());
              view = 'signin'; draw('재설정 링크를 메일로 보냈습니다. 받은 메일함에 없으면 스팸 메일함도 확인해 주시길 바랍니다.'); return;
            }
          } catch (ex) {
            errEl.textContent = human(ex.message);
            btn.disabled = false; btn.textContent = view === 'signup' ? 'Create account' : view === 'forgot' ? '재설정 메일 받기' : 'Log in';
          }
        };
      };

      const verifyBox = () => `
        <h2 class="auth-h2">메일을 확인해 주시길 바랍니다</h2>
        <p class="auth-lead" style="color:var(--ink-3)"><b>${esc(Auth.pendingEmail)}</b> 로 인증 메일을 보냈습니다. 메일 속 링크를 누르면 가입이 끝납니다.</p>
        <div class="row" style="gap:8px;margin-top:16px">
          <button class="btn btn-line" id="resend">메일 다시 받기</button>
          <button class="btn btn-primary" data-go="signin" style="flex:1">로그인으로</button>
        </div>
        <div class="auth-err" id="authErr" style="margin-top:10px"></div>`;

      const resetBox = () => `
        <h2 class="auth-h2">새 비밀번호 만들기</h2>
        <form class="auth-form" id="authForm" novalidate>
          <label class="af"><span>새 비밀번호</span><input class="input" name="pw" type="password" placeholder="6자 이상" autocomplete="new-password" required></label>
          <label class="af"><span>비밀번호 확인</span><input class="input" name="pw2" type="password" placeholder="비밀번호 재입력" autocomplete="new-password" required></label>
          <div class="auth-err" id="authErr"></div>
          <button class="btn btn-primary auth-submit" type="submit">변경하고 로그인</button>
        </form>`;

      const done = acc => {
        host.hidden = true; host.innerHTML = '';
        document.body.classList.remove('locked');
        if (window.MoaStart) window.MoaStart(acc);
      };

      
      const bindSpecial = () => {
        const resend = host.querySelector('#resend');
        if (resend) resend.onclick = async () => {
          try { await Auth.resendVerify(Auth.pendingEmail); host.querySelector('#authErr').textContent = '인증 메일을 다시 보냈습니다.'; }
          catch (e) { host.querySelector('#authErr').textContent = human(e.message); }
        };
      };

      draw(err);
      bindSpecial();
      this._draw = draw;
      this._bind = bindSpecial;
    },

    showReset() {
      try { document.documentElement.classList.remove('ds-boot'); } catch (e) {}
      this.showGate('reset');
      const host = document.getElementById('auth');
      const form = host.querySelector('#authForm');
      form.onsubmit = async ev => {
        ev.preventDefault();
        const fd = new FormData(form);
        const errEl = host.querySelector('#authErr');
        if (fd.get('pw') !== fd.get('pw2')) { errEl.textContent = '두 비밀번호가 서로 다릅니다.'; return; }
        try {
          await Auth.updatePassword(fd.get('pw'));
          location.href = location.pathname;
        } catch (e) { errEl.textContent = human(e.message); }
      };
    }
  };

  window.Auth = Auth;
})();
