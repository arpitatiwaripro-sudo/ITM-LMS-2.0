const router = require('express').Router();
const path = require('path');
const Timetable = require('../models/Timetable');
const Assignment = require('../models/Assignment');
const { protect, authorize } = require('../middleware/auth');
const { upload, fileInfo, uploadsRoot } = require('../middleware/upload');
const crud = require('../utils/crud');
const { wrap, httpError } = require('../utils/helpers');
const { studentsOfClass, studentScope } = require('../utils/scope');
const { notifyUsers } = require('../utils/notify');

const CLASS = ['course', 'branch', 'semester', 'section'];
const classFilters = [...CLASS, 'subject'];
const dateText = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const isStaff = (req) => req.roles.includes('admin') || req.roles.includes('faculty');
const ownsAssignment = (a, req) => req.roles.includes('admin') || String(a.createdBy) === String(req.user._id);

// ---- student: submit / resubmit ----
router.post('/assignments/:id/submit', protect, authorize('student'), upload('assignments', 'document'), wrap(async (req, res) => {
  const a = await Assignment.findOne({ _id: req.params.id, ...(await studentScope(req.user._id)) });
  if (!a) throw httpError(404, 'Assignment not found.');
  if (!req.file) throw httpError(400, 'Attach your completed assignment (PDF, DOC, DOCX, PPT or image).');
  const sub = a.submissions.find((s) => String(s.student) === String(req.user._id));
  const file = { path: `assignments/${req.file.filename}`, originalName: req.file.originalname };
  if (sub) {
    if (!sub.allowResubmit) throw httpError(409, 'You have already submitted this assignment. Ask your faculty to allow resubmission.');
    Object.assign(sub, { file, submittedAt: new Date(), allowResubmit: false, evaluated: false, marks: undefined, feedback: undefined });
  } else {
    if (new Date(a.deadline).getTime() + 86400000 - 1 < Date.now() && !a.allowLate) { /* late submissions are accepted and shown as late */ }
    a.submissions.push({ student: req.user._id, file });
  }
  await a.save();
  res.json({ ok: true, late: new Date() > new Date(new Date(a.deadline).getTime() + 86400000 - 1) });
}));

// ---- download: reference file (any class member / owner) and submissions (owner of submission / faculty) ----
router.get('/assignments/:id/file', protect, wrap(async (req, res) => {
  const a = await Assignment.findById(req.params.id).lean();
  if (!a?.file?.path) throw httpError(404, 'No file.');
  if (req.roles.includes('student') && !(await Assignment.exists({ _id: a._id, ...(await studentScope(req.user._id)) }))) throw httpError(404, 'No file.');
  res.download(path.join(uploadsRoot, a.file.path), a.file.originalName);
}));
router.get('/assignments/:id/submissions', protect, authorize('faculty', 'admin'), wrap(async (req, res) => {
  const a = await Assignment.findById(req.params.id).populate('submissions.student', 'name enrollmentNo').lean();
  if (!a) throw httpError(404, 'Assignment not found.');
  if (!ownsAssignment(a, req)) throw httpError(403, 'You can only open your own assignments.');
  const expected = await studentsOfClass(a);
  res.json({ assignment: { _id: a._id, title: a.title, subject: a.subject, maxMarks: a.maxMarks, deadline: a.deadline }, expected: expected.length, submissions: a.submissions.map((s) => ({ ...s, file: undefined, fileName: s.file?.originalName })) });
}));
router.get('/assignments/:id/submissions/:sid/file', protect, wrap(async (req, res) => {
  const a = await Assignment.findById(req.params.id);
  const s = a?.submissions.id(req.params.sid);
  if (!s?.file?.path) throw httpError(404, 'No file.');
  const own = String(s.student) === String(req.user._id);
  if (!own && !(isStaff(req) && ownsAssignment(a, req))) throw httpError(403, 'You do not have permission to do this.');
  res.download(path.join(uploadsRoot, s.file.path), s.file.originalName);
}));
// marks, feedback, allow resubmission
router.patch('/assignments/:id/submissions/:sid', protect, authorize('faculty', 'admin'), wrap(async (req, res) => {
  const a = await Assignment.findById(req.params.id);
  if (!a) throw httpError(404, 'Assignment not found.');
  if (!ownsAssignment(a, req)) throw httpError(403, 'You can only evaluate your own assignments.');
  const s = a.submissions.id(req.params.sid);
  if (!s) throw httpError(404, 'Submission not found.');
  const { marks, feedback, allowResubmit } = req.body;
  if (marks !== undefined && marks !== '') { const m = Number(marks); if (!(m >= 0 && m <= a.maxMarks)) throw httpError(400, `Marks must be between 0 and ${a.maxMarks}.`); s.marks = m; s.evaluated = true; s.evaluatedAt = new Date(); }
  if (typeof feedback === 'string') s.feedback = feedback;
  if (allowResubmit !== undefined) s.allowResubmit = allowResubmit === true || allowResubmit === 'true';
  await a.save();
  await notifyUsers([s.student], { title: `Assignment evaluated: ${a.title}`, message: s.evaluated ? `Marks: ${s.marks}/${a.maxMarks}` : 'Faculty updated your submission.', type: 'assignment', link: '/classes' });
  res.json({ ok: true });
}));

router.use('/timetables', protect, crud(Timetable, {
  fields: ['course', 'branch', 'semester', 'section', 'day', 'startTime', 'endTime', 'subject', 'subjectCode', 'faculty', 'classroom', 'department'],
  filters: [...classFilters, 'day'], scoped: true, sort: { day: 1, startTime: 1 }, write: ['admin'], ownerOnly: false,
}));

router.use('/assignments', protect, crud(Assignment, {
  fields: ['title', 'subject', 'description', 'course', 'branch', 'semester', 'section', 'assignedDate', 'deadline', 'faculty', 'maxMarks'],
  filters: classFilters, scoped: true, sort: { deadline: 1 },
  up: { dest: 'assignments', kind: 'document', map: (f) => ({ file: fileInfo('assignments', f) }) },
  transform: (d, req) => {
    const base = { ...d, submissions: undefined, hasFile: !!d.file?.path, file: undefined };
    if (req.roles.includes('student')) {
      const mine = (d.submissions || []).find((s) => String(s.student) === String(req.user._id));
      return { ...base, mySubmission: mine ? { _id: mine._id, submittedAt: mine.submittedAt, fileName: mine.file?.originalName, marks: mine.marks, feedback: mine.feedback, evaluated: mine.evaluated, allowResubmit: mine.allowResubmit } : null };
    }
    const subs = d.submissions || [];
    return { ...base, submissionCount: subs.length, evaluatedCount: subs.filter((s) => s.evaluated).length };
  },
  afterCreate: async (d) => notifyUsers(await studentsOfClass(d), { title: `New assignment: ${d.title}`, message: `${d.subject}, due ${dateText(d.deadline)}`, type: 'assignment', link: '/classes' }),
}));
module.exports = router;
