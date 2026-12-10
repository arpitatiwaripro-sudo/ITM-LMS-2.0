// Creates the first administrator plus clearly labelled DEMO records so every portal has something to show.
//   npm run seed            create (random passwords are printed once)
//   npm run seed -- --reset remove all demo records and recreate them
//   npm run seed -- --clear remove all demo records only
// Real data is entered by the administrator in the Admin Panel.
require('dotenv').config();
const crypto = require('crypto');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const M = (n) => require(`../models/${n}`);
const [User, Profile, Bus, BusAssignment, FeeRecord, FeeReceipt, Attendance, Timetable, Quiz, Assignment, Study, Result, Ann, Act, Blog, Notification] =
  ['User', 'StudentProfile', 'Bus', 'BusAssignment', 'FeeRecord', 'FeeReceipt', 'Attendance', 'Timetable', 'Quiz', 'Assignment', 'StudyMaterial', 'Result', 'Announcement', 'Activity', 'BlogPost', 'Notification'].map(M);

const pw = () => crypto.randomBytes(6).toString('base64url') + 'a1#';
const day = 86400000, at = (n) => new Date(Date.now() + n * day);

async function clear() {
  const demo = (await User.find({ isDemo: true }).select('_id').lean()).map((u) => u._id);
  const by = { createdBy: { $in: demo } };
  await Promise.all([
    Profile.deleteMany({ user: { $in: demo } }), BusAssignment.deleteMany({ student: { $in: demo } }), Bus.deleteMany({ busNumber: /^DEMO-/ }),
    FeeRecord.deleteMany({ student: { $in: demo } }), FeeReceipt.deleteMany({ student: { $in: demo } }), Attendance.deleteMany({ student: { $in: demo } }),
    Timetable.deleteMany(by), Quiz.deleteMany(by), Assignment.deleteMany(by), Study.deleteMany(by), Result.deleteMany({ isDemo: true }),
    Ann.deleteMany({ isDemo: true }), Act.deleteMany({ isDemo: true }), Blog.deleteMany({ isDemo: true }), Notification.deleteMany({ user: { $in: demo } }),
  ]);
  await User.deleteMany({ isDemo: true });
}

(async () => {
  await connectDB();
  const clearOnly = process.argv.includes('--clear'), reset = process.argv.includes('--reset');
  if (clearOnly || reset) await clear();
  if (clearOnly) { console.log('Demo records removed.'); return mongoose.disconnect(); }
  if (await User.exists({ enrollmentNo: 'DEMO0001' })) { console.log('Demo data already exists. Use --reset to recreate it.'); return mongoose.disconnect(); }

  const pass = { admin: pw(), faculty: pw(), student: pw() };
  const admin = await User.create({ name: 'Demo Administrator', employeeId: 'ADMIN001', email: 'admin@itm.demo', password: pass.admin, role: 'admin', isDemo: true });
  const fac = await User.create({ name: 'Demo Faculty', employeeId: 'FAC001', email: 'faculty@itm.demo', password: pass.faculty, role: 'faculty', isDemo: true });
  const stu = await User.create({ name: 'Demo Student', enrollmentNo: 'DEMO0001', email: 'student@itm.demo', password: pass.student, role: 'student', isDemo: true });
  const cls = { course: 'B.Tech', branch: 'CSE', semester: 3, section: 'A' };
  await Profile.create({ user: stu._id, enrollmentNo: 'DEMO0001', rollNo: 'DEMO-ROLL-1', ...cls, department: 'Computer Science & Engineering', batch: '2025-2029', session: '2026-27', gender: 'Other', phone: '0000000000', guardian: { name: 'Demo Guardian', relation: 'Parent', phone: '0000000000' }, emergencyContact: { name: 'Demo Contact', phone: '0000000000' }, address: 'Demo address' });

  const bus = await Bus.create({ busNumber: 'DEMO-01', registrationNo: 'DEMO-REG', route: 'Demo Route A', routeDetails: 'Demo stop 1 > Demo stop 2 > Campus', stops: [{ name: 'Demo stop 1', pickupTime: '07:30' }, { name: 'Demo stop 2', pickupTime: '07:45' }], dropLocation: 'ITM Campus', driver: { name: 'Demo Driver', phone: '0000000000' }, coordinator: { name: 'Demo Coordinator', phone: '0000000000' } });
  await BusAssignment.create({ student: stu._id, bus: bus._id, stop: 'Demo stop 2', pickupLocation: 'Demo pickup point', pickupTime: '07:45' });

  const fee = await FeeRecord.create({ student: stu._id, semester: 3, session: '2026-27', category: 'Tuition Fee (demo)', amount: 40000, dueDate: at(10), createdBy: admin._id });
  await FeeRecord.create({ student: stu._id, semester: 3, session: '2026-27', category: 'Examination Fee (demo)', amount: 2000, dueDate: at(20), createdBy: admin._id });
  await FeeReceipt.create({ receiptNo: 'RCPT-DEMO-0001', student: stu._id, feeRecord: fee._id, amount: 25000, paymentDate: at(-5), transactionId: 'DEMO-TXN-0001', mode: 'Other', verifiedBy: admin._id });
  fee.paidAmount = 25000; await fee.save();

  const subs = [['Data Structures (demo)', 'DEMO301', 40, 31], ['Database Systems (demo)', 'DEMO302', 38, 25], ['Operating Systems (demo)', 'DEMO303', 36, 33]];
  await Attendance.insertMany(subs.map(([subject, subjectCode, totalLectures, attendedLectures]) => ({ student: stu._id, subject, subjectCode, semester: 3, totalLectures, attendedLectures, updatedBy: fac._id })));

  const base = { ...cls, createdBy: fac._id };
  await Timetable.insertMany([['Monday', '09:00', '10:00', 0], ['Tuesday', '10:00', '11:00', 1], ['Wednesday', '09:00', '10:00', 2], ['Thursday', '11:00', '12:00', 0], ['Friday', '10:00', '11:00', 1]]
    .map(([d, s, e, i]) => ({ ...base, day: d, startTime: s, endTime: e, subject: subs[i][0], subjectCode: subs[i][1], faculty: 'Demo Faculty', classroom: 'Demo Room 101' })));
  await Quiz.create({ ...base, title: 'Demo Quiz 1', subject: subs[0][0], date: at(3), startTime: '10:00', durationMinutes: 30, maxMarks: 20, faculty: 'Demo Faculty' });
  await Assignment.create({ ...base, title: 'Demo Assignment 1', subject: subs[1][0], description: 'Demo description', deadline: at(2), faculty: 'Demo Faculty' });
  await Study.create({ title: 'Demo video resource', type: 'Video', department: 'Computer Science & Engineering', course: 'B.Tech', semester: 3, subject: subs[0][0], unit: 'Unit 1', videoUrl: 'https://example.com/demo-video', facultyName: 'Demo Faculty', createdBy: fac._id });

  await Result.create({ student: stu._id, semester: 2, session: '2025-26', examSession: '[DEMO] May 2026', isDemo: true, publishedBy: admin._id, status: 'Pass', sgpa: 8.0, cgpa: 8.0,
    subjects: [{ name: 'Demo Subject A', code: 'DEMO201', credits: 4, internal: 25, external: 55, grade: 'A', gradePoint: 8 }, { name: 'Demo Subject B', code: 'DEMO202', credits: 3, internal: 22, external: 50, grade: 'B+', gradePoint: 7 }] });

  await Ann.insertMany([{ title: '[DEMO] Sample announcement', summary: 'Placeholder. Publish real announcements from the Admin Panel.', postedByName: 'Demo', isDemo: true }]);
  await Act.insertMany([{ title: '[DEMO] Sample workshop', type: 'Workshop', startsAt: at(7), venue: 'To be announced', isDemo: true }]);
  await Blog.insertMany([{ title: '[DEMO] Sample blog entry', summary: 'Placeholder text.', isDemo: true }]);

  console.log('\nDemo accounts created. SAVE THESE, they are shown only once:\n');
  console.log(`  Admin    ID: ADMIN001   Password: ${pass.admin}`);
  console.log(`  Faculty  ID: FAC001     Password: ${pass.faculty}`);
  console.log(`  Student  ID: DEMO0001   Password: ${pass.student}\n`);
  console.log('Create real accounts in Admin Panel > Students / Faculty, then run: npm run seed -- --clear\n');
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
