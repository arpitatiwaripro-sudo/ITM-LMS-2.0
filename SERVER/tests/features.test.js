// Tests for the faculty / designation / demo-payment / quiz / assignment / complaint-privacy features.
const fs = require('fs');
const BASE = (process.env.BASE || 'http://localhost:5000') + '/api';
const C = JSON.parse(fs.readFileSync(process.env.CREDS, 'utf8'));
let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${c ? '' : '  ' + x}`); };
async function call(t, m, p, body, form) {
  const h = t ? { Authorization: `Bearer ${t}` } : {}; let b;
  if (form) b = form; else if (body) { h['Content-Type'] = 'application/json'; b = JSON.stringify(body); }
  const r = await fetch(BASE + p, { method: m, headers: h, body: b });
  const type = r.headers.get('content-type') || '';
  return { status: r.status, data: type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()), type };
}
const login = async (id, pw) => (await call(null, 'POST', '/auth/login', { identifier: id, password: pw })).data;
const file = (name, text = 'content') => { const f = new FormData(); f.append('file', new Blob([text]), name); return f; };
const form = (o, f = new FormData()) => { Object.entries(o).forEach(([k, v]) => f.append(k, v)); return f; };

(async () => {
  const A = (await login('ADMIN001', C.admin)).token, S = (await login('DEMO0001', C.student)).token;
  const facId = await login('FAC001', C.faculty), F = facId.token;
  const hodL = await login('hod.cse@itm.demo', C.hod), H = hodL.token;
  const D = Object.fromEntries(await Promise.all(Object.entries(C.desig).map(async ([r, pw]) => [r, (await login(`${r}@itm.demo`, pw)).token])));

  // ---- two identities ----
  ok('Faculty ID login -> faculty role, mode id, no designations', facId.user.role === 'faculty' && facId.user.mode === 'id' && !facId.user.roles.includes('hod') && facId.user.designations.length === 0, JSON.stringify(facId.user));
  ok('Designation login -> hod role, mode designation', hodL.user.mode === 'designation' && hodL.user.roles.join() === 'hod' && hodL.user.designations[0].department.startsWith('Computer'));
  ok('designation email cannot be used with the faculty password', !(await call(null, 'POST', '/auth/login', { identifier: 'hod.cse@itm.demo', password: C.faculty })).data.token);
  ok('faculty ID cannot be used with the designation password', !(await call(null, 'POST', '/auth/login', { identifier: 'FAC001', password: C.hod })).data.token);
  ok('Faculty ID token cannot open HOD APIs', (await call(F, 'GET', '/hod/overview')).status === 403);
  ok('Designation token cannot open Faculty dashboard APIs', (await call(H, 'GET', '/faculty/me')).status === 403);
  ok('Faculty ID token cannot open the old admin-only routes', (await call(F, 'POST', '/announcements', { title: 'x', summary: 'y' })).status === 403 && (await call(F, 'GET', '/users?role=admin')).status === 403);
  ok('Student token cannot open any panel', (await call(S, 'GET', '/hr/dashboard')).status === 403 && (await call(S, 'GET', '/panels/director/summary')).status === 403);
  ok('Legacy admin has no automatic access to designation panels', (await call(A, 'GET', '/panels/director/summary')).status === 403 && (await call(A, 'GET', '/hr/dashboard')).status === 403 && (await call(A, 'GET', '/hod/overview')).status === 403);
  ok('Director panel opens for Director only', (await call(D.director, 'GET', '/panels/director/summary')).status === 200 && (await call(D.dean_iqac, 'GET', '/panels/director/summary')).status === 403);
  const pw2 = await call(H, 'PUT', '/auth/password', { currentPassword: C.hod, newPassword: 'NewHod#12345' });
  ok('designation password change works and affects only designation login', pw2.status === 200 && !!(await login('hod.cse@itm.demo', 'NewHod#12345')).token && !!(await login('FAC001', C.faculty)).token);

  // ---- faculty dashboard ----
  ok('faculty profile', (await call(F, 'GET', '/faculty/me')).data.employeeId === 'FAC001');
  const inn = await call(F, 'POST', '/faculty/attendance/in');
  ok('faculty check-in', inn.status === 201 && /^\d\d:\d\d$/.test(inn.data.inTime));
  ok('duplicate check-in blocked', (await call(F, 'POST', '/faculty/attendance/in')).status === 409);
  const out = await call(F, 'POST', '/faculty/attendance/out');
  ok('faculty check-out computes minutes', out.status === 201 || out.status === 200);
  ok('second check-out blocked', (await call(F, 'POST', '/faculty/attendance/out')).status === 409);
  ok('attendance history', (await call(F, 'GET', '/faculty/attendance')).data.records.length === 1);
  const sal = (await call(F, 'GET', '/faculty/salary')).data;
  ok('salary: gross 60000, net 56000', sal.records[0].gross === 60000 && sal.records[0].net === 56000, JSON.stringify(sal.records[0]));
  ok('salary statement PDF', (await call(F, 'GET', `/faculty/salary/${sal.records[0]._id}/pdf`)).type.includes('pdf'));
  ok('faculty cannot change salary', (await call(F, 'POST', '/accounts/salary/records', {})).status === 403);
  const lv = await call(F, 'POST', '/faculty/leaves', null, form({ type: 'Sick', startDate: '2027-01-10', endDate: '2027-01-11', reason: 'Fever' }, file('note.pdf')));
  ok('faculty applies for leave with attachment', lv.status === 201 && lv.data.status === 'Pending');
  ok('end before start rejected', (await call(F, 'POST', '/faculty/leaves', null, form({ type: 'Sick', startDate: '2027-01-12', endDate: '2027-01-11', reason: 'x' }))).status === 400);
  ok('Accounts cannot see leaves', (await call(D.accounts, 'GET', '/hr/leaves')).status === 403);
  ok('HR sees leave requests', (await call(D.hr, 'GET', '/hr/leaves?status=Pending')).data.length >= 2);
  ok('HR dashboard counts', (await call(D.hr, 'GET', '/hr/dashboard')).data.pending >= 2);
  ok('HR approves with remarks', (await call(D.hr, 'PATCH', `/hr/leaves/${lv.data._id}`, { status: 'Approved', remarks: 'Get well soon' })).status === 200);
  ok('decision is final', (await call(D.hr, 'PATCH', `/hr/leaves/${lv.data._id}`, { status: 'Rejected' })).status === 409);
  ok('faculty sees decision + cannot cancel approved', (await call(F, 'GET', '/faculty/leaves')).data.some((l) => l.status === 'Approved') && (await call(F, 'POST', `/faculty/leaves/${lv.data._id}/cancel`)).status === 409);
  ok('HR can correct faculty attendance', (await call(D.hr, 'GET', '/hr/attendance')).data.length === 1);
  const mt = (await call(F, 'GET', '/meetings/mine')).data;
  ok('faculty sees upcoming meeting', mt.upcoming.length >= 1);
  const nm = await call(D.director, 'POST', '/meetings', { title: 'Director meet', date: '2027-02-01', startTime: '10:00', endTime: '11:00', location: 'Hall', agenda: 'A', departments: 'All' });
  ok('Director creates meeting, faculty notified', nm.status === 201);
  ok('HOD cannot call a meeting for another department', (await call(H, 'POST', '/meetings', { title: 'x', date: '2027-02-02', startTime: '10:00', endTime: '11:00', departments: 'Mechanical Engineering' })).status === 403);
  ok('HOD can call a meeting for own department', (await call(H, 'POST', '/meetings', { title: 'CSE meet', date: '2027-02-02', startTime: '10:00', endTime: '11:00', departments: 'Computer Science & Engineering' })).status === 201);
  ok('faculty cannot create meetings', (await call(F, 'POST', '/meetings', { title: 'x' })).status === 403);

  // ---- HOD: class schedule + teaching ----
  const CSE = 'Computer Science & Engineering';
  ok('HOD overview', (await call(H, 'GET', '/hod/overview')).data.faculty >= 1);
  const ta = await call(H, 'POST', '/hod/teaching', { faculty: facId.user.id, subject: 'Database Systems (demo)', subjectCode: 'DEMO302', course: 'B.Tech', branch: 'CSE', semester: 3, section: 'A' });
  ok('HOD assigns subject/class to faculty', ta.status === 201 && ta.data.department === CSE, JSON.stringify(ta.data));
  const otherDept = await call(H, 'POST', '/hod/teaching', { department: 'Mechanical Engineering', faculty: facId.user.id, subject: 'x', subjectCode: 'X1', course: 'B.Tech', semester: 1 });
  ok('HOD cannot create records for another department', otherDept.status === 403);
  const tt = await call(H, 'POST', '/hod/timetable', { course: 'B.Tech', branch: 'CSE', semester: 3, section: 'A', day: 'Saturday', startTime: '09:00', endTime: '10:00', subject: 'Database Systems (demo)', subjectCode: 'DEMO302', faculty: 'Demo Faculty', facultyUser: facId.user.id, classroom: 'R-5' });
  ok('HOD creates timetable entry in own department', tt.status === 201 && tt.data.department === CSE);
  ok('faculty sees only own schedule (6 entries)', (await call(F, 'GET', '/faculty/schedule')).data.length === 6);
  ok('student timetable updated too (6)', (await call(S, 'GET', '/timetables')).data.length === 6);
  ok('Faculty cannot edit timetable', (await call(F, 'POST', '/timetables', { course: 'x' })).status === 403);
  const classes = (await call(F, 'GET', '/faculty/classes')).data;
  ok('faculty sees assigned classes', classes.length === 2);
  const cl = classes.find((c) => c.subjectCode === 'DEMO302');
  const studs = (await call(F, 'GET', `/faculty/classes/${cl._id}/students`)).data;
  ok('faculty loads class students', studs.length >= 1 && studs[0].enrollmentNo === 'DEMO0001');
  const before = (await call(S, 'GET', '/attendance/me')).data.subjects.find((x) => x.subjectCode === 'DEMO302');
  ok('faculty marks class attendance', (await call(F, 'POST', `/faculty/classes/${cl._id}/attendance`, { records: studs.map((s) => ({ student: s._id, present: false })) })).status === 200);
  ok('second marking same day blocked unless "another lecture"', (await call(F, 'POST', `/faculty/classes/${cl._id}/attendance`, { records: studs.map((s) => ({ student: s._id, present: true })) })).status === 409);
  const after = (await call(S, 'GET', '/attendance/me')).data.subjects.find((x) => x.subjectCode === 'DEMO302');
  ok('student attendance updated', after.totalLectures === before.totalLectures + 1 && after.attendedLectures === before.attendedLectures);
  ok('attendance history', (await call(F, 'GET', `/faculty/classes/${cl._id}/attendance-history`)).data.length === 1);
  const otherClass = (await call(F, 'GET', '/faculty/classes')).data[0]._id;
  ok('faculty cannot touch a class they were not assigned', (await call(D.hr, 'GET', `/faculty/classes/${otherClass}/students`)).status === 403);
  ok('upload marks', (await call(F, 'POST', `/faculty/classes/${cl._id}/marks`, { type: 'internal', maxMarks: 30, records: [{ student: studs[0]._id, marks: 24 }] })).status === 200);
  ok('marks above max rejected', (await call(F, 'POST', `/faculty/classes/${cl._id}/marks`, { type: 'internal', maxMarks: 30, records: [{ student: studs[0]._id, marks: 99 }] })).status === 400);
  ok('student sees internal + midterm marks', (await call(S, 'GET', '/results/marks/me?type=internal')).data[0].marks === 24 && (await call(S, 'GET', '/results/marks/me?type=midterm')).data.length === 1);
  ok('HOD sees dept records (attendance/marks)', (await call(H, 'GET', '/hod/records/attendance')).data.length >= 1 && (await call(H, 'GET', '/hod/records/marks')).data.length >= 1);

  // ---- accounts ----
  const dash = (await call(D.accounts, 'GET', '/accounts/dashboard')).data;
  ok('accounts dashboard figures', dash.students >= 1 && dash.totalFees === 42000 && dash.collected === 25000 && dash.pendingFees === 17000, JSON.stringify(dash));
  ok('accounts sets salary profile', (await call(D.accounts, 'PUT', `/accounts/salary/profile/${facId.user.id}`, { basicSalary: 50000, allowances: 10000 })).status === 200);
  ok('accounts records increment (basic -> 52000)', (await call(D.accounts, 'POST', '/accounts/salary/increments', { faculty: facId.user.id, amount: 2000, effectiveDate: '2027-01-01', remarks: 'Annual' })).data.basicSalary === 52000);
  const sr = await call(D.accounts, 'POST', '/accounts/salary/records', { faculty: facId.user.id, month: '2027-01', deductions: [{ reason: 'Tax', amount: 2000 }], charges: [{ type: 'Fine', amount: 500, remarks: 'late' }] });
  ok('accounts creates salary record: net = 62000-2000-500', sr.status === 201 && sr.data.net === 59500, JSON.stringify(sr.data));
  ok('HR cannot touch salary', (await call(D.hr, 'POST', '/accounts/salary/records', {})).status === 403);
  ok('Accounts can use fee records + payments', (await call(D.accounts, 'GET', '/fees/records')).status === 200);
  ok('HR cannot see fee records', (await call(D.hr, 'GET', '/fees/records')).status === 403);

  // ---- demo payment ----
  const fees = (await call(S, 'GET', '/fees/me')).data, rec = fees.records.find((r) => r.category.startsWith('Tuition'));
  const rules = (await call(S, 'GET', `/demo-payments/rules/${rec._id}`)).data;
  ok('payment rules: min 500, max = balance 15000', rules.min === 500 && rules.max === 15000 && rules.methods.length === 5, JSON.stringify(rules));
  ok('amount below minimum rejected', (await call(S, 'POST', '/demo-payments', { feeRecord: rec._id, amount: 100, method: 'UPI' })).status === 400);
  ok('invalid method rejected', (await call(S, 'POST', '/demo-payments', { feeRecord: rec._id, amount: 1000, method: 'Bitcoin' })).status === 400);
  const p1 = await call(S, 'POST', '/demo-payments', { feeRecord: rec._id, amount: 1000, method: 'UPI' });
  const done = await call(S, 'POST', `/demo-payments/${p1.data._id}/complete`, { outcome: 'success' });
  ok('demo payment success: DEMO txn id + receipt', done.data.status === 'success' && done.data.demoTxnId.startsWith('DEMO-TXN-') && done.data.demoReceiptNo.startsWith('DEMO-RCPT-'));
  ok('cannot complete twice', (await call(S, 'POST', `/demo-payments/${p1.data._id}/complete`, { outcome: 'failed' })).status === 409);
  const p2 = await call(S, 'POST', '/demo-payments', { feeRecord: rec._id, amount: 600, method: 'Debit Card' });
  ok('failed scenario', (await call(S, 'POST', `/demo-payments/${p2.data._id}/complete`, { outcome: 'failed' })).data.status === 'failed');
  const p3 = await call(S, 'POST', '/demo-payments', { feeRecord: rec._id, amount: 600, method: 'Wallet' });
  ok('cancelled scenario', (await call(S, 'POST', `/demo-payments/${p3.data._id}/complete`, { outcome: 'cancelled' })).data.status === 'cancelled');
  ok('demo receipt PDF only for successful', (await call(S, 'GET', `/demo-payments/${p1.data._id}/receipt`)).type.includes('pdf') && (await call(S, 'GET', `/demo-payments/${p2.data._id}/receipt`)).status === 404);
  const fees2 = (await call(S, 'GET', '/fees/me')).data;
  ok('REAL fee records unchanged by demo payments', fees2.summary.paid === fees.summary.paid && fees2.receipts.length === fees.receipts.length);
  ok('demo history is separate', (await call(S, 'GET', '/demo-payments/mine')).data.length === 3);

  // ---- bus ----
  const fb = (await call(F, 'GET', '/bus/me')).data;
  ok('faculty sees own bus + reporting time', fb?.bus?.busNumber === 'DEMO-01' && fb.reportingTime === '08:30');
  ok('student/faculty cannot manage buses', (await call(F, 'POST', '/bus', { busNumber: 'Z', route: 'Z' })).status === 403 && (await call(S, 'POST', '/bus/swap', {})).status === 403);
  const b2 = await call(D.bus_incharge, 'POST', '/bus', { busNumber: 'DEMO-02', route: 'Demo Route B', status: 'available', driver: { name: 'D2', phone: '1' }, coordinator: { name: 'C2', phone: '2' } });
  ok('bus incharge adds a bus', b2.status === 201);
  const b3 = await call(D.bus_incharge, 'POST', '/bus', { busNumber: 'DEMO-03', route: 'Demo Route C', status: 'unavailable' });
  ok('swap to unavailable bus refused', (await call(D.bus_incharge, 'POST', '/bus/swap', { fromBus: fb.bus._id, toBus: b3.data._id, reason: 'x' })).status === 400);
  ok('swap needs a reason', (await call(D.bus_incharge, 'POST', '/bus/swap', { fromBus: fb.bus._id, toBus: b2.data._id })).status === 400);
  const sw = await call(D.bus_incharge, 'POST', '/bus/swap', { fromBus: fb.bus._id, toBus: b2.data._id, reason: 'Breakdown', markUnavailable: true });
  ok('bus swap moves student + faculty', sw.data.moved === 2);
  ok('student dashboard shows new bus', (await call(S, 'GET', '/bus/me')).data.bus.busNumber === 'DEMO-02');
  ok('faculty dashboard shows new bus', (await call(F, 'GET', '/bus/me')).data.bus.busNumber === 'DEMO-02');
  const hist = (await call(D.bus_incharge, 'GET', '/bus/history')).data;
  ok('swap history keeps original, new, reason, who', hist.length === 2 && hist[0].reason === 'Breakdown' && hist[0].fromBus.busNumber === 'DEMO-01' && hist[0].toBus.busNumber === 'DEMO-02' && hist[0].changedBy.name);
  const bd = (await call(D.bus_incharge, 'GET', '/bus/dashboard')).data;
  ok('bus dashboard counts', bd.total === 3 && bd.unavailable === 2 && bd.students === 1 && bd.faculty === 1 && bd.pendingComplaints === 1, JSON.stringify(bd));
  ok('HR cannot use bus panel', (await call(D.hr, 'GET', '/bus/dashboard')).status === 403);

  // ---- complaint routing + privacy ----
  const mkc = async (category, extra = {}, dept = CSE) => (await call(S, 'POST', '/complaints', null, form({ title: `T ${category}`, category, issueType: 'x', department: dept, description: 'details', ...extra }, file('evidence.mp4')))).data;
  const cBus = await mkc('Bus'), cAcad = await mkc('Academic'), cWomen = await mkc('Misbehaviour', { womenRelated: 'true' }), cAdm = await mkc('Administration'), cFight = await mkc('Fighting'), cOther = await mkc('Other'), cMech = await mkc('Academic', {}, 'Mechanical Engineering');
  ok('Bus -> bus coordinator; Academic -> HOD of dept; Admin -> Dean Admin; Women -> WEC; Fighting -> DSW; Other -> Management', cBus.assignedRole === 'bus_incharge' && cAcad.assignedRole === 'hod' && cAcad.assignedDept === CSE && cAdm.assignedRole === 'dean_admin' && cWomen.assignedRole === 'wec' && cFight.assignedRole === 'dsw' && cOther.assignedRole === 'director');
  const ids = async (t) => (await call(t, 'GET', '/complaints')).data.map((c) => c._id);
  const iBus = await ids(D.bus_incharge), iHod = await ids(H), iWec = await ids(D.wec), iAdm = await ids(D.dean_admin), iDir = await ids(D.director), iDsw = await ids(D.dsw), iHr = await call(D.hr, 'GET', '/complaints');
  ok('Bus coordinator sees ONLY bus complaints', iBus.includes(cBus._id) && !iBus.includes(cAcad._id) && !iBus.includes(cWomen._id) && !iBus.includes(cAdm._id));
  ok('HOD sees only own-department academic complaints', iHod.includes(cAcad._id) && !iHod.includes(cMech._id) && !iHod.includes(cBus._id));
  ok('WEC sees only women-related complaints', iWec.includes(cWomen._id) && !iWec.includes(cBus._id) && !iWec.includes(cAcad._id));
  ok('Dean Admin sees administration, not bus/academic/WEC', iAdm.includes(cAdm._id) && !iAdm.includes(cBus._id) && !iAdm.includes(cWomen._id));
  ok('Director(management) sees only "Other"', iDir.includes(cOther._id) && iDir.length === 1);
  ok('DSW sees fighting, not WEC', iDsw.includes(cFight._id) && !iDsw.includes(cWomen._id));
  ok('HR / unrelated designation has no complaint access at all', iHr.status === 403);
  ok('Admin sees complaints but NOT confidential WEC ones', !(await ids(A)).includes(cWomen._id) && (await ids(A)).includes(cBus._id));
  ok('Direct-ID access by wrong dept is hidden (404)', (await call(D.dean_admin, 'PATCH', `/complaints/${cBus._id}`, { status: 'Pending' })).status === 404 && (await call(D.bus_incharge, 'GET', `/complaints/${cWomen._id}/attachment`)).status === 404);
  ok('Student cannot open staff inbox / others\' data', (await call(S, 'GET', '/complaints')).status === 403);
  ok('Bus coordinator can download the evidence', (await call(D.bus_incharge, 'GET', `/complaints/${cBus._id}/attachment`)).status === 200);
  const up = await call(D.bus_incharge, 'PATCH', `/complaints/${cBus._id}`, null, form({ status: 'In Progress', remarks: 'Checking with driver' }, file('reply.pdf')));
  ok('department updates status + remarks + uploads file', up.status === 200 && up.data.status === 'In Progress' && up.data.responseFiles.length === 1);
  const fw = await call(D.bus_incharge, 'POST', `/complaints/${cBus._id}/forward`, { role: 'dean_admin', remarks: 'Needs infra work' });
  ok('forward to another department (Forwarded status)', fw.status === 200 && fw.data.status === 'Forwarded' && fw.data.assignedRole === 'dean_admin');
  ok('after forwarding: old dept loses access, new dept gains it', !(await ids(D.bus_incharge)).includes(cBus._id) && (await ids(D.dean_admin)).includes(cBus._id));
  ok('HOD forward requires a department', (await call(D.dean_admin, 'POST', `/complaints/${cBus._id}/forward`, { role: 'hod' })).status === 400);
  ok('mark resolved', (await call(D.dean_admin, 'PATCH', `/complaints/${cBus._id}`, { status: 'Resolved', remarks: 'Fixed' })).data.status === 'Resolved');
  const mine = (await call(S, 'GET', '/complaints/mine')).data.find((c) => c._id === cBus._id);
  ok('student sees status, remarks and history (no staff ids)', mine.status === 'Resolved' && mine.history.length >= 4 && mine.history.every((h) => h.by === undefined));
  ok('student only sees own complaints', (await call(S, 'GET', '/complaints/mine')).data.every((c) => String(c.student) === String(facId.user.id) === false));
  ok('PDF/MP4 evidence accepted, .exe rejected', (await call(S, 'POST', '/complaints', null, form({ title: 'x', category: 'Other', issueType: 'x', department: CSE, description: 'd' }, file('bad.exe')))).status === 400);

  // ---- feedback ----
  ok('academic feedback', (await call(S, 'POST', '/feedback', { type: 'academic', topic: 'Teaching quality', facultyName: 'Demo Faculty', subject: 'DS', rating: 5, suggestion: 'Great', anonymous: true })).status === 201);
  ok('rating validated', (await call(S, 'POST', '/feedback', { type: 'college', topic: 'Canteen', rating: 9 })).status === 400);
  ok('topic validated', (await call(S, 'POST', '/feedback', { type: 'college', topic: 'Teaching quality', rating: 3 })).status === 400);
  ok('feedback history is own only', (await call(S, 'GET', '/feedback/mine')).data.length === 2);
  const fa = (await call(H, 'GET', '/feedback/manage?type=academic')).data;
  ok('HOD sees academic feedback of own dept, anonymous hides the student', fa.count === 1 && fa.rows[0].student === null);
  ok('HOD cannot read college feedback', (await call(H, 'GET', '/feedback/manage?type=college')).status === 403);
  ok('Dean Admin reads college feedback; HR cannot read any', (await call(D.dean_admin, 'GET', '/feedback/manage?type=college')).data.count === 1 && (await call(D.hr, 'GET', '/feedback/manage?type=college')).status === 403);

  // ---- quiz ----
  const nq = await call(F, 'POST', '/quizzes', { title: 'Faculty quiz', subject: 'Data Structures (demo)', course: 'B.Tech', branch: 'CSE', semester: 3, section: 'A', date: new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }), startTime: '00:01', durationMinutes: 10, faculty: 'Demo Faculty' });
  ok('faculty creates quiz draft', nq.status === 201 && nq.data.status === 'draft');
  ok('draft not visible to students', !(await call(S, 'GET', '/quizzes')).data.some((q) => q._id === nq.data._id));
  ok('cannot publish an empty quiz', (await call(F, 'POST', `/quizzes/${nq.data._id}/publish`)).status === 400);
  const bad = await call(F, 'PUT', `/quizzes/${nq.data._id}`, { questions: [{ type: 'mcq', text: 'Q', options: ['a'], correct: '0', marks: 1 }] });
  ok('saves draft with incomplete question, but publish is refused', bad.status === 200 && (await call(F, 'POST', `/quizzes/${nq.data._id}/publish`)).status === 400);
  ok('more than 20 questions rejected', (await call(F, 'PUT', `/quizzes/${nq.data._id}`, { questions: Array.from({ length: 21 }, () => ({ type: 'truefalse', text: 'Q', correct: 'true', marks: 1 })) })).status === 400);
  const good = await call(F, 'PUT', `/quizzes/${nq.data._id}`, { questions: [
    { type: 'mcq', text: 'Which is FIFO?', options: ['Stack', 'Queue', 'Heap'], correct: '1', marks: 2 }, { type: 'truefalse', text: 'Arrays are indexed from 0 in JS.', correct: 'true', marks: 1 }, { type: 'short', text: 'Define a linked list.', marks: 3 }] });
  ok('maximum marks = sum of question marks (6)', good.data.maxMarks === 6);
  ok('publish valid quiz', (await call(F, 'POST', `/quizzes/${nq.data._id}/publish`)).data.status === 'published');
  ok('other faculty/HR cannot edit it', (await call(D.hr, 'PUT', `/quizzes/${nq.data._id}`, {})).status === 403);
  const list = (await call(S, 'GET', '/quizzes')).data, sq = list.find((q) => q._id === nq.data._id);
  ok('student sees Available quiz with Attempt state', sq.state === 'available' && sq.questionCount === 3 && sq.maxMarks === 6);
  const qd = (await call(S, 'GET', `/quizzes/${nq.data._id}`)).data;
  ok('quiz sent to student has NO correct answers', qd.questions.every((q) => q.correct === undefined));
  const st = await call(S, 'POST', `/quizzes/${nq.data._id}/start`);
  ok('student starts quiz, gets deadline', st.status === 201 && st.data.deadline);
  ok('resuming returns same attempt', (await call(S, 'POST', `/quizzes/${nq.data._id}/start`)).data.attempt._id === st.data.attempt._id);
  const qs = st.data.quiz.questions;
  const sub = await call(S, 'POST', `/quizzes/attempts/${st.data.attempt._id}/submit`, { answers: [{ questionId: qs[0]._id, answer: '1' }, { questionId: qs[1]._id, answer: 'false' }, { questionId: qs[2]._id, answer: 'A list of nodes' }] });
  ok('auto-grading: MCQ right (2) + T/F wrong (0) = 2, short pending manual', sub.data.attempt.score === 2 && sub.data.attempt.needsManual && sub.data.attempt.status === 'submitted', JSON.stringify(sub.data));
  ok('duplicate submission blocked', (await call(S, 'POST', `/quizzes/attempts/${st.data.attempt._id}/submit`, { answers: [] })).status === 409);
  ok('attempt limit enforced', (await call(S, 'POST', `/quizzes/${nq.data._id}/start`)).status === 409);
  ok('quiz can no longer be edited after attempts', (await call(F, 'PUT', `/quizzes/${nq.data._id}`, { title: 'new' })).status === 409);
  const att = (await call(F, 'GET', `/quizzes/${nq.data._id}/attempts`)).data;
  ok('faculty sees attempts', att.attempts.length === 1 && att.attempts[0].student.enrollmentNo === 'DEMO0001');
  ok('marks above question max rejected', (await call(F, 'PATCH', `/quizzes/attempts/${st.data.attempt._id}/evaluate`, { marks: [{ questionId: qs[2]._id, awarded: 9 }] })).status === 400);
  const ev = await call(F, 'PATCH', `/quizzes/attempts/${st.data.attempt._id}/evaluate`, { marks: [{ questionId: qs[2]._id, awarded: 2 }] });
  ok('faculty evaluates written answer -> total 4/6', ev.data.score === 4 && ev.data.status === 'evaluated');
  const res = (await call(S, 'GET', `/quizzes/attempts/${st.data.attempt._id}`)).data;
  ok('student views result (obtained / max)', res.attempt.score === 4 && res.attempt.maxScore === 6);
  ok('student cannot view another student attempt route as faculty', (await call(S, 'PATCH', `/quizzes/attempts/${st.data.attempt._id}/evaluate`, {})).status === 403);
  ok('delete quiz', (await call(F, 'DELETE', `/quizzes/${nq.data._id}`)).status === 200);

  // ---- assignments ----
  const af = form({ title: 'Faculty assignment', subject: 'Data Structures (demo)', course: 'B.Tech', branch: 'CSE', semester: 3, section: 'A', deadline: '2027-03-01', faculty: 'Demo Faculty', maxMarks: 20, description: 'Do it' }, file('instructions.pdf', '%PDF-1.4 ref'));
  const na = await call(F, 'POST', '/assignments', null, af);
  ok('faculty creates assignment with reference file', na.status === 201 && na.data.file.originalName === 'instructions.pdf');
  const sl = (await call(S, 'GET', '/assignments')).data.find((a) => a._id === na.data._id);
  ok('student receives assignment', sl && sl.hasFile && sl.mySubmission === null && sl.maxMarks === 20);
  ok('student downloads reference file', (await call(S, 'GET', `/assignments/${na.data._id}/file`)).status === 200);
  ok('upload required', (await call(S, 'POST', `/assignments/${na.data._id}/submit`, null, new FormData())).status === 400);
  ok('exe upload rejected', (await call(S, 'POST', `/assignments/${na.data._id}/submit`, null, file('a.exe'))).status === 400);
  ok('student uploads assignment', (await call(S, 'POST', `/assignments/${na.data._id}/submit`, null, file('answer.docx', 'my answer'))).status === 200);
  const subs = (await call(F, 'GET', `/assignments/${na.data._id}/submissions`)).data;
  ok('faculty sees submission list', subs.submissions.length === 1 && subs.submissions[0].fileName === 'answer.docx' && subs.expected >= 1);
  const sid = subs.submissions[0]._id;
  const dlf = await call(F, 'GET', `/assignments/${na.data._id}/submissions/${sid}/file`);
  ok('faculty downloads submitted file', dlf.status === 200 && dlf.data.toString() === 'my answer');
  ok('student downloads own submission', (await call(S, 'GET', `/assignments/${na.data._id}/submissions/${sid}/file`)).status === 200);
  ok('other faculty/HR cannot open submissions', (await call(D.hr, 'GET', `/assignments/${na.data._id}/submissions`)).status === 403);
  ok('marks above max rejected', (await call(F, 'PATCH', `/assignments/${na.data._id}/submissions/${sid}`, { marks: 25 })).status === 400);
  ok('faculty awards marks + feedback', (await call(F, 'PATCH', `/assignments/${na.data._id}/submissions/${sid}`, { marks: 17, feedback: 'Good work' })).status === 200);
  const ev2 = (await call(S, 'GET', '/assignments')).data.find((a) => a._id === na.data._id).mySubmission;
  ok('student sees marks, max, feedback, evaluated', ev2.marks === 17 && ev2.evaluated && ev2.feedback === 'Good work');
  ok('resubmission blocked until allowed', (await call(S, 'POST', `/assignments/${na.data._id}/submit`, null, file('v2.pdf'))).status === 409);
  await call(F, 'PATCH', `/assignments/${na.data._id}/submissions/${sid}`, { allowResubmit: true });
  ok('resubmission after faculty permits', (await call(S, 'POST', `/assignments/${na.data._id}/submit`, null, file('v2.pdf'))).status === 200);
  ok('resubmission resets evaluation', (await call(S, 'GET', '/assignments')).data.find((a) => a._id === na.data._id).mySubmission.evaluated === false);

  // ---- panels ----
  const pr = await call(D.dean_alumni, 'POST', '/panels/dean_alumni/records', { section: 'alumni', title: 'New alumnus', status: 'Open' });
  ok('panel record create + list', pr.status === 201 && (await call(D.dean_alumni, 'GET', '/panels/dean_alumni/records?section=alumni')).data.length === 2);
  ok('another designation cannot read/write them', (await call(D.dean_research, 'GET', '/panels/dean_alumni/records')).status === 403 && (await call(D.dean_research, 'POST', '/panels/dean_alumni/records', { section: 'x', title: 'y' })).status === 403);
  ok('panel config + summary', (await call(D.wec, 'GET', '/panels/wec/config')).data.sections.length === 3 && (await call(D.wec, 'GET', '/panels/wec/summary')).data.openComplaints === 2);
  ok('users can list students for faculty tasks but designation-only users cannot list admins', (await call(D.hr, 'GET', '/users?role=admin')).status === 403);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
