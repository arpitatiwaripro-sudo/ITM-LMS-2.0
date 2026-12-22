import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import useFetch from '../hooks/useFetch';
import api, { errMsg } from '../services/api';
import AdminCrud from '../components/AdminCrud';
import { Page, Tabs, Alert, Loader, Empty, Table, inr, fmtDate } from '../components/ui';
import { DEPARTMENTS, TONE } from './ComplaintPortal';

const ref = (name, label, optionsUrl, optLabel) => ({ name, label, type: 'ref', required: true, optionsUrl, optLabel });
const STUDENT = (name = 'student') => ref(name, 'Student', '/users?role=student', (u) => `${u.name} (${u.enrollmentNo})`);
const classFields = [
  { name: 'course', label: 'Course', required: true, default: 'B.Tech' }, { name: 'branch', label: 'Branch (All = every branch)', default: 'All' },
  { name: 'semester', label: 'Semester', type: 'number', required: true }, { name: 'section', label: 'Section (All = every section)', default: 'All' },
];
const sname = (d) => (d.student ? `${d.student.name} (${d.student.enrollmentNo})` : '-');
const GENDERS = ['Male', 'Female', 'Other'];

// ---------- custom tabs ----------
function ComplaintsAdmin() {
  const [f, setF] = useState({ category: '', status: '', q: '' });
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const s = useFetch(`/complaints?${qs}`);
  const [draft, setDraft] = useState({});
  const [msg, setMsg] = useState(null);
  const d = (c, k) => draft[c._id]?.[k] ?? c[k] ?? '';
  const edit = (c, k, v) => setDraft({ ...draft, [c._id]: { ...draft[c._id], [k]: v } });
  const save = async (c) => {
    setMsg(null);
    try { await api.patch(`/complaints/${c._id}`, { status: d(c, 'status'), assignedDepartment: d(c, 'assignedDepartment'), remarks: d(c, 'remarks') }); setMsg({ type: 'success', text: `${c.complaintId} updated and the student was notified.` }); setDraft({ ...draft, [c._id]: undefined }); s.reload(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  return (
    <div>
      <div className="panel filters">
        <label>Category<select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">All</option><option>Academic</option><option>Administration</option><option>Maintenance</option></select></label>
        <label>Status<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All</option>{Object.keys(TONE).map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Search<input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="ID, title, department" /></label>
      </div>
      <Alert type={msg?.type}>{msg?.text}</Alert>
      <Loader state={s}>
        {!s.data?.length ? <Empty>No complaints match.</Empty> : (
          <Table head={['ID', 'Student', 'Complaint', 'Category', 'Status', 'Assign to', 'Remarks', '']}>
            {s.data.map((c) => (
              <tr key={c._id}>
                <td>{c.complaintId}<small className="block">{fmtDate(c.createdAt)}</small></td><td>{sname(c)}</td>
                <td><strong>{c.title}</strong><small className="block">{c.department} · {c.issueType}</small><small className="block">{c.description}</small></td><td>{c.category}</td>
                <td><select value={d(c, 'status')} onChange={(e) => edit(c, 'status', e.target.value)}>{Object.keys(TONE).map((x) => <option key={x}>{x}</option>)}</select></td>
                <td><input list="depts" value={d(c, 'assignedDepartment')} onChange={(e) => edit(c, 'assignedDepartment', e.target.value)} /></td>
                <td><input value={d(c, 'remarks')} onChange={(e) => edit(c, 'remarks', e.target.value)} /></td>
                <td><button className="btn btn--small" onClick={() => save(c)}>Save</button></td>
              </tr>
            ))}
          </Table>
        )}
      </Loader>
      <datalist id="depts">{DEPARTMENTS.map((x) => <option key={x} value={x} />)}</datalist>
    </div>
  );
}

export function PaymentForm({ onDone }) {
  const s = useFetch('/fees/records');
  const [f, setF] = useState({ record: '', amount: '', paymentDate: new Date().toISOString().slice(0, 10), transactionId: '', mode: 'UPI' });
  const [msg, setMsg] = useState(null);
  const open = (s.data || []).filter((r) => r.amount > r.paidAmount);
  const submit = async (e) => {
    e.preventDefault(); setMsg(null);
    try { const r = await api.post(`/fees/records/${f.record}/payments`, f); setMsg({ type: 'success', text: `Payment recorded. Receipt ${r.data.receiptNo}.` }); setF({ ...f, record: '', amount: '', transactionId: '' }); s.reload(); onDone(); }
    catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); }
  };
  return (
    <form className="panel form form--grid" onSubmit={submit}>
      <h2 className="full">Record a verified payment</h2><div className="full"><Alert type={msg?.type}>{msg?.text}</Alert></div>
      <label className="full">Fee record<select value={f.record} onChange={(e) => setF({ ...f, record: e.target.value })} required><option value="">Select…</option>
        {open.map((r) => <option key={r._id} value={r._id}>{r.student?.name} · Sem {r.semester} · {r.category} · due {inr(r.amount - r.paidAmount)}</option>)}</select></label>
      <label>Amount received (₹)<input type="number" min="1" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} required /></label>
      <label>Payment date<input type="date" value={f.paymentDate} onChange={(e) => setF({ ...f, paymentDate: e.target.value })} required /></label>
      <label>Transaction / reference ID<input value={f.transactionId} onChange={(e) => setF({ ...f, transactionId: e.target.value })} /></label>
      <label>Mode<select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>{['Cash', 'UPI', 'Card', 'Net Banking', 'Cheque', 'DD', 'Other'].map((m) => <option key={m}>{m}</option>)}</select></label>
      <div className="full"><button className="btn">Record payment and create receipt</button></div>
    </form>
  );
}

function AttendanceMark() {
  const [f, setF] = useState({ course: 'B.Tech', semester: '', section: '', subject: '', subjectCode: '' });
  const [students, setStudents] = useState(null);
  const [present, setPresent] = useState({});
  const [msg, setMsg] = useState(null);
  const load = async () => {
    setMsg(null);
    try {
      const qs = new URLSearchParams({ role: 'student', course: f.course, semester: f.semester, ...(f.section ? { section: f.section } : {}) });
      const r = await api.get(`/users?${qs}`);
      setStudents(r.data); setPresent(Object.fromEntries(r.data.map((u) => [u._id, true])));
    } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  const submit = async () => {
    setMsg(null);
    try { await api.post('/attendance/mark', { subject: f.subject, subjectCode: f.subjectCode, semester: Number(f.semester), records: students.map((u) => ({ student: u._id, present: !!present[u._id] })) }); setMsg({ type: 'success', text: 'Attendance saved for this lecture.' }); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <div className="panel form form--grid">
      <h2 className="full">Mark attendance for one lecture</h2><div className="full"><Alert type={msg?.type}>{msg?.text}</Alert></div>
      <label>Course<input value={f.course} onChange={on('course')} /></label><label>Semester<input type="number" value={f.semester} onChange={on('semester')} /></label>
      <label>Section (blank = all)<input value={f.section} onChange={on('section')} /></label><label>Subject<input value={f.subject} onChange={on('subject')} /></label>
      <label>Subject code<input value={f.subjectCode} onChange={on('subjectCode')} /></label>
      <div className="full"><button type="button" className="btn btn--ghost" onClick={load} disabled={!f.semester || !f.course}>Load students</button></div>
      {students && (!students.length ? <p className="full empty">No students found for this class.</p> : (
        <div className="full">
          <div className="btn-row"><button type="button" className="link-btn" onClick={() => setPresent(Object.fromEntries(students.map((u) => [u._id, true])))}>All present</button><button type="button" className="link-btn" onClick={() => setPresent(Object.fromEntries(students.map((u) => [u._id, false])))}>All absent</button></div>
          <ul className="checks">{students.map((u) => <li key={u._id}><label className="check"><input type="checkbox" checked={!!present[u._id]} onChange={(e) => setPresent({ ...present, [u._id]: e.target.checked })} /> {u.name} <small>({u.enrollmentNo})</small></label></li>)}</ul>
          <button type="button" className="btn" onClick={submit} disabled={!f.subject || !f.subjectCode}>Save attendance</button>
        </div>
      ))}
    </div>
  );
}

function Broadcast() {
  const [f, setF] = useState({ title: '', message: '', audience: 'student' });
  const [msg, setMsg] = useState(null);
  const submit = async (e) => {
    e.preventDefault(); setMsg(null);
    try { const r = await api.post('/notifications/broadcast', f); setMsg({ type: 'success', text: `Sent to ${r.data.sentTo} users.` }); setF({ ...f, title: '', message: '' }); } catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); }
  };
  return (
    <form className="panel form" onSubmit={submit}>
      <h2>Send a notification</h2><Alert type={msg?.type}>{msg?.text}</Alert>
      <label>Send to<select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}><option value="student">All students</option><option value="faculty">All faculty</option><option value="all">Everyone</option></select></label>
      <label>Title<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} required /></label>
      <label>Message<textarea rows={3} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></label>
      <button className="btn">Send</button>
    </form>
  );
}

// ---------- panel ----------
export default function AdminPanel() {
  const { user } = useAuth();
  const isAdmin = true; // this panel is admin-only; faculty use /faculty
  const [tab, setTab] = useState(isAdmin ? 'students' : 'attendance');
  const [feeKey, setFeeKey] = useState(0);

  const facultyField = { name: 'faculty', label: 'Faculty name', required: true, default: user.name };
  const subject = { name: 'subject', label: 'Subject', required: true };
  const tabs = {
    students: ['Students', isAdmin, () => (
      <AdminCrud title="student" endpoint="/users" listQuery="role=student" fixed={{ role: 'student' }} deleteLabel="Deactivate"
        help="Official academic details are set here. Students cannot change them."
        fields={[
          { name: 'name', label: 'Full name', required: true }, { name: 'enrollmentNo', label: 'Enrollment number', required: true }, { name: 'email', label: 'Email', type: 'email' }, { name: 'password', label: 'Password (min 8)', type: 'password', required: true },
          { name: 'rollNo', label: 'University roll no.' }, { name: 'course', label: 'Course', required: true, default: 'B.Tech' }, { name: 'branch', label: 'Branch', required: true }, { name: 'department', label: 'Department', type: 'select', options: DEPARTMENTS },
          { name: 'semester', label: 'Semester', type: 'number', required: true }, { name: 'section', label: 'Section', default: 'A' }, { name: 'batch', label: 'Batch' }, { name: 'session', label: 'Academic session' },
          { name: 'gender', label: 'Gender', type: 'select', options: GENDERS }, { name: 'dob', label: 'Date of birth', type: 'date' }, { name: 'phone', label: 'Contact number' }, { name: 'address', label: 'Address' },
          { name: 'guardianName', label: 'Guardian name' }, { name: 'guardianRelation', label: 'Guardian relation' }, { name: 'guardianPhone', label: 'Guardian contact' }, { name: 'emergencyName', label: 'Emergency contact name' }, { name: 'emergencyPhone', label: 'Emergency contact number' },
          { name: 'isActive', label: 'Account active', type: 'checkbox' },
        ]}
        columns={[{ key: 'name', label: 'Name' }, { key: 'enrollmentNo', label: 'Enrollment' }, { key: 'course', label: 'Course' }, { key: 'branch', label: 'Branch' }, { key: 'semester', label: 'Sem' }, { key: 'section', label: 'Sec' }, { label: 'Active', render: (d) => (d.isActive ? 'Yes' : 'No') }]} />
    )],
    faculty: ['Faculty', isAdmin, () => (
      <AdminCrud title="faculty member" endpoint="/users" listQuery="role=faculty" fixed={{ role: 'faculty' }} deleteLabel="Deactivate"
        fields={[{ name: 'name', label: 'Full name', required: true }, { name: 'employeeId', label: 'Faculty ID', required: true }, { name: 'email', label: 'Email', type: 'email' }, { name: 'department', label: 'Department', type: 'select', options: DEPARTMENTS }, { name: 'password', label: 'Faculty ID password (min 8)', type: 'password', required: true }, { name: 'designationEmail', label: 'Designation login email (optional)', type: 'email' }, { name: 'designationPassword', label: 'Designation password (optional, min 8)', type: 'password' }, { name: 'designationList', label: 'Designations, e.g. hod:Computer Science & Engineering, hr, accounts, bus_incharge, director, dean_academic, dean_admin, dean_iqac, dean_alumni, dean_research, dsw, proctor, wec' }, { name: 'isActive', label: 'Account active', type: 'checkbox' }]}
        columns={[{ key: 'name', label: 'Name' }, { key: 'employeeId', label: 'Faculty ID' }, { key: 'department', label: 'Department' }, { key: 'designationList', label: 'Designations' }, { label: 'Active', render: (d) => (d.isActive ? 'Yes' : 'No') }]} />
    )],
    complaints: ['Complaints', isAdmin, () => <ComplaintsAdmin />],
    buses: ['Buses', isAdmin, () => (
      <AdminCrud title="bus" endpoint="/bus"
        fields={[{ name: 'busNumber', label: 'Bus number', required: true }, { name: 'registrationNo', label: 'Registration no.' }, { name: 'route', label: 'Route', required: true }, { name: 'status', label: 'Availability', type: 'select', options: ['available', 'unavailable'], default: 'available' }, { name: 'dropLocation', label: 'Drop location' },
          { name: 'driver.name', label: 'Driver name' }, { name: 'driver.phone', label: 'Driver contact' }, { name: 'coordinator.name', label: 'Coordinator name' }, { name: 'coordinator.phone', label: 'Coordinator contact' },
          { name: 'routeDetails', label: 'Route details', type: 'textarea' }, { name: 'stops', label: 'Stops (in order)', type: 'rows', rowLabel: 'stop', rowFields: [{ name: 'name', label: 'Stop name' }, { name: 'pickupTime', label: 'Pickup time (e.g. 07:30)' }] }]}
        columns={[{ key: 'busNumber', label: 'Bus' }, { key: 'route', label: 'Route' }, { key: 'driver.name', label: 'Driver' }, { key: 'coordinator.name', label: 'Coordinator' }]} />
    )],
    busAssign: ['Bus assignments', isAdmin, () => (
      <AdminCrud title="bus assignment" endpoint="/bus/assignments" help="Each student can have one bus."
        fields={[STUDENT(), ref('bus', 'Bus', '/bus', (b) => `${b.busNumber} (${b.route})`), { name: 'stop', label: 'Bus stop' }, { name: 'pickupLocation', label: 'Pickup location' }, { name: 'pickupTime', label: 'Pickup time' }]}
        columns={[{ label: 'Student', render: sname }, { label: 'Bus', render: (d) => d.bus?.busNumber }, { key: 'stop', label: 'Stop' }, { key: 'pickupTime', label: 'Pickup' }]} />
    )],
    fees: ['Fees', isAdmin, () => (
      <>
        <PaymentForm onDone={() => setFeeKey((k) => k + 1)} />
        <div className="mt" />
        <AdminCrud key={feeKey} title="fee record" endpoint="/fees/records" help="Payments are recorded with the form above so that a receipt is created."
          fields={[STUDENT(), { name: 'semester', label: 'Semester', type: 'number', required: true }, { name: 'session', label: 'Session' }, { name: 'category', label: 'Fee category', required: true }, { name: 'amount', label: 'Amount (₹)', type: 'number', required: true }, { name: 'dueDate', label: 'Due date', type: 'date' }]}
          columns={[{ label: 'Student', render: sname }, { key: 'semester', label: 'Sem' }, { key: 'category', label: 'Category' }, { label: 'Amount', render: (d) => inr(d.amount) }, { label: 'Paid', render: (d) => inr(d.paidAmount) }, { key: 'dueDate', label: 'Due', date: true }, { key: 'status', label: 'Status' }]} />
      </>
    )],
    attendance: ['Attendance', true, () => (
      <>
        <AttendanceMark />
        <div className="mt" />
        <AdminCrud title="attendance record" endpoint="/attendance/records" help="Use this to correct a student's subject totals."
          fields={[STUDENT(), subject, { name: 'subjectCode', label: 'Subject code', required: true }, { name: 'semester', label: 'Semester', type: 'number', required: true }, { name: 'totalLectures', label: 'Total lectures', type: 'number', required: true }, { name: 'attendedLectures', label: 'Attended lectures', type: 'number', required: true }]}
          columns={[{ label: 'Student', render: sname }, { key: 'subject', label: 'Subject' }, { key: 'subjectCode', label: 'Code' }, { key: 'semester', label: 'Sem' }, { key: 'attendedLectures', label: 'Attended' }, { key: 'totalLectures', label: 'Total' }]} />
      </>
    )],
    timetable: ['Timetable', true, () => (
      <AdminCrud title="timetable entry" endpoint="/timetables"
        fields={[...classFields, { name: 'day', label: 'Day', type: 'select', options: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], required: true }, { name: 'startTime', label: 'Start time', type: 'time', required: true }, { name: 'endTime', label: 'End time', type: 'time', required: true }, subject, { name: 'subjectCode', label: 'Subject code', required: true }, facultyField, { name: 'classroom', label: 'Classroom' }]}
        columns={[{ key: 'course', label: 'Course' }, { key: 'semester', label: 'Sem' }, { key: 'section', label: 'Sec' }, { key: 'day', label: 'Day' }, { label: 'Time', render: (d) => `${d.startTime}-${d.endTime}` }, { key: 'subject', label: 'Subject' }, { key: 'faculty', label: 'Faculty' }]} />
    )],
    quizzes: ['Quizzes', true, () => (
      <AdminCrud title="quiz" endpoint="/quizzes"
        fields={[{ name: 'title', label: 'Quiz title', required: true }, subject, ...classFields, { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'startTime', label: 'Start time', type: 'time', required: true }, { name: 'durationMinutes', label: 'Duration (minutes)', type: 'number' }, { name: 'maxMarks', label: 'Maximum marks', type: 'number', required: true }, facultyField]}
        columns={[{ key: 'title', label: 'Quiz' }, { key: 'subject', label: 'Subject' }, { key: 'semester', label: 'Sem' }, { key: 'date', label: 'Date', date: true }, { key: 'startTime', label: 'Time' }, { key: 'maxMarks', label: 'Marks' }, { key: 'status', label: 'Status' }]} />
    )],
    assignments: ['Assignments', true, () => (
      <AdminCrud title="assignment" endpoint="/assignments"
        fields={[{ name: 'title', label: 'Title', required: true }, subject, { name: 'description', label: 'Description', type: 'textarea' }, ...classFields, { name: 'assignedDate', label: 'Assigned date', type: 'date' }, { name: 'deadline', label: 'Deadline', type: 'date', required: true }, facultyField]}
        columns={[{ key: 'title', label: 'Assignment' }, { key: 'subject', label: 'Subject' }, { key: 'semester', label: 'Sem' }, { key: 'deadline', label: 'Deadline', date: true }, { key: 'submissionCount', label: 'Submitted' }]} />
    )],
    study: ['Study materials', true, () => (
      <AdminCrud title="study material" endpoint="/study" help="Attach a file (PDF, PPT, DOC, up to 20 MB), or choose type Video and paste a link."
        fields={[{ name: 'title', label: 'Title', required: true }, { name: 'type', label: 'Type', type: 'select', required: true, options: ['Notes', 'PDF', 'PPT', 'Question Paper', 'Important Questions', 'Reference', 'Video'] }, { name: 'department', label: 'Department', type: 'select', required: true, options: DEPARTMENTS },
          { name: 'course', label: 'Course', required: true, default: 'B.Tech' }, { name: 'semester', label: 'Semester', type: 'number', required: true }, subject, { name: 'unit', label: 'Unit' }, { name: 'facultyName', label: 'Faculty name', default: user.name },
          { name: 'description', label: 'Description', type: 'textarea' }, { name: 'videoUrl', label: 'Video link (for type Video)', type: 'url' }, { name: 'file', label: 'File', type: 'file' }]}
        columns={[{ key: 'title', label: 'Title' }, { key: 'type', label: 'Type' }, { key: 'subject', label: 'Subject' }, { key: 'semester', label: 'Sem' }, { key: 'facultyName', label: 'Faculty' }, { key: 'createdAt', label: 'Uploaded', date: true }]} />
    )],
    results: ['Results', isAdmin, () => (
      <AdminCrud title="result" endpoint="/results" help="Enter marks, grades, SGPA and CGPA exactly as issued by the examination office. Totals are summed automatically; nothing else is calculated."
        fields={[STUDENT(), { name: 'semester', label: 'Semester', type: 'number', required: true }, { name: 'session', label: 'Academic session' }, { name: 'examSession', label: 'Examination session (e.g. May 2026)', required: true }, { name: 'sgpa', label: 'SGPA', type: 'number', required: true }, { name: 'cgpa', label: 'CGPA', type: 'number', required: true }, { name: 'status', label: 'Result status', type: 'select', options: ['Pass', 'Fail', 'Withheld'], required: true },
          { name: 'subjects', label: 'Subjects', type: 'rows', rowLabel: 'subject', rowFields: [{ name: 'name', label: 'Subject' }, { name: 'code', label: 'Code' }, { name: 'credits', label: 'Credits', type: 'number' }, { name: 'internal', label: 'Internal', type: 'number' }, { name: 'external', label: 'External', type: 'number' }, { name: 'grade', label: 'Grade' }, { name: 'gradePoint', label: 'Grade point', type: 'number' }] }]}
        columns={[{ label: 'Student', render: sname }, { key: 'semester', label: 'Sem' }, { key: 'examSession', label: 'Session' }, { key: 'sgpa', label: 'SGPA' }, { key: 'cgpa', label: 'CGPA' }, { key: 'status', label: 'Status' }]} />
    )],
    announcements: ['Announcements', isAdmin, () => (
      <AdminCrud title="announcement" endpoint="/announcements" help="Publishing sends a notification to every student."
        fields={[{ name: 'title', label: 'Title', required: true }, { name: 'summary', label: 'Short description', required: true }, { name: 'body', label: 'Full text', type: 'textarea' }, { name: 'publishedAt', label: 'Publish date', type: 'datetime-local' }]}
        columns={[{ key: 'title', label: 'Title' }, { key: 'publishedAt', label: 'Published', date: true }, { key: 'postedByName', label: 'By' }]} />
    )],
    activities: ['Activities', isAdmin, () => (
      <AdminCrud title="activity" endpoint="/activities"
        fields={[{ name: 'title', label: 'Title', required: true }, { name: 'type', label: 'Type', type: 'select', required: true, options: ['Workshop', 'Seminar', 'Event', 'Student Activity'] }, { name: 'startsAt', label: 'Date and time', type: 'datetime-local', required: true }, { name: 'venue', label: 'Venue' }, { name: 'description', label: 'Description', type: 'textarea' }]}
        columns={[{ key: 'title', label: 'Title' }, { key: 'type', label: 'Type' }, { key: 'startsAt', label: 'When', date: true }, { key: 'venue', label: 'Venue' }]} />
    )],
    blogs: ['Blog', isAdmin, () => (
      <AdminCrud title="blog entry" endpoint="/blogs"
        fields={[{ name: 'title', label: 'Title', required: true }, { name: 'summary', label: 'Short description', required: true }, { name: 'body', label: 'Full text', type: 'textarea' }, { name: 'publishedAt', label: 'Publish date', type: 'datetime-local' }]}
        columns={[{ key: 'title', label: 'Title' }, { key: 'publishedAt', label: 'Published', date: true }]} />
    )],
    gallery: ['Gallery', isAdmin, () => (
      <AdminCrud title="gallery image" endpoint="/gallery" help="Upload your campus photos here (JPG, PNG or WEBP, max 3 MB). They appear in the dashboard slider in this order."
        fields={[{ name: 'file', label: 'Image', type: 'file' }, { name: 'caption', label: 'Caption' }, { name: 'altText', label: 'Description for screen readers' }, { name: 'sortOrder', label: 'Order (1 shows first)', type: 'number', default: 0 }]}
        columns={[{ label: 'Image', render: (d) => <img src={d.imageUrl} alt="" className="thumb" /> }, { key: 'caption', label: 'Caption' }, { key: 'sortOrder', label: 'Order' }]} />
    )],
    notify: ['Notifications', isAdmin, () => <Broadcast />],
  };
  const visible = Object.entries(tabs).filter(([, [, ok]]) => ok);
  const current = tabs[tab] && tabs[tab][1] ? tab : visible[0][0];

  return (
    <Page title="Admin Panel" subtitle={isAdmin ? 'Manage students, records and website content.' : 'Faculty tools: attendance, timetable, quizzes, assignments and study materials.'}>
      <Tabs value={current} onChange={setTab} tabs={visible.map(([k, [l]]) => [k, l])} />
      <div key={current}>{tabs[current][2]()}</div>
    </Page>
  );
}
