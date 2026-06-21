const express = require('express');
const db = require('../db');

const router = express.Router();

// GET /api/trains/stations  -> list of station names (for search dropdowns)
router.get('/stations', (req, res) => {
  const rows = db.prepare('SELECT name FROM stations ORDER BY name').all();
  res.json(rows.map((r) => r.name));
});

// GET /api/trains/search?from=&to=&date=
// Returns matching trains with their seat classes (remaining tickets + price).
router.get('/search', (req, res) => {
  const { from, to, date } = req.query;
  if (!from || !to || !date) {
    return res.status(400).json({ error: '请提供出发地、目的地和日期' });
  }
  const trains = db
    .prepare(
      `SELECT * FROM trains
       WHERE from_station = ? AND to_station = ? AND depart_date = ?
       ORDER BY depart_time`
    )
    .all(from, to, date);

  const seatStmt = db.prepare(
    'SELECT id, seat_type, price, total, remaining FROM seat_classes WHERE train_id = ?'
  );
  const result = trains.map((t) => ({
    ...t,
    seats: seatStmt.all(t.id),
  }));
  res.json(result);
});

// GET /api/trains/:id  -> single train detail with seats
router.get('/:id', (req, res) => {
  const train = db.prepare('SELECT * FROM trains WHERE id = ?').get(req.params.id);
  if (!train) return res.status(404).json({ error: '车次不存在' });
  train.seats = db
    .prepare('SELECT id, seat_type, price, total, remaining FROM seat_classes WHERE train_id = ?')
    .all(train.id);
  res.json(train);
});

module.exports = router;
