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
const [DemoPayment, BusHistory, Feedback, SalaryProfile, SalaryRecord, FacultyAttendance, Leave, Meeting, TeachingAssignment, Marks, AttendanceLog, QuizAttempt, PanelRecord] = ['DemoPayment', 'BusHistory', 'Feedback', 'SalaryProfile', 'SalaryRecord', 'FacultyAttendance', 'Leave', 'Meeting', 'TeachingAssignment', 'Marks', 'AttendanceLog', 'QuizAttempt', 'PanelRecord'].map(M);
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
    DemoPayment.deleteMany({ student: { $in: demo } }), BusHistory.deleteMany({ user: { $in: demo } }), Feedback.deleteMany({ student: { $in: demo } }), SalaryProfile.deleteMany({ faculty: { $in: demo } }), SalaryRecord.deleteMany({ faculty: { $in: demo } }),
    FacultyAttendance.deleteMany({ faculty: { $in: demo } }), Leave.deleteMany({ faculty: { $in: demo } }), Meeting.deleteMany({ organiser: { $in: demo } }), TeachingAssignment.deleteMany({ faculty: { $in: demo } }), Marks.deleteMany({ student: { $in: demo } }),
    AttendanceLog.deleteMany({ markedBy: { $in: demo } }), QuizAttempt.deleteMany({ student: { $in: demo } }), PanelRecord.deleteMany({ isDemo: true }), require('../models/Complaint').deleteMany({ student: { $in: demo } }),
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
  const CSE = 'Computer Science & Engineering';
  pass.hod = pw();
  // FAC001 is a faculty member AND the CSE HOD: Faculty ID login -> Faculty Dashboard, designation login -> HOD panel
  const fac = await User.create({ name: 'Demo Faculty', employeeId: 'FAC001', email: 'faculty@itm.demo', password: pass.faculty, role: 'faculty', department: CSE, designationEmail: 'hod.cse@itm.demo', designationPassword: pass.hod, designations: [{ role: 'hod', department: CSE }], isDemo: true });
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

  // Other designation holders (each also has a faculty ID login that opens the normal Faculty Dashboard)
  const DESIG = [['hr', 'HR001'], ['accounts', 'ACC001'], ['bus_incharge', 'BUS001'], ['director', 'DIR001'], ['dean_academic', 'DAC001'], ['dean_admin', 'DAD001'], ['dean_iqac', 'IQC001'], ['dean_alumni', 'ALU001'], ['dean_research', 'RES001'], ['dsw', 'DSW001'], ['proctor', 'PRO001'], ['wec', 'WEC001']];
  const dpass = {}, owners = {};
  for (const [role, eid] of DESIG) {
    dpass[role] = pw();
    owners[role] = await User.create({ name: `Demo ${role.replace('_', ' ')}`, employeeId: eid, password: dpass[role], role: 'faculty', department: role === 'hr' ? 'Administration Office' : CSE, designationEmail: `${role}@itm.demo`, designationPassword: dpass[role], designations: [{ role }], isDemo: true });
  }
  const day2 = (n) => new Date(Date.now() + n * day);
  // faculty features
  await TeachingAssignment.create({ faculty: fac._id, department: CSE, subject: subs[0][0], subjectCode: subs[0][1], ...cls, createdBy: fac._id });
  await Timetable.updateMany({ createdBy: fac._id }, { facultyUser: fac._id, department: CSE });
  await SalaryProfile.create({ faculty: fac._id, basicSalary: 50000, allowances: 10000 });
  await SalaryRecord.create({ faculty: fac._id, month: new Date().toISOString().slice(0, 7), basic: 50000, allowances: 10000, deductions: [{ reason: 'Demo PF', amount: 3000 }], charges: [{ type: 'Bus charges', amount: 1000, remarks: 'demo' }], createdBy: owners.accounts._id });
  await Leave.create({ faculty: fac._id, type: 'Casual', startDate: day2(5), endDate: day2(6), reason: 'Demo leave request' });
  await Meeting.create({ title: 'Demo department meeting', date: new Date(Date.now() + 3 * day).toISOString().slice(0, 10), startTime: '11:00', endTime: '12:00', location: 'Demo Seminar Hall', agenda: 'Demo agenda', departments: ['All'], organiser: owners.director._id, organiserName: 'Demo director', organiserRole: 'Director' });
  await BusAssignment.create({ student: fac._id, bus: bus._id, stop: 'Demo stop 1', pickupLocation: 'Demo pickup', pickupTime: '07:30', reportingTime: '08:30' });
  await Marks.create({ student: stu._id, type: 'midterm', subject: subs[0][0], subjectCode: subs[0][1], semester: 3, marks: 17, maxMarks: 20, uploadedBy: fac._id });
  // quiz with questions
  await Quiz.create({ ...base, title: 'Demo MCQ Quiz', subject: subs[0][0], date: new Date(new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })), startTime: '00:01', durationMinutes: 20, maxMarks: 3, faculty: 'Demo Faculty', status: 'published', attemptLimit: 1,
    questions: [{ type: 'mcq', text: 'Which structure is LIFO?', options: ['Queue', 'Stack', 'Tree'], correct: '1', marks: 2 }, { type: 'truefalse', text: 'A binary tree node has at most two children.', correct: 'true', marks: 1 }] });
  await Feedback.create({ student: stu._id, type: 'college', topic: 'Library', rating: 4, suggestion: 'Demo feedback', department: CSE });
  const PR = (panelRole, section, title, extra = {}) => ({ panelRole, section, title, description: 'Demo record', isDemo: true, date: day2(2), owner: 'Demo owner', status: 'Open', ...extra });
  await PanelRecord.insertMany([PR('director', 'departments', 'CSE overview (demo)'), PR('director', 'reports', 'Annual report (demo)'), PR('dean_academic', 'calendar', 'Odd semester calendar (demo)'), PR('dean_admin', 'infrastructure', 'Lab AC repair (demo)'), PR('dean_iqac', 'quality', 'Quality audit (demo)'), PR('dean_alumni', 'alumni', 'Demo Alumnus, batch 2018', { value: 'Demo Corp' }), PR('dean_research', 'publications', 'Demo journal paper'), PR('dean_research', 'projects', 'Demo funded project', { value: '5,00,000' }), PR('dsw', 'activities', 'Demo cultural fest'), PR('proctor', 'cases', 'Demo case #1', { status: 'In Progress' }), PR('wec', 'support', 'Demo support session')]);
  // complaints routed to different departments
  const Cmp = require('../models/Complaint');
  const mk = (n, category, role, dept, label) => Cmp.create({ complaintId: `CMP-DEMO${n}`, student: stu._id, title: `Demo ${category} complaint`, category, department: CSE, description: 'Demo complaint for routing tests', assignedRole: role, assignedDept: dept, assignedDepartment: label, confidential: role === 'wec', history: [{ status: 'Submitted', remarks: 'Demo', action: 'Submitted', by: stu._id }] });
  await mk(1, 'Bus', 'bus_incharge', undefined, 'Bus Coordinator'); await mk(2, 'Academic', 'hod', CSE, `HOD - ${CSE}`); await mk(3, 'Misbehaviour', 'wec', undefined, 'WEC');
  console.log('\nDemo accounts created. SAVE THESE, they are shown only once:\n');
  console.log(`  Admin    ID: ADMIN001   Password: ${pass.admin}`);
  console.log(`  Faculty  ID: FAC001     Password: ${pass.faculty}`);
  console.log(`  Student  ID: DEMO0001   Password: ${pass.student}\n`);
  console.log('Faculty ID login (opens Faculty Dashboard) and designation logins (email + own password, open the panel):\n');
  console.log(`  FAC001 is also the CSE HOD:  hod.cse@itm.demo   Password: ${pass.hod}`);
  for (const [role, eid] of DESIG) console.log(`  ${eid}  ID password: ${dpass[role]}   |  ${role}@itm.demo   designation password: ${dpass[role]}`);
  console.log('');
  if (process.env.SEED_CREDS_FILE) require('fs').writeFileSync(process.env.SEED_CREDS_FILE, JSON.stringify({ admin: pass.admin, faculty: pass.faculty, student: pass.student, hod: pass.hod, desig: dpass }));
  console.log('Create real accounts in Admin Panel > Students / Faculty, then run: npm run seed -- --clear\n');
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
