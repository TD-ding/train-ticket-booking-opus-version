if (!Admin.requireLogin()) throw new Error('redirect');

document.getElementById('who').textContent = '管理员：' + ((Admin.user() && Admin.user().username) || '');
document.getElementById('logout').addEventListener('click', (e) => {
  e.preventDefault(); Admin.clear(); location.href = 'login.html';
});

/* ---------------- Tabs ---------------- */
const tabs = document.querySelectorAll('.tabs button');
tabs.forEach((b) => b.addEventListener('click', () => switchTab(b.getAttribute('data-tab'))));
function switchTab(tab) {
  tabs.forEach((b) => b.classList.toggle('active', b.getAttribute('data-tab') === tab));
  document.querySelectorAll('.tab-panel').forEach((p) => (p.style.display = 'none'));
  document.getElementById('panel-' + tab).style.display = 'block';
  if (tab === 'trains') loadTrains();
  if (tab === 'orders') loadOrders();
  if (tab === 'users') loadUsers();
}

/* ---------------- Trains ---------------- */
let trainsCache = {};

async function loadTrains() {
  try {
    const trains = await Admin.get('/api/admin/trains');
    trainsCache = {};
    trains.forEach((t) => (trainsCache[t.id] = t));
    const box = document.getElementById('trainsTable');
    if (!trains.length) { box.innerHTML = '<div class="empty">暂无车次</div>'; return; }
    box.innerHTML = `<table><thead><tr>
      <th>车次</th><th>行程</th><th>日期</th><th>时刻</th><th>历时</th><th>席别/票价/余票</th><th>操作</th>
      </tr></thead><tbody>${trains.map(rowTrain).join('')}</tbody></table>`;
    box.querySelectorAll('button[data-edit]').forEach((b) => b.addEventListener('click', () => openTrain(b.dataset.edit)));
    box.querySelectorAll('button[data-del]').forEach((b) => b.addEventListener('click', () => delTrain(b.dataset.del)));
  } catch (e) { Admin.alert('alert', e.message); }
}

function rowTrain(t) {
  const seats = t.seats.map((s) => `${s.seat_type} ¥${s.price} (余${s.remaining}/${s.total})`).join('<br>');
  return `<tr>
    <td><span class="train-no">${t.train_no}</span></td>
    <td>${t.from_station} → ${t.to_station}</td>
    <td>${t.depart_date}</td>
    <td>${t.depart_time} - ${t.arrive_time}</td>
    <td>${t.duration || '-'}</td>
    <td style="font-size:13px">${seats || '-'}</td>
    <td style="white-space:nowrap">
      <button class="btn secondary sm" data-edit="${t.id}">编辑</button>
      <button class="btn danger sm" data-del="${t.id}">删除</button>
    </td>
  </tr>`;
}

/* Train editor modal */
const trainMask = document.getElementById('trainMask');
const seatsEditor = document.getElementById('seatsEditor');

function seatRow(s = {}) {
  const div = document.createElement('div');
  div.className = 'seat-edit-row';
  div.innerHTML = `
    <input placeholder="席别" value="${s.seat_type || ''}" data-k="seat_type">
    <input placeholder="票价" type="number" value="${s.price ?? ''}" data-k="price" style="max-width:90px">
    <input placeholder="总数" type="number" value="${s.total ?? ''}" data-k="total" style="max-width:80px">
    <input placeholder="余票" type="number" value="${s.remaining ?? ''}" data-k="remaining" style="max-width:80px">
    <span class="rm" title="删除">✕</span>`;
  if (s.id) div.dataset.id = s.id;
  div.querySelector('.rm').addEventListener('click', () => div.remove());
  return div;
}

document.getElementById('addSeatRow').addEventListener('click', () => seatsEditor.appendChild(seatRow()));
document.getElementById('addTrainBtn').addEventListener('click', () => openTrain(null));

function openTrain(id) {
  document.getElementById('trainAlert').className = 'alert';
  seatsEditor.innerHTML = '';
  if (id) {
    const t = trainsCache[id];
    document.getElementById('trainModalTitle').textContent = '编辑车次';
    document.getElementById('trainId').value = t.id;
    document.getElementById('f_train_no').value = t.train_no;
    document.getElementById('f_duration').value = t.duration || '';
    document.getElementById('f_from').value = t.from_station;
    document.getElementById('f_to').value = t.to_station;
    document.getElementById('f_date').value = t.depart_date;
    document.getElementById('f_dep').value = t.depart_time;
    document.getElementById('f_arr').value = t.arrive_time;
    t.seats.forEach((s) => seatsEditor.appendChild(seatRow(s)));
  } else {
    document.getElementById('trainModalTitle').textContent = '新增车次';
    ['trainId','f_train_no','f_duration','f_from','f_to','f_date','f_dep','f_arr'].forEach((i) => (document.getElementById(i).value = ''));
    [{seat_type:'商务座'},{seat_type:'一等座'},{seat_type:'二等座'}].forEach((s) => seatsEditor.appendChild(seatRow(s)));
  }
  trainMask.classList.add('show');
}

document.getElementById('trainCancel').addEventListener('click', () => trainMask.classList.remove('show'));
trainMask.addEventListener('click', (e) => { if (e.target === trainMask) trainMask.classList.remove('show'); });

document.getElementById('trainSave').addEventListener('click', async () => {
  const seats = [...seatsEditor.querySelectorAll('.seat-edit-row')].map((row) => {
    const obj = {};
    row.querySelectorAll('input').forEach((inp) => (obj[inp.dataset.k] = inp.dataset.k === 'seat_type' ? inp.value.trim() : Number(inp.value)));
    if (row.dataset.id) obj.id = Number(row.dataset.id);
    return obj;
  }).filter((s) => s.seat_type);

  const body = {
    train_no: document.getElementById('f_train_no').value.trim(),
    duration: document.getElementById('f_duration').value.trim(),
    from_station: document.getElementById('f_from').value.trim(),
    to_station: document.getElementById('f_to').value.trim(),
    depart_date: document.getElementById('f_date').value,
    depart_time: document.getElementById('f_dep').value.trim(),
    arrive_time: document.getElementById('f_arr').value.trim(),
    seats,
  };
  if (!body.train_no || !body.from_station || !body.to_station || !body.depart_date || !body.depart_time || !body.arrive_time) {
    return Admin.alert('trainAlert', '请填写完整的车次信息');
  }
  const id = document.getElementById('trainId').value;
  try {
    if (id) await Admin.put('/api/admin/trains/' + id, body);
    else await Admin.post('/api/admin/trains', body);
    trainMask.classList.remove('show');
    Admin.alert('alert', '保存成功', 'ok');
    loadTrains();
  } catch (e) { Admin.alert('trainAlert', e.message); }
});

async function delTrain(id) {
  if (!confirm('确定删除该车次？相关席别将一并删除。')) return;
  try { await Admin.del('/api/admin/trains/' + id); Admin.alert('alert', '已删除', 'ok'); loadTrains(); }
  catch (e) { Admin.alert('alert', e.message); }
}

/* ---------------- Orders ---------------- */
async function loadOrders() {
  try {
    const orders = await Admin.get('/api/admin/orders');
    const box = document.getElementById('ordersTable');
    if (!orders.length) { box.innerHTML = '<div class="empty">暂无订单</div>'; return; }
    box.innerHTML = `<table><thead><tr>
      <th>订单号</th><th>用户</th><th>车次</th><th>行程</th><th>出发</th><th>席别</th><th>乘车人</th><th>票价</th><th>状态</th><th>下单时间</th>
      </tr></thead><tbody>${orders.map((o) => `<tr>
        <td class="muted">${o.order_no}</td>
        <td>${o.username}</td>
        <td><span class="train-no">${o.train_no}</span></td>
        <td>${o.from_station} → ${o.to_station}</td>
        <td>${o.depart_date} ${o.depart_time}</td>
        <td>${o.seat_type}</td>
        <td>${o.passenger_name}</td>
        <td style="color:#e54545">¥${o.price}</td>
        <td>${o.status === 'cancelled' ? '<span class="badge gray">已取消</span>' : '<span class="badge green">已出票</span>'}</td>
        <td class="muted">${o.created_at}</td>
      </tr>`).join('')}</tbody></table>`;
  } catch (e) { Admin.alert('alert', e.message); }
}

/* ---------------- Users ---------------- */
async function loadUsers() {
  try {
    const users = await Admin.get('/api/admin/users');
    const box = document.getElementById('usersTable');
    box.innerHTML = `<table><thead><tr>
      <th>ID</th><th>用户名</th><th>真实姓名</th><th>手机号</th><th>角色</th><th>注册时间</th>
      </tr></thead><tbody>${users.map((u) => `<tr>
        <td>${u.id}</td><td>${u.username}</td><td>${u.real_name || '-'}</td>
        <td>${u.phone || '-'}</td>
        <td>${u.role === 'admin' ? '<span class="badge red">管理员</span>' : '<span class="badge gray">用户</span>'}</td>
        <td class="muted">${u.created_at}</td>
      </tr>`).join('')}</tbody></table>`;
  } catch (e) { Admin.alert('alert', e.message); }
}

// initial load
loadTrains();
