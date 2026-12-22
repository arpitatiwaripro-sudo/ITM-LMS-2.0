const router = require('express').Router();
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { wrap, str, httpError } = require('../utils/helpers');

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 30, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many sign-in attempts. Try again in 15 minutes.' } });
const rolesOf = (u, mode) => (u.role === 'admin' ? ['admin'] : mode === 'designation' ? [...new Set((u.designations || []).map((d) => d.role))] : [u.role]);
const publicUser = (u, mode) => ({ id: u._id, name: u.name, email: u.email, enrollmentNo: u.enrollmentNo, employeeId: u.employeeId, role: u.role, department: u.department, mode, roles: rolesOf(u, mode), designations: mode === 'designation' && u.role !== 'admin' ? (u.designations || []).map((d) => ({ role: d.role, department: d.department })) : [] });
exports.publicUser = publicUser;

// Two separate identities:
//  - ID login (enrollment no / employee ID / admin email) + password -> student, faculty or admin account
//  - Designation login (designation email) + designation password -> panels for the person's official designations
router.post('/login', limiter, wrap(async (req, res) => {
  const id = str(req.body.identifier), pw = typeof req.body.password === 'string' ? req.body.password : '';
  if (!id || !pw) throw httpError(400, 'Enter your ID or email and password.');
  let user = null, mode = 'id';
  if (id.includes('@')) {
    const d = await User.findOne({ designationEmail: id.toLowerCase() }).select('+designationPassword');
    if (d && d.designations.length && await d.matchesDesignation(pw)) { user = d; mode = 'designation'; }
    else if (!d) {
      const a = await User.findOne({ email: id.toLowerCase(), role: { $in: ['student', 'admin'] } }).select('+password');
      if (a && await a.matches(pw)) user = a;
    }
  } else {
    const a = await User.findOne({ $or: [{ enrollmentNo: id.toUpperCase() }, { employeeId: id.toUpperCase() }] }).select('+password');
    if (a && await a.matches(pw)) user = a;
  }
  if (!user || !user.isActive) throw httpError(401, 'Incorrect ID/email or password.');
  const token = jwt.sign({ id: user._id, mode }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: publicUser(user, mode) });
}));

router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user, req.mode) }));

router.put('/password', protect, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof newPassword !== 'string' || newPassword.length < 8) throw httpError(400, 'New password must be at least 8 characters.');
  const user = await User.findById(req.user._id).select('+password +designationPassword');
  const designation = req.mode === 'designation' && user.role !== 'admin';
  const ok = typeof currentPassword === 'string' && (designation ? await user.matchesDesignation(currentPassword) : await user.matches(currentPassword));
  if (!ok) throw httpError(400, 'Current password is incorrect.');
  if (designation) user.designationPassword = newPassword; else user.password = newPassword;
  await user.save();
  res.json({ message: 'Password changed.' });
}));
module.exports = router;
