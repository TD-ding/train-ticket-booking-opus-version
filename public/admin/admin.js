// Admin panel shared helpers + API client.
const Admin = {
  token() { return localStorage.getItem('admin_token'); },
  user() { try { return JSON.parse(localStorage.getItem('admin_user')); } catch { return null; } },
  setAuth(t, u) { localStorage.setItem('admin_token', t); localStorage.setItem('admin_user', JSON.stringify(u)); },
  clear() { localStorage.removeItem('admin_token'); localStorage.removeItem('admin_user'); },

  async request(method, url, body) {
    const headers = { 'Content-Type': 'application/json' };
    const t = this.token();
    if (t) headers['Authorization'] = 'Bearer ' + t;
    const res = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    let data = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      if (res.status === 401) { this.clear(); location.href = 'login.html'; }
      throw new Error((data && data.error) || ('请求失败 ' + res.status));
    }
    return data;
  },
  get(u) { return this.request('GET', u); },
  post(u, b) { return this.request('POST', u, b); },
  put(u, b) { return this.request('PUT', u, b); },
  del(u) { return this.request('DELETE', u); },

  alert(id, msg, type) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.className = 'alert ' + (type === 'ok' ? 'ok' : 'error');
    if (type === 'ok') setTimeout(() => { el.className = 'alert'; }, 2500);
  },

  requireLogin() {
    if (!this.token()) { location.href = 'login.html'; return false; }
    return true;
  },
};
