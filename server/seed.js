// Seed the database with an admin account, a demo user, and sample trains.
const bcrypt = require('bcryptjs');
const db = require('./db');

function reset() {
  db.exec('DELETE FROM orders; DELETE FROM seat_classes; DELETE FROM trains; DELETE FROM stations; DELETE FROM users;');
}

function seedUsers() {
  const insert = db.prepare(
    'INSERT INTO users (username, password, real_name, phone, role) VALUES (?, ?, ?, ?, ?)'
  );
  insert.run('admin', bcrypt.hashSync('admin123', 10), '系统管理员', '13800000000', 'admin');
  insert.run('test', bcrypt.hashSync('test123', 10), '张三', '13900000000', 'user');
}

const STATIONS = ['北京南', '上海虹桥', '南京南', '杭州东', '广州南', '深圳北', '武汉', '西安北', '成都东'];

function seedStations() {
  const ins = db.prepare('INSERT OR IGNORE INTO stations (name) VALUES (?)');
  STATIONS.forEach((s) => ins.run(s));
}

// Build a few trains over the next 7 days for popular routes.
function seedTrains() {
  const routes = [
    { no: 'G1', from: '北京南', to: '上海虹桥', dep: '09:00', arr: '13:28', dur: '4h28m' },
    { no: 'G3', from: '北京南', to: '上海虹桥', dep: '14:00', arr: '18:18', dur: '4h18m' },
    { no: 'G103', from: '北京南', to: '南京南', dep: '07:30', arr: '11:10', dur: '3h40m' },
    { no: 'G7501', from: '上海虹桥', to: '杭州东', dep: '08:15', arr: '09:08', dur: '53m' },
    { no: 'G1302', from: '上海虹桥', to: '北京南', dep: '10:00', arr: '14:30', dur: '4h30m' },
    { no: 'G71', from: '广州南', to: '深圳北', dep: '12:00', arr: '12:32', dur: '32m' },
    { no: 'G505', from: '武汉', to: '广州南', dep: '15:00', arr: '18:50', dur: '3h50m' },
    { no: 'G87', from: '西安北', to: '成都东', dep: '09:45', arr: '13:10', dur: '3h25m' },
  ];

  const seatTemplates = [
    { seat_type: '商务座', price: 1.0, total: 10 },
    { seat_type: '一等座', price: 0.6, total: 40 },
    { seat_type: '二等座', price: 0.35, total: 100 },
  ];

  const insTrain = db.prepare(
    `INSERT INTO trains (train_no, from_station, to_station, depart_date, depart_time, arrive_time, duration)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insSeat = db.prepare(
    'INSERT INTO seat_classes (train_id, seat_type, price, total, remaining) VALUES (?, ?, ?, ?, ?)'
  );

  // base price multiplier per route (rough distance proxy)
  const basePrice = {
    G1: 553, G3: 553, G103: 443, G7501: 73, G1302: 553, G71: 75, G505: 463, G87: 263,
  };

  const today = new Date();
  for (let d = 0; d < 7; d++) {
    const date = new Date(today);
    date.setDate(today.getDate() + d);
    const ymd = date.toISOString().slice(0, 10);
    routes.forEach((r) => {
      const info = insTrain.run(r.no, r.from, r.to, ymd, r.dep, r.arr, r.dur);
      const trainId = info.lastInsertRowid;
      const base = basePrice[r.no] || 300;
      seatTemplates.forEach((s) => {
        const price = Math.round(base * s.price);
        insSeat.run(trainId, s.seat_type, price, s.total, s.total);
      });
    });
  }
}

console.log('Seeding database...');
reset();
seedUsers();
seedStations();
seedTrains();
console.log('Done. Accounts -> admin/admin123 (admin), test/test123 (user)');
