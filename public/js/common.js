// Shared frontend helpers for the user site.
const API = {
  token() { return localStorage.getItem('token'); },
  user() {
    try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
  },
  setAuth(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  clear() { localStorage.removeItem('token'); localStorage.removeItem('user'); },

  async request(method, url, body) {
    const headers = { 'Content-Type': 'application/json' };
    const token = this.token();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch { /* no body */ }
    if (!res.ok) {
      const msg = (data && data.error) || ('请求失败 (' + res.status + ')');
      if (res.status === 401) {
        this.clear();
      }
      throw new Error(msg);
    }
    return data;
  },
  get(url) { return this.request('GET', url); },
  post(url, body) { return this.request('POST', url, body); },
};

// Render top navigation bar based on login state. `active` highlights current page.
function renderNav(active) {
  const user = API.user();
  const el = document.getElementById('topbar');
  if (!el) return;
  const links = [
    { href: 'index.html', label: '车票查询', key: 'search' },
    { href: 'orders.html', label: '我的订单', key: 'orders' },
  ];
  const nav = links
    .map((l) => `<a href="${l.href}" ${l.key === active ? 'style="font-weight:700;text-decoration:underline"' : ''}>${l.label}</a>`)
    .join('');
  let userArea;
  if (user) {
    userArea = `<span>你好，${user.username}</span><a href="#" id="logoutBtn">退出</a>`;
  } else {
    userArea = `<a href="login.html">登录</a><a href="register.html">注册</a>`;
  }
  el.innerHTML = `
    <div class="brand">🚄 列车票务</div>
    <nav>${nav}</nav>
    <div class="user-area">${userArea}</div>`;
  const lo = document.getElementById('logoutBtn');
  if (lo) lo.addEventListener('click', (e) => { e.preventDefault(); API.clear(); location.href = 'login.html'; });
}

// Redirect to login if not authenticated.
function requireLogin() {
  if (!API.token()) {
    location.href = 'login.html';
    return false;
  }
  return true;
}

function showAlert(id, msg, type) {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = 'alert ' + (type === 'ok' ? 'ok' : 'error');
}
