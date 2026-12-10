const router = require('express').Router();
const Timetable = require('../models/Timetable');
const Quiz = require('../models/Quiz');
const Assignment = require('../models/Assignment');
const { protect, authorize } = require('../middleware/auth');
const { upload, fileInfo } = require('../middleware/upload');
const crud = require('../utils/crud');
const { wrap, httpError } = require('../utils/helpers');
const { studentsOfClass } = require('../utils/scope');
const { notifyUsers } = require('../utils/notify');

const CLASS = ['course', 'branch', 'semester', 'section'];
const classFilters = [...CLASS, 'subject'];
const dateText = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

// A student may submit once, with an optional file. Other students' submissions are never returned to students.
router.post('/assignments/:id/submit', protect, authorize('student'), upload('assignments', 'attachment'), wrap(async (req, res) => {
  const a = await Assignment.findById(req.params.id);
  if (!a) throw httpError(404, 'Assignment not found.');
  if (a.submissions.some((s) => String(s.student) === String(req.user._id))) throw httpError(409, 'You have already submitted this assignment.');
  a.submissions.push({ student: req.user._id, file: req.file ? { path: `assignments/${req.file.filename}`, originalName: req.file.originalname } : undefined });
  await a.save();
  res.json({ ok: true });
}));

router.use('/timetables', protect, crud(Timetable, {
  fields: ['course', 'branch', 'semester', 'section', 'day', 'startTime', 'endTime', 'subject', 'subjectCode', 'faculty', 'classroom'],
  filters: [...classFilters, 'day'], scoped: true, sort: { day: 1, startTime: 1 }, ownerOnly: false,
}));

router.use('/quizzes', protect, crud(Quiz, {
  fields: ['title', 'subject', 'course', 'branch', 'semester', 'section', 'date', 'startTime', 'durationMinutes', 'maxMarks', 'faculty'],
  filters: classFilters, scoped: true, sort: { date: 1 },
  afterCreate: async (d) => notifyUsers(await studentsOfClass(d), { title: `Quiz scheduled: ${d.title}`, message: `${d.subject} on ${dateText(d.date)} at ${d.startTime}`, type: 'quiz', link: '/classes' }),
}));

router.use('/assignments', protect, crud(Assignment, {
  fields: ['title', 'subject', 'description', 'course', 'branch', 'semester', 'section', 'assignedDate', 'deadline', 'faculty'],
  filters: classFilters, scoped: true, sort: { deadline: 1 },
  transform: (d, req) => {
    if (req.user.role !== 'student') return { ...d, submissions: undefined, submissionCount: d.submissions?.length || 0 };
    const mine = (d.submissions || []).find((s) => String(s.student) === String(req.user._id));
    return { ...d, submissions: undefined, mySubmission: mine ? { submittedAt: mine.submittedAt, fileName: mine.file?.originalName } : null };
  },
  afterCreate: async (d) => notifyUsers(await studentsOfClass(d), { title: `New assignment: ${d.title}`, message: `${d.subject}, due ${dateText(d.deadline)}`, type: 'assignment', link: '/classes' }),
}));
module.exports = router;
