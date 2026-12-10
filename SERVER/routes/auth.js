const router = require('express').Router();
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { wrap, str, httpError } = require('../utils/helpers');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' } });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, enrollmentNo: u.enrollmentNo, employeeId: u.employeeId, role: u.role });

router.post('/login', limiter, wrap(async (req, res) => {
  const id = str(req.body.identifier), pw = typeof req.body.password === 'string' ? req.body.password : '';
  if (!id || !pw) throw httpError(400, 'Enter your enrollment number / email and password.');
  const user = await User.findOne({ $or: [{ enrollmentNo: id.toUpperCase() }, { employeeId: id.toUpperCase() }, { email: id.toLowerCase() }] }).select('+password');
  if (!user || !user.isActive || !(await user.matches(pw))) throw httpError(401, 'Incorrect ID or password.');
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: publicUser(user) });
}));

router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));

router.put('/password', protect, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof newPassword !== 'string' || newPassword.length < 8) throw httpError(400, 'New password must be at least 8 characters.');
  const user = await User.findById(req.user._id).select('+password');
  if (typeof currentPassword !== 'string' || !(await user.matches(currentPassword))) throw httpError(400, 'Current password is incorrect.');
  user.password = newPassword;
  await user.save();
  res.json({ message: 'Password changed.' });
}));
module.exports = router;
