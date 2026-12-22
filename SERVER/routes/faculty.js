// Faculty Dashboard APIs. ID-login faculty only (designation login cannot reach these).
const router = require('express').Router();
const path = require('path');
const FacultyAttendance = require('../models/FacultyAttendance');
const SalaryProfile = require('../models/SalaryProfile');
const SalaryRecord = require('../models/SalaryRecord');
const Leave = require('../models/Leave');
const Timetable = require('../models/Timetable');
const TeachingAssignment = require('../models/TeachingAssignment');
const StudentProfile = require('../models/StudentProfile');
const Attendance = require('../models/Attendance');
const AttendanceLog = require('../models/AttendanceLog');
const Marks = require('../models/Marks');
const { protect, authorize } = require('../middleware/auth');
const { upload, fileInfo, uploadsRoot } = require('../middleware/upload');
const { wrap, httpError, pick } = require('../utils/helpers');
const { attendanceStats } = require('../utils/attendance');
const { notifyUsers } = require('../utils/notify');
const { salaryPdf } = require('../utils/pdf');

router.use(protect, authorize('faculty'));
const TZ = 'Asia/Kolkata';
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
const hhmm = (d) => d.toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });

router.get('/me', wrap(async (req, res) => {
  const u = req.user;
  res.json({ name: u.name, employeeId: u.employeeId, email: u.email, department: u.department, designations: (u.designations || []).map((d) => ({ role: d.role, department: d.department })), designationEmail: u.designationEmail });
}));

// ---- daily attendance (IN / OUT) ----
router.get('/attendance', wrap(async (req, res) => {
  const list = await FacultyAttendance.find({ faculty: req.user._id }).sort({ date: -1 }).limit(90).lean();
  res.json({ today: today(), todayRecord: list.find((r) => r.date === today()) || null, records: list, totalMinutes: list.reduce((s, r) => s + (r.totalMinutes || 0), 0) });
}));
router.post('/attendance/in', wrap(async (req, res) => {
  if (await FacultyAttendance.exists({ faculty: req.user._id, date: today() })) throw httpError(409, 'You have already checked in today.');
  const now = new Date();
  res.status(201).json(await FacultyAttendance.create({ faculty: req.user._id, date: today(), inAt: now, inTime: hhmm(now), status: 'Present' }));
}));
router.post('/attendance/out', wrap(async (req, res) => {
  const r = await FacultyAttendance.findOne({ faculty: req.user._id, date: today() });
  if (!r) throw httpError(409, 'Check in first.');
  if (r.outAt) throw httpError(409, 'You have already checked out today.');
  const now = new Date();
  r.outAt = now; r.outTime = hhmm(now); r.totalMinutes = Math.max(0, Math.round((now - r.inAt) / 60000));
  if (r.totalMinutes < 240) r.status = 'Half Day';
  await r.save();
  res.json(r);
}));

// ---- salary (read only) ----
router.get('/salary', wrap(async (req, res) => {
  const [profile, records] = await Promise.all([SalaryProfile.findOne({ faculty: req.user._id }).lean(), SalaryRecord.find({ faculty: req.user._id }).sort({ month: -1 }).lean()]);
  res.json({ profile, records });
}));
router.get('/salary/:id/pdf', wrap(async (req, res) => {
  const r = await SalaryRecord.findOne({ _id: req.params.id, faculty: req.user._id }).lean();
  if (!r) throw httpError(404, 'Salary record not found.');
  salaryPdf(res, { record: r, faculty: req.user });
}));

// ---- leave ----
router.get('/leaves', wrap(async (req, res) => res.json(await Leave.find({ faculty: req.user._id }).sort({ createdAt: -1 }).lean())));
router.post('/leaves', upload('leaves', 'attachment'), wrap(async (req, res) => {
  const d = pick(req.body, ['type', 'startDate', 'endDate', 'reason']);
  if (new Date(d.endDate) < new Date(d.startDate)) throw httpError(400, 'End date cannot be before the start date.');
  if (req.file) d.attachment = fileInfo('leaves', req.file);
  res.status(201).json(await Leave.create({ ...d, faculty: req.user._id }));
}));
router.post('/leaves/:id/cancel', wrap(async (req, res) => {
  const l = await Leave.findOne({ _id: req.params.id, faculty: req.user._id });
  if (!l) throw httpError(404, 'Leave not found.');
  if (l.status !== 'Pending') throw httpError(409, 'Only pending applications can be cancelled.');
  l.status = 'Cancelled'; await l.save(); res.json(l);
}));

// ---- my teaching schedule + classes ----
router.get('/schedule', wrap(async (req, res) => res.json(await Timetable.find({ facultyUser: req.user._id }).sort({ day: 1, startTime: 1 }).lean())));
router.get('/classes', wrap(async (req, res) => res.json(await TeachingAssignment.find({ faculty: req.user._id }).sort({ subject: 1 }).lean())));

async function myClass(req) {
  const t = await TeachingAssignment.findOne({ _id: req.params.id, faculty: req.user._id });
  if (!t) throw httpError(404, 'Class not found.');
  return t;
}
async function students(t) {
  const q = { course: t.course, semester: t.semester };
  if (t.section !== 'All') q.section = t.section;
  if (t.branch !== 'All') q.branch = t.branch;
  const profiles = await StudentProfile.find(q).populate('user', 'name enrollmentNo isActive').lean();
  return profiles.filter((p) => p.user?.isActive).map((p) => ({ _id: p.user._id, name: p.user.name, enrollmentNo: p.user.enrollmentNo })).sort((a, b) => a.name.localeCompare(b.name));
}
router.get('/classes/:id/students', wrap(async (req, res) => res.json(await students(await myClass(req)))));

router.post('/classes/:id/attendance', wrap(async (req, res) => {
  const t = await myClass(req), list = await students(t), ok = new Set(list.map((s) => String(s._id)));
  const recs = (req.body.records || []).filter((r) => ok.has(String(r.student)));
  if (!recs.length) throw httpError(400, 'No students to mark.');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(req.body.date || '') ? req.body.date : today();
  if (await AttendanceLog.exists({ teaching: t._id, date, ...(req.body.session ? { session: req.body.session } : {}) }) && !req.body.again) throw httpError(409, 'Attendance for this class is already marked for that date. Tick "mark another lecture" to add another lecture.');
  await Attendance.bulkWrite(recs.map((r) => ({ updateOne: { filter: { student: r.student, subjectCode: t.subjectCode, semester: t.semester }, update: { $inc: { totalLectures: 1, attendedLectures: r.present ? 1 : 0 }, $set: { subject: t.subject, updatedBy: req.user._id } }, upsert: true } })));
  await AttendanceLog.create({ teaching: t._id, date, present: recs.filter((r) => r.present).map((r) => r.student), absent: recs.filter((r) => !r.present).map((r) => r.student), markedBy: req.user._id });
  const low = await Attendance.find({ student: { $in: recs.filter((r) => !r.present).map((r) => r.student) }, subjectCode: t.subjectCode, semester: t.semester }).lean();
  await notifyUsers(low.filter((u) => !attendanceStats(u.attendedLectures, u.totalLectures, Number(process.env.ATTENDANCE_TARGET) || 75).achieved).map((u) => u.student), { title: `Attendance below target in ${t.subject}`, message: 'Open the Attendance portal for details.', type: 'attendance', link: '/attendance' });
  res.json({ marked: recs.length });
}));
router.get('/classes/:id/attendance-history', wrap(async (req, res) => {
  const t = await myClass(req);
  res.json((await AttendanceLog.find({ teaching: t._id }).sort({ date: -1, createdAt: -1 }).limit(100).populate('absent', 'name enrollmentNo').lean()).map((l) => ({ _id: l._id, date: l.date, presentCount: l.present.length, absentCount: l.absent.length, absent: l.absent })));
}));
// correct one student's totals in this subject
router.put('/classes/:id/attendance/:student', wrap(async (req, res) => {
  const t = await myClass(req);
  const total = Number(req.body.totalLectures), att = Number(req.body.attendedLectures);
  if (!(total >= 0 && att >= 0 && att <= total)) throw httpError(400, 'Attended lectures cannot exceed total lectures.');
  const r = await Attendance.findOneAndUpdate({ student: req.params.student, subjectCode: t.subjectCode, semester: t.semester }, { totalLectures: total, attendedLectures: att, subject: t.subject, updatedBy: req.user._id }, { upsert: true, new: true });
  res.json(r);
}));
router.get('/classes/:id/attendance', wrap(async (req, res) => {
  const t = await myClass(req);
  res.json(await Attendance.find({ subjectCode: t.subjectCode, semester: t.semester }).populate('student', 'name enrollmentNo').lean());
}));

// ---- marks upload (midterm / activity / internal) ----
router.get('/classes/:id/marks', wrap(async (req, res) => {
  const t = await myClass(req);
  res.json(await Marks.find({ subjectCode: t.subjectCode, semester: t.semester, uploadedBy: req.user._id }).populate('student', 'name enrollmentNo').sort({ type: 1 }).lean());
}));
router.post('/classes/:id/marks', wrap(async (req, res) => {
  const t = await myClass(req), ok = new Set((await students(t)).map((s) => String(s._id)));
  const { type, maxMarks, records } = req.body;
  if (!['midterm', 'activity', 'internal'].includes(type)) throw httpError(400, 'Choose the marks type.');
  const max = Number(maxMarks);
  if (!(max >= 1)) throw httpError(400, 'Enter the maximum marks.');
  const rows = (records || []).filter((r) => ok.has(String(r.student)) && r.marks !== '' && r.marks !== null && r.marks !== undefined);
  if (!rows.length) throw httpError(400, 'Enter marks for at least one student.');
  for (const r of rows) { const m = Number(r.marks); if (!(m >= 0 && m <= max)) throw httpError(400, `Marks must be between 0 and ${max}.`); }
  await Marks.bulkWrite(rows.map((r) => ({ updateOne: { filter: { student: r.student, type, subjectCode: t.subjectCode, semester: t.semester }, update: { $set: { subject: t.subject, marks: Number(r.marks), maxMarks: max, remarks: r.remarks, uploadedBy: req.user._id } }, upsert: true } })));
  await notifyUsers(rows.map((r) => r.student), { title: `${type === 'midterm' ? 'Mid-term' : type === 'activity' ? 'Activity' : 'Internal'} marks uploaded: ${t.subject}`, type: 'general', link: '/results' });
  res.json({ saved: rows.length });
}));
module.exports = router;
