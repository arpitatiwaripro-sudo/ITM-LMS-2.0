const router = require('express').Router();
const path = require('path');
const crypto = require('crypto');
const Complaint = require('../models/Complaint');
const { protect, authorize } = require('../middleware/auth');
const { upload, fileInfo, uploadsRoot } = require('../middleware/upload');
const { wrap, str, pick, httpError, escapeRe } = require('../utils/helpers');
const { notifyUsers } = require('../utils/notify');

router.use(protect);

router.get('/mine', authorize('student'), wrap(async (req, res) => {
  res.json(await Complaint.find({ student: req.user._id }).sort({ createdAt: -1 }).select('-history.by').lean());
}));

router.post('/', authorize('student'), upload('complaints', 'attachment'), wrap(async (req, res) => {
  const data = pick(req.body, ['title', 'category', 'issueType', 'department', 'description']);
  data.student = req.user._id;
  data.complaintId = `CMP-${Date.now().toString(36).toUpperCase()}${crypto.randomInt(100, 999)}`;
  if (req.file) data.attachment = fileInfo('complaints', req.file);
  data.history = [{ status: 'Submitted', remarks: 'Complaint submitted.', by: req.user._id }];
  res.status(201).json(await Complaint.create(data));
}));

// Admin: list with filters
router.get('/', authorize('admin'), wrap(async (req, res) => {
  const q = {};
  for (const f of ['category', 'status', 'assignedDepartment']) { const v = str(req.query[f]); if (v) q[f] = v; }
  const s = str(req.query.q);
  if (s) q.$or = ['title', 'complaintId', 'department'].map((f) => ({ [f]: new RegExp(escapeRe(s), 'i') }));
  res.json(await Complaint.find(q).sort({ createdAt: -1 }).limit(300).populate('student', 'name enrollmentNo').lean());
}));

// Admin: assign department, change status, add remarks (adds to history and notifies the student)
router.patch('/:id', authorize('admin'), wrap(async (req, res) => {
  const c = await Complaint.findById(req.params.id);
  if (!c) throw httpError(404, 'Complaint not found.');
  const { status, assignedDepartment, remarks } = req.body;
  if (status && !Complaint.STATUSES.includes(status)) throw httpError(400, 'Invalid status.');
  if (status) c.status = status;
  if (typeof assignedDepartment === 'string') c.assignedDepartment = assignedDepartment;
  if (typeof remarks === 'string') c.remarks = remarks;
  c.history.push({ status: c.status, remarks: c.remarks, assignedDepartment: c.assignedDepartment, by: req.user._id });
  await c.save();
  await notifyUsers([c.student], { title: `Complaint ${c.complaintId}: ${c.status}`, message: c.remarks || 'Your complaint was updated.', type: 'complaint', link: '/complaints' });
  res.json(c);
}));

// Attachment: only the student who filed it, or an admin
router.get('/:id/attachment', wrap(async (req, res) => {
  const c = await Complaint.findById(req.params.id);
  if (!c || !c.attachment?.path) throw httpError(404, 'No attachment.');
  if (req.user.role !== 'admin' && String(c.student) !== String(req.user._id)) throw httpError(403, 'You do not have permission to do this.');
  res.download(path.join(uploadsRoot, c.attachment.path), c.attachment.originalName);
}));
module.exports = router;
