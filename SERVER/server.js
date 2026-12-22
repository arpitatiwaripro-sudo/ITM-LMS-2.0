require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const connectDB = require('./config/db');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or too short. Set a random value of 32+ characters in SERVER/.env');
  process.exit(1);
}

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));

// Only gallery and profile photos are public. Complaint files, study files and submissions are served by protected routes.
app.use('/uploads/gallery', express.static(path.join(__dirname, 'uploads', 'gallery')));
app.use('/uploads/profile', express.static(path.join(__dirname, 'uploads', 'profile')));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/complaints', require('./routes/complaints'));
app.use('/api/bus', require('./routes/buses'));
app.use('/api/fees', require('./routes/fees'));
app.use('/api/attendance', require('./routes/attendance'));
app.use('/api/study', require('./routes/study'));
app.use('/api/results', require('./routes/results'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/feedback', require('./routes/feedback'));
app.use('/api/meetings', require('./routes/meetings'));
app.use('/api/demo-payments', require('./routes/payments'));
app.use('/api/faculty', require('./routes/faculty'));
app.use('/api/hr', require('./routes/hr'));
app.use('/api/accounts', require('./routes/accounts'));
app.use('/api/hod', require('./routes/hod'));
app.use('/api/panels', require('./routes/panel'));
app.use('/api/quizzes', require('./routes/quizzes'));
app.use('/api', require('./routes/classes'));
app.use('/api', require('./routes/content'));
app.use('/api', (req, res) => res.status(404).json({ message: 'Route not found' }));

app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(' ') });
  if (err.name === 'CastError') return res.status(400).json({ message: `Invalid value for ${err.path}.` });
  if (err.code === 11000) return res.status(409).json({ message: `That ${Object.keys(err.keyPattern || {}).join(', ') || 'value'} already exists.` });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'That file is too large.' });
  if (err.status) return res.status(err.status).json({ message: err.message });
  if (err.name === 'MulterError') return res.status(400).json({ message: err.message });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server.' });
});

const port = process.env.PORT || 5000;
connectDB()
  .then(() => { app.listen(port, () => console.log(`API running on http://localhost:${port}`)); require('./utils/reminders').start(); })
  .catch((err) => { console.error(err.message); process.exit(1); });
