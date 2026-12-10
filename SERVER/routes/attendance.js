const router = require('express').Router();
const Attendance = require('../models/Attendance');
const { protect, authorize } = require('../middleware/auth');
const crud = require('../utils/crud');
const { wrap, httpError } = require('../utils/helpers');
const { attendanceStats } = require('../utils/attendance');
const { notifyUsers } = require('../utils/notify');

const TARGET = Number(process.env.ATTENDANCE_TARGET) || 75;
router.use(protect);

// Student: read-only view with calculated stats
router.get('/me', authorize('student'), wrap(async (req, res) => {
  const rows = await Attendance.find({ student: req.user._id }).sort({ semester: -1, subject: 1 }).lean();
  const subjects = rows.map((r) => ({ _id: r._id, subject: r.subject, subjectCode: r.subjectCode, semester: r.semester, totalLectures: r.totalLectures, attendedLectures: r.attendedLectures, ...attendanceStats(r.attendedLectures, r.totalLectures, TARGET) }));
  const total = rows.reduce((s, r) => s + r.totalLectures, 0), attended = rows.reduce((s, r) => s + r.attendedLectures, 0);
  res.json({ target: TARGET, overall: { totalLectures: total, attendedLectures: attended, ...attendanceStats(attended, total, TARGET) }, subjects });
}));

// Faculty/admin: mark one lecture for many students at once
router.post('/mark', authorize('faculty', 'admin'), wrap(async (req, res) => {
  const { subject, subjectCode, semester, records } = req.body;
  if (!subject || !subjectCode || !semester || !Array.isArray(records) || !records.length) throw httpError(400, 'Subject, code, semester and at least one student are required.');
  await Attendance.bulkWrite(records.map((r) => ({
    updateOne: {
      filter: { student: r.student, subjectCode: String(subjectCode).toUpperCase(), semester: Number(semester) },
      update: { $inc: { totalLectures: 1, attendedLectures: r.present ? 1 : 0 }, $set: { subject, updatedBy: req.user._id } },
      upsert: true,
    },
  })));
  // Warn absent students whose attendance is now below target
  const absent = records.filter((r) => !r.present).map((r) => r.student);
  const updated = await Attendance.find({ student: { $in: absent }, subjectCode: String(subjectCode).toUpperCase(), semester: Number(semester) }).lean();
  const low = updated.filter((u) => !attendanceStats(u.attendedLectures, u.totalLectures, TARGET).achieved);
  await notifyUsers(low.map((u) => u.student), { title: `Attendance below ${TARGET}% in ${subject}`, message: 'Check the Attendance portal to see how many classes you need.', type: 'attendance', link: '/attendance' });
  res.json({ updated: records.length });
}));

// Direct correction of a student's subject totals
router.use('/records', crud(Attendance, {
  read: ['faculty', 'admin'], write: ['faculty', 'admin'], ownerOnly: false,
  fields: ['student', 'subject', 'subjectCode', 'semester', 'totalLectures', 'attendedLectures'],
  populate: { path: 'student', select: 'name enrollmentNo' }, filters: ['student', 'semester', 'subjectCode'], sort: { subject: 1 },
}));
module.exports = router;
