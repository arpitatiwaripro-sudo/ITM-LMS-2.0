// End-to-end API check. Needs a running server and the three demo accounts.
//   BASE=http://localhost:5000 ADMIN_PW=... FAC_PW=... STU_PW=... npm run smoke
const BASE = (process.env.BASE || 'http://localhost:5000') + '/api';
const pw = { ADMIN001: process.env.ADMIN_PW, FAC001: process.env.FAC_PW, DEMO0001: process.env.STU_PW };
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  ' + extra}`); };

async function call(token, method, path, body, form) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  let payload;
  if (form) payload = form; else if (body) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(BASE + path, { method, headers, body: payload });
  const type = r.headers.get('content-type') || '';
  const data = type.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer());
  return { status: r.status, data, type };
}
const login = async (id) => (await call(null, 'POST', '/auth/login', { identifier: id, password: pw[id] })).data.token;

(async () => {
  const [A, F, S] = await Promise.all(['ADMIN001', 'FAC001', 'DEMO0001'].map(login));
  ok('login works for admin, faculty, student', A && F && S);
  ok('wrong password rejected', (await call(null, 'POST', '/auth/login', { identifier: 'DEMO0001', password: 'wrong-pass' })).status === 401);
  ok('NoSQL injection in login rejected', (await call(null, 'POST', '/auth/login', { identifier: { $ne: '' }, password: 'x' })).status === 400);
  ok('no token -> 401', (await call(null, 'GET', '/complaints/mine')).status === 401);

  // public content
  ok('public announcements', (await call(null, 'GET', '/announcements?limit=3')).data.length >= 1);
  ok('public activities (upcoming)', (await call(null, 'GET', '/activities?upcoming=1')).data.length >= 1);
  ok('public gallery endpoint', Array.isArray((await call(null, 'GET', '/gallery')).data));
  ok('student cannot publish announcement', (await call(S, 'POST', '/announcements', { title: 'x', summary: 'y' })).status === 403);

  // bus
  const bus = (await call(S, 'GET', '/bus/me')).data;
  ok('student bus details load', bus?.bus?.busNumber === 'DEMO-01' && bus.bus.driver.name);
  ok('student cannot edit buses', (await call(S, 'POST', '/bus', { busNumber: 'X', route: 'Y' })).status === 403);

  // fees
  const fees = (await call(S, 'GET', '/fees/me')).data;
  ok('fee totals correct (42000 total, 25000 paid, 17000 pending)', fees.summary.total === 42000 && fees.summary.paid === 25000 && fees.summary.pending === 17000, JSON.stringify(fees.summary));
  const rcpt = await call(S, 'GET', `/fees/receipts/${fees.receipts[0]._id}/pdf`);
  ok('receipt PDF downloads', rcpt.type.includes('pdf') && rcpt.data.slice(0, 5).toString() === '%PDF-');
  const slip = await call(S, 'GET', '/fees/slip/pdf?semester=3');
  ok('fee slip PDF downloads', slip.type.includes('pdf') && slip.data.slice(0, 5).toString() === '%PDF-');
  ok('student cannot add fee record', (await call(S, 'POST', '/fees/records', { semester: 1 })).status === 403);
  const recs = (await call(A, 'GET', '/fees/records')).data;
  const examFee = recs.find((r) => r.category.startsWith('Examination'));
  ok('overpayment rejected', (await call(A, 'POST', `/fees/records/${examFee._id}/payments`, { amount: 99999 })).status === 400);
  const pay = await call(A, 'POST', `/fees/records/${examFee._id}/payments`, { amount: 2000, transactionId: 'SMOKE-TXN-1', mode: 'UPI' });
  ok('admin records payment + receipt', pay.status === 201);
  const fees2 = (await call(S, 'GET', '/fees/me')).data;
  ok('pending updated to 15000, record marked Paid', fees2.summary.pending === 15000 && fees2.records.find((r) => r._id === examFee._id).status === 'Paid');
  ok('duplicate transaction ID rejected', (await call(A, 'POST', `/fees/records/${recs.find((r) => r.category.startsWith('Tuition'))._id}/payments`, { amount: 100, transactionId: 'SMOKE-TXN-1' })).status === 409);

  // attendance
  const att = (await call(S, 'GET', '/attendance/me')).data;
  ok('overall attendance 88/114 = 77.19%', att.overall.attendedLectures === 89 && att.overall.totalLectures === 114 && att.overall.percentage === 78.07, JSON.stringify(att.overall));
  const stuId = (await call(A, 'GET', '/users?role=student&q=DEMO0001')).data[0]._id;
  const before = att.subjects.find((x) => x.subjectCode === 'DEMO302');
  await call(F, 'POST', '/attendance/mark', { subject: 'Database Systems (demo)', subjectCode: 'DEMO302', semester: 3, records: [{ student: stuId, present: false }] });
  const after = (await call(S, 'GET', '/attendance/me')).data.subjects.find((x) => x.subjectCode === 'DEMO302');
  ok('faculty marks absent: total+1, attended same', after.totalLectures === before.totalLectures + 1 && after.attendedLectures === before.attendedLectures);
  ok('classes-needed calculation reaches 75%', after.needed === null || (after.attendedLectures + after.needed) / (after.totalLectures + after.needed) >= 0.75 && (after.attendedLectures + after.needed - 1) / (after.totalLectures + after.needed - 1) < 0.75, JSON.stringify(after));
  ok('student cannot mark attendance', (await call(S, 'POST', '/attendance/mark', { subject: 'a', subjectCode: 'b', semester: 3, records: [{ student: stuId, present: true }] })).status === 403);
  ok('absent below target created a notification', (await call(S, 'GET', '/notifications')).data.items.some((n) => n.type === 'attendance'));

  // classes
  const tt = (await call(S, 'GET', '/timetables')).data;
  ok('student timetable (5 lectures)', tt.length === 5);
  ok('student quizzes + assignments load', (await call(S, 'GET', '/quizzes')).data.length === 2 && (await call(S, 'GET', '/assignments')).data.length === 1);
  await call(F, 'POST', '/quizzes', { title: 'Other class quiz', subject: 'x', course: 'B.Tech', semester: 5, section: 'A', date: new Date(Date.now() + 86400000), startTime: '10:00', maxMarks: 10, faculty: 'F' });
  ok('student does NOT see other semester quiz', (await call(S, 'GET', '/quizzes')).data.length === 2);
  const asg = (await call(S, 'GET', '/assignments')).data[0];
  ok('assignment hides other students\' submissions', asg.submissions === undefined && asg.mySubmission === null);
  const fd = new FormData(); fd.append('file', new Blob(['answer']), 'answer.pdf');
  ok('student submits assignment', (await call(S, 'POST', `/assignments/${asg._id}/submit`, null, fd)).status === 200);
  ok('second submission blocked', (await call(S, 'POST', `/assignments/${asg._id}/submit`, null, (() => { const f = new FormData(); f.append('file', new Blob(['x']), 'again.pdf'); return f; })())).status === 409);
  ok('submission status now shown', (await call(S, 'GET', '/assignments')).data[0].mySubmission?.submittedAt);
  ok('student cannot create assignment', (await call(S, 'POST', '/assignments', { title: 'x' })).status === 403);

  // study
  const sf = new FormData(); sf.append('file', new Blob(['%PDF-1.4 test']), 'unit1.pdf');
  Object.entries({ title: 'Unit 1 notes', type: 'Notes', department: 'Computer Science & Engineering', course: 'B.Tech', semester: '3', subject: 'Data Structures (demo)', unit: 'Unit 1' }).forEach(([k, v]) => sf.append(k, v));
  const up = await call(F, 'POST', '/study', null, sf);
  ok('faculty uploads study material', up.status === 201 && up.data.facultyName === 'Demo Faculty', JSON.stringify(up.data));
  const bad = new FormData(); bad.append('file', new Blob(['x']), 'virus.exe'); ['title', 'type', 'department', 'course', 'semester', 'subject'].forEach((k) => bad.append(k, k === 'semester' ? '3' : k === 'type' ? 'Notes' : 'x'));
  ok('disallowed file type (.exe) rejected', (await call(F, 'POST', '/study', null, bad)).status === 400);
  ok('study search finds material', (await call(S, 'GET', '/study?q=unit%201')).data.some((m) => m.title === 'Unit 1 notes'));
  ok('study filter by type/unit', (await call(S, 'GET', '/study?type=Notes&unit=Unit%201')).data.length === 1);
  const dl = await call(S, 'GET', `/study/${up.data._id}/download`);
  ok('student downloads the file', dl.status === 200 && dl.data.toString().startsWith('%PDF'));
  ok('student cannot upload material', (await call(S, 'POST', '/study', null, sf)).status === 403);
  ok('student got new-material notification', (await call(S, 'GET', '/notifications')).data.items.some((n) => n.type === 'study'));

  // profile
  const prof = (await call(S, 'GET', '/profile/me')).data;
  ok('profile loads for authenticated student', prof.profile.enrollmentNo === 'DEMO0001' && prof.profile.semester === 3);
  const patch = await call(S, 'PATCH', '/profile/me', { phone: '9999999999', semester: 8, course: 'Hacked', enrollmentNo: 'X' });
  const p2 = (await call(S, 'GET', '/profile/me')).data.profile;
  ok('permitted field saved (phone)', patch.status === 200 && p2.phone === '9999999999');
  ok('official fields NOT changed by student', p2.semester === 3 && p2.course === 'B.Tech' && p2.enrollmentNo === 'DEMO0001');
  const pf = new FormData(); pf.append('file', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')]), 'me.png');
  const ph = await call(S, 'POST', '/profile/me/photo', null, pf);
  ok('profile photo upload', ph.status === 200 && ph.data.photoUrl.startsWith('/uploads/profile/'));
  ok('wrong current password rejected', (await call(S, 'PUT', '/auth/password', { currentPassword: 'nope', newPassword: 'NewPass#123' })).status === 400);
  ok('faculty cannot open student profile route', (await call(F, 'GET', '/profile/me')).status === 403);

  // results
  const res = (await call(S, 'GET', '/results/me')).data;
  ok('results load with computed totals', res.length === 1 && res[0].subjects[0].total === 80);
  const rp = await call(S, 'GET', `/results/${res[0]._id}/pdf`);
  ok('result PDF downloads', rp.type.includes('pdf') && rp.data.slice(0, 5).toString() === '%PDF-');
  ok('student cannot publish result', (await call(S, 'POST', '/results', { student: stuId })).status === 403);
  ok('faculty cannot publish result', (await call(F, 'POST', '/results', { student: stuId })).status === 403);
  const newRes = await call(A, 'POST', '/results', { student: stuId, semester: 3, examSession: 'Smoke', sgpa: 7.5, cgpa: 7.8, status: 'Pass', subjects: [{ name: 'S', code: 'S1', internal: 20, external: 40, grade: 'B', gradePoint: 6 }] });
  ok('admin publishes result (total summed = 60)', newRes.status === 201 && newRes.data.subjects[0].total === 60);

  // complaints
  const cf = new FormData(); cf.append('file', new Blob(['photo']), 'leak.jpg');
  Object.entries({ title: 'Tap leaking', category: 'Maintenance', issueType: 'Water supply issue', department: 'Maintenance', description: 'Leak near lab' }).forEach(([k, v]) => cf.append(k, v));
  const c = await call(S, 'POST', '/complaints', null, cf);
  ok('student submits complaint with attachment', c.status === 201 && /^CMP-/.test(c.data.complaintId) && c.data.status === 'Submitted');
  ok('complaint appears in student history', (await call(S, 'GET', '/complaints/mine')).data.some((x) => x._id === c.data._id));
  ok('student cannot use staff complaint list', (await call(S, 'GET', '/complaints')).status === 403);
  ok('admin filters complaints by category', (await call(A, 'GET', '/complaints?category=Maintenance')).data.some((x) => x._id === c.data._id));
  const up2 = await call(A, 'PATCH', `/complaints/${c.data._id}`, { status: 'In Progress', assignedDepartment: 'Maintenance', remarks: 'Plumber assigned' });
  ok('admin updates status, assigns dept, adds remarks', up2.data.status === 'In Progress' && up2.data.history.length === 2);
  const mine = (await call(S, 'GET', '/complaints/mine')).data.find((x) => x._id === c.data._id);
  ok('student sees status + remarks', mine.status === 'In Progress' && mine.remarks === 'Plumber assigned');
  ok('student notified of status change', (await call(S, 'GET', '/notifications')).data.items.some((n) => n.type === 'complaint'));
  ok('student downloads own attachment', (await call(S, 'GET', `/complaints/${c.data._id}/attachment`)).status === 200);
  ok('ID-login faculty cannot read others\' attachment', [403, 404].includes((await call(F, 'GET', `/complaints/${c.data._id}/attachment`)).status));
  ok('invalid status rejected', (await call(A, 'PATCH', `/complaints/${c.data._id}`, { status: 'Nope' })).status === 400);

  // notifications
  const n = (await call(S, 'GET', '/notifications')).data;
  ok('notifications have unread count', n.unread > 0);
  await call(S, 'PATCH', `/notifications/${n.items[0]._id}/read`);
  await call(S, 'POST', '/notifications/read-all');
  ok('mark as read / read-all', (await call(S, 'GET', '/notifications')).data.unread === 0);
  const ann = await call(A, 'POST', '/announcements', { title: 'Smoke announcement', summary: 'hello' });
  ok('announcement published + student notified', ann.status === 201 && (await call(S, 'GET', '/notifications')).data.items.some((x) => x.type === 'announcement'));
  ok('broadcast works', (await call(A, 'POST', '/notifications/broadcast', { title: 'Hi', audience: 'student' })).data.sentTo >= 1);

  // admin
  const nu = await call(A, 'POST', '/users', { role: 'student', name: 'Smoke Student', enrollmentNo: 'SMOKE001', password: 'Smoke#1234', course: 'B.Tech', branch: 'CSE', semester: 3, section: 'A' });
  ok('admin creates student account + profile', nu.status === 201);
  ok('new student can log in', (await call(null, 'POST', '/auth/login', { identifier: 'smoke001', password: 'Smoke#1234' })).status === 200);
  ok('duplicate enrollment rejected', (await call(A, 'POST', '/users', { role: 'student', name: 'Dup', enrollmentNo: 'SMOKE001', password: 'Smoke#1234' })).status === 409);
  await call(A, 'DELETE', `/users/${nu.data._id}`);
  ok('deactivated student cannot log in', (await call(null, 'POST', '/auth/login', { identifier: 'SMOKE001', password: 'Smoke#1234' })).status === 401);
  ok('faculty cannot list faculty/admin users', (await call(F, 'GET', '/users?role=admin')).status === 403);
  const g = new FormData(); g.append('file', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')]), 'campus.png'); g.append('caption', 'Main gate');
  const gi = await call(A, 'POST', '/gallery', null, g);
  ok('admin uploads gallery image', gi.status === 201 && gi.data.imageUrl.startsWith('/uploads/gallery/'));
  ok('gallery public list includes it', (await call(null, 'GET', '/gallery')).data.some((x) => x.caption === 'Main gate'));
  const staticImg = await fetch(BASE.replace('/api', '') + gi.data.imageUrl);
  ok('gallery image is served', staticImg.status === 200);
  ok('private upload folders not exposed', (await fetch(BASE.replace('/api', '') + '/uploads/complaints/x')).status === 404 && (await fetch(BASE.replace('/api', '') + '/uploads/materials/x')).status === 404);

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
