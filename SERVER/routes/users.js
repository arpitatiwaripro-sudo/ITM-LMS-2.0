const router = require('express').Router();
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const { protect, authorize } = require('../middleware/auth');
const { wrap, str, httpError, escapeRe } = require('../utils/helpers');

const SIMPLE = ['rollNo', 'course', 'branch', 'department', 'semester', 'section', 'batch', 'session', 'dob', 'gender', 'phone', 'address'];
const toProfile = (b) => {
  const p = {};
  SIMPLE.forEach((k) => { if (b[k] !== undefined && b[k] !== '') p[k] = b[k]; });
  p.guardian = { name: b.guardianName, relation: b.guardianRelation, phone: b.guardianPhone };
  p.emergencyContact = { name: b.emergencyName, phone: b.emergencyPhone };
  return p;
};
const flat = (u, p) => ({
  _id: u._id, name: u.name, email: u.email, enrollmentNo: u.enrollmentNo, employeeId: u.employeeId, role: u.role, isActive: u.isActive,
  ...(p ? { ...Object.fromEntries(SIMPLE.map((k) => [k, p[k]])), guardianName: p.guardian?.name, guardianRelation: p.guardian?.relation, guardianPhone: p.guardian?.phone, emergencyName: p.emergencyContact?.name, emergencyPhone: p.emergencyContact?.phone } : {}),
});

router.use(protect);

// Admin: everyone. Faculty: students only (needed for attendance).
router.get('/', authorize('admin', 'faculty'), wrap(async (req, res) => {
  const role = str(req.query.role) || 'student';
  if (req.user.role === 'faculty' && role !== 'student') throw httpError(403, 'You do not have permission to do this.');
  const pq = {};
  for (const f of ['course', 'branch', 'semester', 'section']) { const v = str(req.query[f]); if (v) pq[f] = v; }
  const q = { role };
  if (Object.keys(pq).length) q._id = { $in: (await StudentProfile.find(pq).select('user').lean()).map((p) => p.user) };
  const s = str(req.query.q);
  if (s) q.$or = ['name', 'email', 'enrollmentNo', 'employeeId'].map((f) => ({ [f]: new RegExp(escapeRe(s), 'i') }));
  const users = await User.find(q).sort({ name: 1 }).limit(1000).lean();
  const profiles = await StudentProfile.find({ user: { $in: users.map((u) => u._id) } }).lean();
  const byUser = new Map(profiles.map((p) => [String(p.user), p]));
  res.json(users.map((u) => flat(u, byUser.get(String(u._id)))));
}));

router.post('/', authorize('admin'), wrap(async (req, res) => {
  const b = req.body;
  if (!['student', 'faculty', 'admin'].includes(b.role)) throw httpError(400, 'Choose a role.');
  if (typeof b.password !== 'string' || b.password.length < 8) throw httpError(400, 'Password must be at least 8 characters.');
  const user = await User.create({ name: b.name, email: b.email || undefined, enrollmentNo: b.enrollmentNo || undefined, employeeId: b.employeeId || undefined, password: b.password, role: b.role });
  if (b.role === 'student') {
    try { await StudentProfile.create({ user: user._id, enrollmentNo: user.enrollmentNo, ...toProfile(b) }); }
    catch (e) { await user.deleteOne(); throw e; }
  }
  res.status(201).json({ _id: user._id });
}));

router.put('/:id', authorize('admin'), wrap(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'User not found.');
  const b = req.body;
  ['name', 'email', 'enrollmentNo', 'employeeId'].forEach((k) => { if (b[k] !== undefined) user[k] = b[k] || undefined; });
  if (b.isActive !== undefined) user.isActive = b.isActive === true || b.isActive === 'true';
  if (b.password) { if (b.password.length < 8) throw httpError(400, 'Password must be at least 8 characters.'); user.password = b.password; }
  await user.save();
  if (user.role === 'student') await StudentProfile.findOneAndUpdate({ user: user._id }, { enrollmentNo: user.enrollmentNo, ...toProfile(b) }, { upsert: true, runValidators: true });
  res.json({ ok: true });
}));

router.delete('/:id', authorize('admin'), wrap(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw httpError(400, 'You cannot deactivate your own account.');
  const u = await User.findById(req.params.id);
  if (!u) throw httpError(404, 'User not found.');
  u.isActive = false;
  await u.save();
  res.json({ ok: true });
}));
module.exports = router;
