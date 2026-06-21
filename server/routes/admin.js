const express = require('express');
const db = require('../db');
const { authRequired, adminRequired } = require('../auth');

const router = express.Router();

router.use(authRequired, adminRequired);

/* ---------------- Trains ---------------- */

// List all trains (with seat classes)
router.get('/trains', (req, res) => {
  const trains = db.prepare('SELECT * FROM trains ORDER BY depart_date, depart_time').all();
  const seatStmt = db.prepare(
    'SELECT id, seat_type, price, total, remaining FROM seat_classes WHERE train_id = ?'
  );
  res.json(trains.map((t) => ({ ...t, seats: seatStmt.all(t.id) })));
});

function ensureStation(name) {
  if (!name) return;
  db.prepare('INSERT OR IGNORE INTO stations (name) VALUES (?)').run(name);
}

// Create train with seat classes
// body: { train_no, from_station, to_station, depart_date, depart_time, arrive_time, duration, seats:[{seat_type,price,total}] }
router.post('/trains', (req, res) => {
  const {
    train_no,
    from_station,
    to_station,
    depart_date,
    depart_time,
    arrive_time,
    duration,
    seats,
  } = req.body || {};
  if (!train_no || !from_station || !to_station || !depart_date || !depart_time || !arrive_time) {
    return res.status(400).json({ error: '车次信息不完整' });
  }
  const tx = db.transaction(() => {
    ensureStation(from_station);
    ensureStation(to_station);
    const info = db
      .prepare(
        `INSERT INTO trains (train_no, from_station, to_station, depart_date, depart_time, arrive_time, duration)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(train_no, from_station, to_station, depart_date, depart_time, arrive_time, duration || '');
    const trainId = info.lastInsertRowid;
    const seatStmt = db.prepare(
      'INSERT INTO seat_classes (train_id, seat_type, price, total, remaining) VALUES (?, ?, ?, ?, ?)'
    );
    (seats || []).forEach((s) => {
      const total = Number(s.total) || 0;
      seatStmt.run(trainId, s.seat_type, Number(s.price) || 0, total, total);
    });
    return trainId;
  });
  const id = tx();
  res.json({ id });
});

// Update train base info + seat classes (replace seats)
router.put('/trains/:id', (req, res) => {
  const train = db.prepare('SELECT id FROM trains WHERE id = ?').get(req.params.id);
  if (!train) return res.status(404).json({ error: '车次不存在' });
  const {
    train_no,
    from_station,
    to_station,
    depart_date,
    depart_time,
    arrive_time,
    duration,
    seats,
  } = req.body || {};

  const tx = db.transaction(() => {
    ensureStation(from_station);
    ensureStation(to_station);
    db.prepare(
      `UPDATE trains SET train_no=?, from_station=?, to_station=?, depart_date=?,
        depart_time=?, arrive_time=?, duration=? WHERE id=?`
    ).run(
      train_no,
      from_station,
      to_station,
      depart_date,
      depart_time,
      arrive_time,
      duration || '',
      req.params.id
    );

    if (Array.isArray(seats)) {
      const existing = db
        .prepare('SELECT id FROM seat_classes WHERE train_id = ?')
        .all(req.params.id)
        .map((r) => r.id);
      const keep = new Set();
      const insert = db.prepare(
        'INSERT INTO seat_classes (train_id, seat_type, price, total, remaining) VALUES (?, ?, ?, ?, ?)'
      );
      const update = db.prepare(
        'UPDATE seat_classes SET seat_type=?, price=?, total=?, remaining=? WHERE id=? AND train_id=?'
      );
      seats.forEach((s) => {
        const total = Number(s.total) || 0;
        // remaining: use provided value if present, else default to total
        const remaining =
          s.remaining === undefined || s.remaining === null ? total : Number(s.remaining);
        if (s.id && existing.includes(s.id)) {
          update.run(s.seat_type, Number(s.price) || 0, total, remaining, s.id, req.params.id);
          keep.add(s.id);
        } else {
          insert.run(req.params.id, s.seat_type, Number(s.price) || 0, total, remaining);
        }
      });
      // delete seat classes that were removed in the edit
      existing
        .filter((id) => !keep.has(id))
        .forEach((id) => db.prepare('DELETE FROM seat_classes WHERE id = ?').run(id));
    }
  });
  tx();
  res.json({ ok: true });
});

router.delete('/trains/:id', (req, res) => {
  db.prepare('DELETE FROM trains WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

/* ---------------- Orders ---------------- */

router.get('/orders', (req, res) => {
  const rows = db
    .prepare(
      `SELECT o.*, u.username, t.train_no, t.from_station, t.to_station,
              t.depart_date, t.depart_time, sc.seat_type
       FROM orders o
       JOIN users u ON u.id = o.user_id
       JOIN trains t ON t.id = o.train_id
       JOIN seat_classes sc ON sc.id = o.seat_class_id
       ORDER BY o.created_at DESC`
    )
    .all();
  res.json(rows);
});

/* ---------------- Users ---------------- */

router.get('/users', (req, res) => {
  const rows = db
    .prepare('SELECT id, username, real_name, phone, role, created_at FROM users ORDER BY id')
    .all();
  res.json(rows);
});

module.exports = router;
