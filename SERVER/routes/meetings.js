const router = require('express').Router();
const Meeting = require('../models/Meeting');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { wrap, pick, httpError } = require('../utils/helpers');
const { deptsOf, LABELS } = require('../utils/roles');
const { notifyUsers } = require('../utils/notify');

router.use(protect);
const CREATORS = ['director', 'dean_academic', 'dean_admin', 'dean_iqac', 'dean_alumni', 'dean_research', 'dsw', 'hod'];
const FIELDS = ['title', 'date', 'startTime', 'endTime', 'location', 'link', 'agenda', 'instructions', 'departments'];
const isPast = (m) => new Date(`${m.date}T${m.endTime}:00+05:30`) < new Date();
const split = (list) => ({ upcoming: list.filter((m) => !isPast(m) && m.status !== 'cancelled'), past: list.filter((m) => isPast(m) || m.status === 'cancelled') });

// Faculty (ID login): meetings for their department or for everyone
router.get('/mine', authorize('faculty'), wrap(async (req, res) => {
  const list = await Meeting.find({ departments: { $in: ['All', req.user.department].filter(Boolean) } }).sort({ date: -1, startTime: -1 }).lean();
  res.json(split(list));
}));

// Organisers: see their own meetings (Director sees all)
router.get('/', authorize(...CREATORS), wrap(async (req, res) => {
  const q = req.roles.includes('director') ? {} : { organiser: req.user._id };
  res.json(split(await Meeting.find(q).sort({ date: -1 }).lean()));
}));

router.post('/', authorize(...CREATORS), wrap(async (req, res) => {
  const d = pick(req.body, FIELDS);
  d.departments = Array.isArray(d.departments) ? d.departments : typeof d.departments === 'string' ? d.departments.split(',').map((x) => x.trim()).filter(Boolean) : [];
  const hodOnly = req.roles.includes('hod') && !req.roles.some((r) => r !== 'hod' && CREATORS.includes(r));
  if (hodOnly) { const mine = deptsOf(req, 'hod'); if (d.departments.some((x) => !mine.includes(x))) throw httpError(403, 'A HOD can only call meetings for their own department.'); if (!d.departments.length) d.departments = mine; }
  if (!d.departments.length) d.departments = ['All'];
  const primary = req.roles.find((r) => CREATORS.includes(r));
  const m = await Meeting.create({ ...d, organiser: req.user._id, organiserName: req.user.name, organiserRole: LABELS[primary] });
  const q = { role: 'faculty', isActive: true, ...(d.departments.includes('All') ? {} : { department: { $in: d.departments } }) };
  await notifyUsers((await User.find(q).select('_id').lean()).map((u) => u._id), { title: `Meeting: ${m.title}`, message: `${m.date} ${m.startTime}-${m.endTime}`, type: 'general', link: '/faculty' });
  res.status(201).json(m);
}));

async function mine(req) { const m = await Meeting.findById(req.params.id); if (!m) throw httpError(404, 'Not found.'); if (!req.roles.includes('director') && String(m.organiser) !== String(req.user._id)) throw httpError(403, 'You can only change meetings you created.'); return m; }
router.put('/:id', authorize(...CREATORS), wrap(async (req, res) => { const m = await mine(req); m.set(pick(req.body, FIELDS)); await m.save(); res.json(m); }));
router.post('/:id/cancel', authorize(...CREATORS), wrap(async (req, res) => { const m = await mine(req); m.status = 'cancelled'; await m.save(); res.json(m); }));
module.exports = router;
