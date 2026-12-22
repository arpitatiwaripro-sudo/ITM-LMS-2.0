const router = require('express').Router();
const Feedback = require('../models/Feedback');
const StudentProfile = require('../models/StudentProfile');
const { protect, authorize } = require('../middleware/auth');
const { wrap, str, pick, httpError } = require('../utils/helpers');
const { deptsOf } = require('../utils/roles');

router.use(protect);
const ACADEMIC = ['Teaching quality', 'Faculty performance', 'Subject understanding', 'Classroom teaching', 'Academic activities', 'Study materials', 'Academic facilities'];
const COLLEGE = ['College infrastructure', 'Campus facilities', 'Transportation', 'Administration', 'Library', 'Canteen', 'Cleanliness', 'General college experience'];

router.get('/topics', (req, res) => res.json({ academic: ACADEMIC, college: COLLEGE }));

router.post('/', authorize('student'), wrap(async (req, res) => {
  const d = pick(req.body, ['type', 'topic', 'subject', 'facultyName', 'rating', 'suggestion', 'anonymous']);
  if (!['academic', 'college'].includes(d.type)) throw httpError(400, 'Choose Academic or College feedback.');
  if (!(d.type === 'academic' ? ACADEMIC : COLLEGE).includes(d.topic)) throw httpError(400, 'Choose a topic.');
  d.rating = Number(d.rating);
  if (!(d.rating >= 1 && d.rating <= 5)) throw httpError(400, 'Give a rating from 1 to 5.');
  d.student = req.user._id; d.anonymous = d.anonymous === true || d.anonymous === 'true';
  d.department = (await StudentProfile.findOne({ user: req.user._id }).lean())?.department;
  res.status(201).json(await Feedback.create(d));
}));

router.get('/mine', authorize('student'), wrap(async (req, res) => res.json(await Feedback.find({ student: req.user._id }).sort({ createdAt: -1 }).lean())));

// Staff: academic feedback -> HOD (own department), IQAC, Director. College feedback -> Dean Admin, IQAC, Director.
router.get('/manage', authorize('hod', 'dean_iqac', 'director', 'dean_admin', 'dean_academic'), wrap(async (req, res) => {
  const type = str(req.query.type) || 'academic';
  const allowed = type === 'academic' ? ['hod', 'dean_iqac', 'director', 'dean_academic'] : ['dean_admin', 'dean_iqac', 'director'];
  if (!req.roles.some((r) => allowed.includes(r))) throw httpError(403, 'You do not have permission to do this.');
  const q = { type };
  if (type === 'academic' && req.roles.includes('hod') && !req.roles.some((r) => ['dean_iqac', 'director', 'dean_academic'].includes(r))) q.department = { $in: deptsOf(req, 'hod') };
  const list = await Feedback.find(q).sort({ createdAt: -1 }).limit(500).populate('student', 'name enrollmentNo').lean();
  const rows = list.map(({ student, ...f }) => ({ ...f, student: f.anonymous ? null : student }));
  const avg = rows.length ? Math.round((rows.reduce((s, r) => s + r.rating, 0) / rows.length) * 100) / 100 : 0;
  res.json({ count: rows.length, average: avg, rows });
}));
module.exports = router;
