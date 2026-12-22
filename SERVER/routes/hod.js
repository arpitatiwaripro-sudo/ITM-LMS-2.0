// HOD panel APIs. A HOD only ever touches their own department(s).
const router = require('express').Router();
const User = require('../models/User');
const StudentProfile = require('../models/StudentProfile');
const TeachingAssignment = require('../models/TeachingAssignment');
const Timetable = require('../models/Timetable');
const Assignment = require('../models/Assignment');
const Quiz = require('../models/Quiz');
const Marks = require('../models/Marks');
const StudyMaterial = require('../models/StudyMaterial');
const AttendanceLog = require('../models/AttendanceLog');
const { protect, authorize } = require('../middleware/auth');
const crud = require('../utils/crud');
const { wrap, httpError, str } = require('../utils/helpers');
const { deptsOf } = require('../utils/roles');

router.use(protect, authorize('hod'));
const mine = (req) => deptsOf(req, 'hod');
const pickDept = (req) => { const d = str(req.query.department) || str(req.body?.department) || mine(req)[0]; if (!mine(req).includes(d)) throw httpError(403, 'That department is not yours.'); return d; };
const facultyOf = async (req) => (await User.find({ role: 'faculty', isActive: true, department: { $in: mine(req) } }).select('name employeeId department').lean());

router.get('/overview', wrap(async (req, res) => {
  const depts = mine(req), fac = await facultyOf(req);
  const [students, subjects, classes] = await Promise.all([StudentProfile.countDocuments({ department: { $in: depts } }), TeachingAssignment.distinct('subjectCode', { department: { $in: depts } }), Timetable.countDocuments({ department: { $in: depts } })]);
  res.json({ departments: depts, faculty: fac.length, students, subjects: subjects.length, scheduledClasses: classes });
}));
router.get('/faculty', wrap(async (req, res) => res.json(await facultyOf(req))));
router.get('/students', wrap(async (req, res) => {
  const profiles = await StudentProfile.find({ department: { $in: mine(req) } }).populate('user', 'name enrollmentNo').limit(500).lean();
  res.json(profiles.map((p) => ({ _id: p.user?._id, name: p.user?.name, enrollmentNo: p.user?.enrollmentNo, course: p.course, branch: p.branch, semester: p.semester, section: p.section })));
}));

const inDept = (doc, req) => mine(req).includes(doc.department);
const forceDept = (req) => ({ department: pickDept(req) });
const facultyCheck = (field) => async (req, res, next) => { try { if (req.body?.[field] && !(await User.exists({ _id: req.body[field], role: 'faculty', department: pickDept(req) }))) throw httpError(400, 'That faculty member is not in this department.'); next(); } catch (e) { next(e); } };
const FACULTY = { path: 'faculty', select: 'name employeeId' };
router.post('/teaching', facultyCheck('faculty')); router.put('/teaching/:id', facultyCheck('faculty'));
router.use('/teaching', crud(TeachingAssignment, { read: ['hod'], write: ['hod'], ownerOnly: false, fields: ['faculty', 'subject', 'subjectCode', 'course', 'branch', 'semester', 'section'], populate: FACULTY, force: forceDept, canTouch: inDept, queryHook: (req, q) => { q.department = { $in: mine(req) }; }, sort: { subject: 1 } }));
router.post('/timetable', facultyCheck('facultyUser')); router.put('/timetable/:id', facultyCheck('facultyUser'));
router.use('/timetable', crud(Timetable, { read: ['hod'], write: ['hod'], ownerOnly: false, fields: ['course', 'branch', 'semester', 'section', 'day', 'startTime', 'endTime', 'subject', 'subjectCode', 'faculty', 'facultyUser', 'classroom'], populate: { path: 'facultyUser', select: 'name' }, force: forceDept, canTouch: inDept, queryHook: (req, q) => { q.department = { $in: mine(req) }; }, sort: { day: 1, startTime: 1 },
  defaults: () => ({}) }));

// Read-only department views of faculty activity
router.get('/records/:kind', wrap(async (req, res) => {
  const ids = (await facultyOf(req)).map((f) => f._id), by = { createdBy: { $in: ids } };
  const kinds = {
    assignments: () => Assignment.find(by).sort({ deadline: -1 }).limit(200).lean().then((l) => l.map((a) => ({ _id: a._id, title: a.title, subject: a.subject, semester: a.semester, faculty: a.faculty, deadline: a.deadline, submissions: a.submissions?.length || 0 }))),
    quizzes: () => Quiz.find(by).sort({ date: -1 }).limit(200).select('title subject semester faculty date status').lean(),
    marks: () => Marks.find({ uploadedBy: { $in: ids } }).sort({ createdAt: -1 }).limit(200).populate('student', 'name enrollmentNo').lean(),
    materials: () => StudyMaterial.find({ department: { $in: mine(req) } }).sort({ createdAt: -1 }).limit(200).select('title type subject semester facultyName createdAt').lean(),
    attendance: async () => { const t = await TeachingAssignment.find({ department: { $in: mine(req) } }).lean(); const m = new Map(t.map((x) => [String(x._id), x])); return (await AttendanceLog.find({ teaching: { $in: t.map((x) => x._id) } }).sort({ date: -1 }).limit(200).lean()).map((l) => ({ _id: l._id, date: l.date, subject: m.get(String(l.teaching))?.subject, semester: m.get(String(l.teaching))?.semester, present: l.present.length, absent: l.absent.length })); },
  };
  if (!kinds[req.params.kind]) throw httpError(404, 'Unknown record type.');
  res.json(await kinds[req.params.kind]());
}));
module.exports = router;
