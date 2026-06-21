const express = require('express');
const db = require('../db');
const { authRequired } = require('../auth');

const router = express.Router();

function genOrderNo() {
  const ts = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${ts.getFullYear()}${pad(ts.getMonth() + 1)}${pad(ts.getDate())}${pad(
    ts.getHours()
  )}${pad(ts.getMinutes())}${pad(ts.getSeconds())}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `TK${stamp}${rand}`;
}

// All order routes require login
router.use(authRequired);

// POST /api/orders  { train_id, seat_class_id, passenger_name, passenger_id_card }
// Oversell-safe: the remaining ticket decrement and order insert happen inside a
// single SQLite transaction, and the UPDATE only succeeds when remaining > 0.
router.post('/', (req, res) => {
  const { train_id, seat_class_id, passenger_name, passenger_id_card } = req.body || {};
  if (!train_id || !seat_class_id || !passenger_name) {
    return res.status(400).json({ error: '请选择车次、席别并填写乘车人' });
  }

  const createOrder = db.transaction(() => {
    const seat = db
      .prepare('SELECT * FROM seat_classes WHERE id = ? AND train_id = ?')
      .get(seat_class_id, train_id);
    if (!seat) {
      throw { status: 404, message: '席别不存在' };
    }
    // Conditional decrement: only succeeds if there is at least one ticket left.
    const upd = db
      .prepare('UPDATE seat_classes SET remaining = remaining - 1 WHERE id = ? AND remaining > 0')
      .run(seat_class_id);
    if (upd.changes === 0) {
      throw { status: 409, message: '该席别余票不足' };
    }
    const orderNo = genOrderNo();
    const info = db
      .prepare(
        `INSERT INTO orders (order_no, user_id, train_id, seat_class_id, passenger_name, passenger_id_card, price, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'paid')`
      )
      .run(
        orderNo,
        req.user.id,
        train_id,
        seat_class_id,
        passenger_name,
        passenger_id_card || null,
        seat.price
      );
    return info.lastInsertRowid;
  });

  try {
    const orderId = createOrder();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    res.json(order);
  } catch (e) {
    const status = e.status || 500;
    res.status(status).json({ error: e.message || '下单失败' });
  }
});

// GET /api/orders  -> current user's orders (joined with train + seat info)
router.get('/', (req, res) => {
  const rows = db
    .prepare(
      `SELECT o.*, t.train_no, t.from_station, t.to_station, t.depart_date,
              t.depart_time, t.arrive_time, sc.seat_type
       FROM orders o
       JOIN trains t ON t.id = o.train_id
       JOIN seat_classes sc ON sc.id = o.seat_class_id
       WHERE o.user_id = ?
       ORDER BY o.created_at DESC`
    )
    .all(req.user.id);
  res.json(rows);
});

// POST /api/orders/:id/cancel  -> cancel & restore remaining ticket
router.post('/:id/cancel', (req, res) => {
  const cancel = db.transaction(() => {
    const order = db
      .prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user.id);
    if (!order) throw { status: 404, message: '订单不存在' };
    if (order.status === 'cancelled') throw { status: 400, message: '订单已取消' };

    db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(order.id);
    db.prepare('UPDATE seat_classes SET remaining = remaining + 1 WHERE id = ?').run(
      order.seat_class_id
    );
    return order.id;
  });

  try {
    cancel();
    res.json({ ok: true });
  } catch (e) {
    res.status(e.status || 500).json({ error: e.message || '取消失败' });
  }
});

module.exports = router;
