/**/
(function () {
  const Cloud = {
    enabled: false,
    userId: null,
    petId: null,
    mode: null,
    timer: null,
    watch: null,
    busy: false,
    lastSync: 0,
    lastError: null,

    init(userId, petId) {
      this.userId = userId || null;
      this.petId = petId || null;
      this.enabled = !!(window.Auth && Auth.session && this.userId);
      return this.enabled;
    },

    async _get(path) {
      return await Auth.rest(path);
    },

    async pull() {
      if (!this.enabled) return null;
      try {
        const rows = await this._get('/rest/v1/user_state?user_id=eq.' + this.userId + '&select=payload,updated_at');
        this.mode = 'user';
        return (rows && rows[0]) || null;
      } catch (e) {
        this.lastError = e && e.message;
      }
      if (!this.petId) return null;
      try {
        const rows = await this._get('/rest/v1/pet_state?pet_id=eq.' + this.petId + '&select=payload,updated_at');
        this.mode = 'pet';
        return (rows && rows[0]) || null;
      } catch (e) {
        this.lastError = e && e.message;
        return null;
      }
    },

    async push(state) {
      if (!this.enabled) return false;
      const payload = Object.assign({}, state);
      delete payload.accountId;
      delete payload.lastSavedAt;
      const now = new Date().toISOString();
      /**/
      this.wid = this.wid || ('w' + Math.random().toString(36).slice(2, 9)); this.wn = (this.wn || 0) + 1; payload._w = this.wid + ':' + this.wn;
      if (this.mode !== 'pet') {
        try {
          await Auth.rest('/rest/v1/user_state?on_conflict=user_id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify([{ user_id: this.userId, payload: payload, updated_at: now }])
          });
          this.mode = 'user';
          this.lastW = payload._w; state.lastSavedAt = Math.max(state.lastSavedAt || 0, Date.parse(now));
          return true;
        } catch (e) { this.lastError = e && e.message; }
      }
      if (this.petId) {
        try {
          await Auth.rest('/rest/v1/pet_state?on_conflict=pet_id', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify([{ pet_id: this.petId, payload: payload, updated_at: now }])
          });
          this.mode = 'pet';
          this.lastW = payload._w; state.lastSavedAt = Math.max(state.lastSavedAt || 0, Date.parse(now));
          return true;
        } catch (e) { this.lastError = e && e.message; }
      }
      return false;
    },

    schedule(state) {
      if (!this.enabled) return;
      clearTimeout(this.timer);
      this.timer = setTimeout(async () => {
        let ok = false;
        try { ok = await this.push(state); } catch (e) { this.lastError = e && e.message; ok = false; }
        if (ok) { state.dirty = false; this.lastSync = Date.now(); }
        try { window.dispatchEvent(new CustomEvent('datasmith:pet-sync', { detail: { ok: ok, error: this.lastError || '' } })); } catch (e) {}
      }, 400);
    },

    /**/
    startWatch(getState, applyRemote, ms) {
      if (!this.enabled) return;
      clearInterval(this.watch);
      const tick = async () => {
        if (!this.enabled || document.hidden || this.busy) return;
        const st = getState();
        if (!st) return;
        if (st.dirty) { let ok = false; try { ok = await this.push(st); } catch (e) {} if (ok) { st.dirty = false; this.lastSync = Date.now(); } try { window.dispatchEvent(new CustomEvent('datasmith:pet-sync', { detail: { ok: ok, error: this.lastError || '' } })); } catch (e) {} return; }
        this.busy = true;
        try {
          const row = await this.pull();
          const ts = row && row.updated_at ? Date.parse(row.updated_at) : 0;
          if (ts && row.payload && row.payload._w && row.payload._w === this.lastW) { st.lastSavedAt = Math.max(st.lastSavedAt || 0, ts); return; }   /**/
          if (ts && ts > (st.lastSavedAt || 0) + 800) applyRemote(row, ts);
        } catch (e) {} finally { this.busy = false; }
      };
      this.watch = setInterval(tick, ms || 12000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
      window.addEventListener('pagehide', () => { const st = getState(); if (st && this.enabled) this.push(st).catch(() => {}); });
    },

    stopWatch() { clearInterval(this.watch); this.watch = null; },

    async clear() {
      this.enabled = false;
      this.userId = null;
      this.petId = null;
      this.mode = null;
      clearTimeout(this.timer);
    }
  };
  window.Cloud = Cloud;
})();
