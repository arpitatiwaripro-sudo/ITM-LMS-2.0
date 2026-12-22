const router = require('express').Router();
const path = require('path');
const Leave = require('../models/Leave');
const User = require('../models/User');
const FacultyAttendance = require('../models/FacultyAttendance');
const { protect, authorize } = require('../middleware/auth');
const { uploadsRoot } = require('../middleware/upload');
const { wrap, str, httpError, escapeRe } = require('../utils/helpers');
const { notifyUsers } = require('../utils/notify');

router.use(protect, authorize('hr'));

router.get('/dashboard', wrap(async (req, res) => {
  const [faculty, pending, approved, rejected, recent] = await Promise.all([
    User.countDocuments({ role: 'faculty', isActive: true }), Leave.countDocuments({ status: 'Pending' }), Leave.countDocuments({ status: 'Approved' }), Leave.countDocuments({ status: 'Rejected' }),
    Leave.find().sort({ createdAt: -1 }).limit(6).populate('faculty', 'name employeeId department').lean(),
  ]);
  res.json({ faculty, pending, approved, rejected, recent });
}));
router.get('/faculty', wrap(async (req, res) => {
  const q = { role: 'faculty', isActive: true }; const s = str(req.query.q);
  if (s) q.$or = ['name', 'employeeId', 'department'].map((f) => ({ [f]: new RegExp(escapeRe(s), 'i') }));
  res.json(await User.find(q).select('name employeeId department email').sort({ name: 1 }).limit(500).lean());
}));
router.get('/leaves', wrap(async (req, res) => {
  const q = {}; const st = str(req.query.status); if (st) q.status = st;
  let list = await Leave.find(q).sort({ createdAt: -1 }).limit(300).populate('faculty', 'name employeeId department').lean();
  const s = str(req.query.q)?.toLowerCase();
  if (s) list = list.filter((l) => [l.faculty?.name, l.faculty?.employeeId, l.faculty?.department, l.type].join(' ').toLowerCase().includes(s));
  res.json(list);
}));
router.patch('/leaves/:id', wrap(async (req, res) => {
  const l = await Leave.findById(req.params.id);
  if (!l) throw httpError(404, 'Leave not found.');
  if (!['Approved', 'Rejected'].includes(req.body.status)) throw httpError(400, 'Choose Approved or Rejected.');
  if (l.status !== 'Pending') throw httpError(409, `This application is already ${l.status}.`);
  Object.assign(l, { status: req.body.status, remarks: req.body.remarks, decidedBy: req.user._id, decidedAt: new Date() });
  await l.save();
  await notifyUsers([l.faculty], { title: `Leave ${l.status.toLowerCase()}`, message: l.remarks || '', type: 'general', link: '/faculty' });
  res.json(l);
}));
router.get('/leaves/:id/attachment', wrap(async (req, res) => {
  const l = await Leave.findById(req.params.id);
  if (!l?.attachment?.path) throw httpError(404, 'No attachment.');
  res.download(path.join(uploadsRoot, l.attachment.path), l.attachment.originalName);
}));
// HR may correct faculty attendance records
router.get('/attendance', wrap(async (req, res) => {
  const q = {}; const d = str(req.query.date); if (d) q.date = d;
  res.json(await FacultyAttendance.find(q).sort({ date: -1 }).limit(300).populate('faculty', 'name employeeId department').lean());
}));
router.put('/attendance/:id', wrap(async (req, res) => {
  const r = await FacultyAttendance.findById(req.params.id);
  if (!r) throw httpError(404, 'Record not found.');
  const { status, remarks, inTime, outTime } = req.body;
  if (status) { if (!['Present', 'Half Day', 'Absent', 'On Leave'].includes(status)) throw httpError(400, 'Invalid status.'); r.status = status; }
  if (inTime) r.inTime = inTime; if (outTime) r.outTime = outTime;
  if (r.inTime && r.outTime) { const [a, b] = r.inTime.split(':').map(Number), [c, d] = r.outTime.split(':').map(Number); const m = (c * 60 + d) - (a * 60 + b); if (m < 0) throw httpError(400, 'Out time is before in time.'); r.totalMinutes = m; }
  r.remarks = remarks ?? r.remarks; r.editedBy = req.user._id; await r.save(); res.json(r);
}));
module.exports = router;
