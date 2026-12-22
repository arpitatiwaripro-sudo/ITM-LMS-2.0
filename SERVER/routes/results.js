const router = require('express').Router();
const Result = require('../models/Result');
const Marks = require('../models/Marks');
const StudentProfile = require('../models/StudentProfile');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const crud = require('../utils/crud');
const { wrap, httpError } = require('../utils/helpers');
const { notifyUsers } = require('../utils/notify');
const { resultPdf } = require('../utils/pdf');

router.use(protect);

router.get('/me', authorize('student'), wrap(async (req, res) => {
  res.json(await Result.find({ student: req.user._id }).sort({ semester: -1 }).select('-publishedBy').lean());
}));

router.get('/marks/me', authorize('student'), wrap(async (req, res) => {
  const q = { student: req.user._id };
  if (['midterm', 'activity', 'internal'].includes(req.query.type)) q.type = req.query.type;
  res.json(await Marks.find(q).sort({ semester: -1, subject: 1 }).lean());
}));

router.get('/:id/pdf', wrap(async (req, res, next) => {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) return next();
  const result = await Result.findById(req.params.id).lean();
  if (!result) throw httpError(404, 'Result not found.');
  if (req.user.role !== 'admin' && String(result.student) !== String(req.user._id)) throw httpError(403, 'You do not have permission to do this.');
  const [student, profile] = await Promise.all([User.findById(result.student).lean(), StudentProfile.findOne({ user: result.student }).lean()]);
  resultPdf(res, { result, student, profile });
}));

// Only administrators can upload or change results. Grades, SGPA and CGPA are entered as given by the institute.
router.use('/', crud(Result, {
  read: ['admin'], write: ['admin'], fields: ['student', 'semester', 'session', 'examSession', 'subjects', 'sgpa', 'cgpa', 'status'],
  populate: { path: 'student', select: 'name enrollmentNo' }, filters: ['student', 'semester'], sort: { createdAt: -1 },
  defaults: (req) => ({ publishedBy: req.user._id }),
  afterCreate: (d) => notifyUsers([d.student], { title: `Semester ${d.semester} result published`, message: 'Open the Results portal to view it.', type: 'general', link: '/results' }),
}));
module.exports = router;
