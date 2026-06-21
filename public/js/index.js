renderNav('search');

const fromSel = document.getElementById('from');
const toSel = document.getElementById('to');
const dateInput = document.getElementById('date');

// default date = today
dateInput.value = new Date().toISOString().slice(0, 10);
dateInput.min = new Date().toISOString().slice(0, 10);

let currentTrain = null;     // train being booked
let selectedSeat = null;     // selected seat class

async function loadStations() {
  try {
    const stations = await API.get('/api/trains/stations');
    const opts = stations.map((s) => `<option value="${s}">${s}</option>`).join('');
    fromSel.innerHTML = opts;
    toSel.innerHTML = opts;
    if (stations.length > 1) toSel.selectedIndex = 1;
  } catch (e) { showAlert('alert', e.message); }
}

function fmtRemaining(rem) {
  if (rem <= 0) return '<span class="rem-zero">无票</span>';
  if (rem < 20) return `<span style="color:#e08a00">余${rem}</span>`;
  return '有票';
}

async function doSearch() {
  const from = fromSel.value, to = toSel.value, date = dateInput.value;
  if (from === to) return showAlert('alert', '出发地和目的地不能相同');
  document.getElementById('alert').className = 'alert';
  try {
    const trains = await API.get(`/api/trains/search?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${date}`);
    const card = document.getElementById('resultCard');
    card.style.display = 'block';
    document.getElementById('resultTitle').textContent = `${from} → ${to}  ${date}（${trains.length} 个车次）`;
    const box = document.getElementById('results');
    if (!trains.length) {
      box.innerHTML = '<div class="empty">该日期暂无车次</div>';
      return;
    }
    box.innerHTML = `<table>
      <thead><tr>
        <th>车次</th><th>出发</th><th>到达</th><th>历时</th><th>席别 / 余票 / 票价</th><th></th>
      </tr></thead><tbody>
      ${trains.map(renderTrainRow).join('')}
      </tbody></table>`;
    box.querySelectorAll('button[data-train]').forEach((b) => {
      b.addEventListener('click', () => openBooking(b.getAttribute('data-train')));
    });
    window._trains = {};
    trains.forEach((t) => (window._trains[t.id] = t));
  } catch (e) {
    showAlert('alert', e.message);
  }
}

function renderTrainRow(t) {
  const seats = t.seats.map((s) =>
    `<span class="seat-tag">${s.seat_type} <span class="price">¥${s.price}</span> ${fmtRemaining(s.remaining)}</span>`
  ).join('');
  return `<tr>
    <td><span class="train-no">${t.train_no}</span></td>
    <td><div class="train-time">${t.depart_time}</div><div class="muted">${t.from_station}</div></td>
    <td><div class="train-time">${t.arrive_time}</div><div class="muted">${t.to_station}</div></td>
    <td>${t.duration || '-'}</td>
    <td>${seats}</td>
    <td><button class="btn sm" data-train="${t.id}">订票</button></td>
  </tr>`;
}

/* ---------- Booking modal ---------- */
const mask = document.getElementById('bookMask');

function openBooking(trainId) {
  if (!API.token()) { location.href = 'login.html'; return; }
  currentTrain = window._trains[trainId];
  selectedSeat = null;
  document.getElementById('bookAlert').className = 'alert';
  document.getElementById('passengerName').value = (API.user() && API.user().username) || '';
  document.getElementById('idCard').value = '';
  document.getElementById('bookInfo').innerHTML =
    `${currentTrain.train_no}　${currentTrain.from_station} → ${currentTrain.to_station}　${currentTrain.depart_date} ${currentTrain.depart_time}`;
  const picker = document.getElementById('seatPicker');
  picker.innerHTML = currentTrain.seats.map((s) => {
    const disabled = s.remaining <= 0;
    return `<span class="seat-tag ${disabled ? '' : 'selectable'}" data-seat="${s.id}" ${disabled ? 'style="opacity:.5"' : ''}>
      ${s.seat_type} <span class="price">¥${s.price}</span> ${disabled ? '<span class="rem-zero">无票</span>' : '余' + s.remaining}
    </span>`;
  }).join('');
  picker.querySelectorAll('.seat-tag.selectable').forEach((el) => {
    el.addEventListener('click', () => {
      picker.querySelectorAll('.seat-tag').forEach((x) => x.classList.remove('active'));
      el.classList.add('active');
      selectedSeat = Number(el.getAttribute('data-seat'));
    });
  });
  mask.classList.add('show');
}

document.getElementById('bookCancel').addEventListener('click', () => mask.classList.remove('show'));
mask.addEventListener('click', (e) => { if (e.target === mask) mask.classList.remove('show'); });

document.getElementById('bookConfirm').addEventListener('click', async () => {
  const passenger_name = document.getElementById('passengerName').value.trim();
  if (!selectedSeat) return showAlert('bookAlert', '请选择席别');
  if (!passenger_name) return showAlert('bookAlert', '请填写乘车人姓名');
  const btn = document.getElementById('bookConfirm');
  btn.disabled = true;
  try {
    await API.post('/api/orders', {
      train_id: currentTrain.id,
      seat_class_id: selectedSeat,
      passenger_name,
      passenger_id_card: document.getElementById('idCard').value.trim(),
    });
    mask.classList.remove('show');
    showAlert('alert', '下单成功！可在「我的订单」中查看', 'ok');
    doSearch(); // refresh remaining tickets
  } catch (e) {
    showAlert('bookAlert', e.message);
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('searchBtn').addEventListener('click', doSearch);
loadStations();
