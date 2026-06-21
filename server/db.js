const path = require('path');
const Database = require('better-sqlite3');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data.db');
const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  real_name TEXT,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'user',          -- 'user' | 'admin'
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS stations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL
);

-- A train (车次). For simplicity each train runs point-to-point between
-- a departure and arrival station on a given date.
CREATE TABLE IF NOT EXISTS trains (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  train_no TEXT NOT NULL,                      -- 车次号, e.g. G101
  from_station TEXT NOT NULL,
  to_station TEXT NOT NULL,
  depart_date TEXT NOT NULL,                   -- YYYY-MM-DD
  depart_time TEXT NOT NULL,                   -- HH:MM
  arrive_time TEXT NOT NULL,                   -- HH:MM
  duration TEXT NOT NULL                       -- e.g. "5h30m"
);

-- Seat classes (席别) per train: business / first / second etc.
CREATE TABLE IF NOT EXISTS seat_classes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  train_id INTEGER NOT NULL,
  seat_type TEXT NOT NULL,                     -- 商务座 / 一等座 / 二等座 ...
  price REAL NOT NULL,
  total INTEGER NOT NULL,
  remaining INTEGER NOT NULL,
  FOREIGN KEY (train_id) REFERENCES trains(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_no TEXT UNIQUE NOT NULL,
  user_id INTEGER NOT NULL,
  train_id INTEGER NOT NULL,
  seat_class_id INTEGER NOT NULL,
  passenger_name TEXT NOT NULL,
  passenger_id_card TEXT,
  price REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'paid',         -- 'paid' | 'cancelled'
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (train_id) REFERENCES trains(id),
  FOREIGN KEY (seat_class_id) REFERENCES seat_classes(id)
);

CREATE INDEX IF NOT EXISTS idx_trains_route ON trains(from_station, to_station, depart_date);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
`);

module.exports = db;
