const express = require('express');
const path = require('path');
const cors = require('cors');

const authRoutes = require('./routes/auth');
const trainRoutes = require('./routes/trains');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/trains', trainRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Static frontend (user site at /, admin at /admin)
const publicDir = path.join(__dirname, '..', 'public');
app.use('/', express.static(publicDir));

app.listen(PORT, () => {
  console.log(`Train ticket booking server running at http://localhost:${PORT}`);
  console.log(`  User site:  http://localhost:${PORT}/`);
  console.log(`  Admin site: http://localhost:${PORT}/admin/`);
});
