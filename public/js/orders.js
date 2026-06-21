renderNav('orders');
if (!requireLogin()) throw new Error('redirect');

async function load() {
  try {
    const orders = await API.get('/api/orders');
    const box = document.getElementById('orders');
    if (!orders.length) {
      box.innerHTML = '<div class="empty">你还没有订单，去<a href="index.html">查询车票</a>下单吧</div>';
      return;
    }
    box.innerHTML = `<table>
      <thead><tr>
        <th>订单号</th><th>车次</th><th>行程</th><th>出发</th><th>席别</th><th>乘车人</th><th>票价</th><th>状态</th><th></th>
      </tr></thead><tbody>
      ${orders.map(renderRow).join('')}
      </tbody></table>`;
    box.querySelectorAll('button[data-cancel]').forEach((b) => {
      b.addEventListener('click', () => cancelOrder(b.getAttribute('data-cancel')));
    });
  } catch (e) {
    showAlert('alert', e.message);
  }
}

function renderRow(o) {
  const cancelled = o.status === 'cancelled';
  const badge = cancelled
    ? '<span class="badge gray">已取消</span>'
    : '<span class="badge green">已出票</span>';
  const action = cancelled
    ? ''
    : `<button class="btn danger sm" data-cancel="${o.id}">取消</button>`;
  return `<tr>
    <td class="muted">${o.order_no}</td>
    <td><span class="train-no">${o.train_no}</span></td>
    <td>${o.from_station} → ${o.to_station}</td>
    <td>${o.depart_date} ${o.depart_time}</td>
    <td>${o.seat_type}</td>
    <td>${o.passenger_name}</td>
    <td class="price" style="color:#e54545">¥${o.price}</td>
    <td>${badge}</td>
    <td>${action}</td>
  </tr>`;
}

async function cancelOrder(id) {
  if (!confirm('确定要取消该订单吗？取消后余票将被释放。')) return;
  try {
    await API.post(`/api/orders/${id}/cancel`);
    showAlert('alert', '订单已取消', 'ok');
    load();
  } catch (e) {
    showAlert('alert', e.message);
  }
}

load();
