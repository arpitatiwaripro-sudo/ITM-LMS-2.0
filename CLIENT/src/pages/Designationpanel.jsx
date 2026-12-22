import { useState } from 'react';
import { Link, useParams, Navigate } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import api, { errMsg, downloadFile } from '../services/api';
import { useAuth } from '../context/AuthContext';
import AdminCrud from '../components/AdminCrud';
import ComplaintInbox from '../components/ComplaintInbox';
import MeetingsManager from '../components/MeetingsManager';
import FeedbackView from '../components/FeedbackView';
import { PaymentForm } from './AdminPanel';
import { Page, Tabs, Alert, Loader, Empty, Chip, Table, Stat, fmtDate, inr } from '../components/ui';
import { DEPARTMENTS } from './ComplaintPortal';

const LABEL = { hr: 'HR Panel', accounts: 'Account Panel', bus_incharge: 'Bus Incharge Panel', director: 'Director Panel', dean_academic: 'Dean Academic Panel', dean_admin: 'Dean Administration Panel', dean_iqac: 'Dean IQAC Panel', dean_alumni: 'Dean Alumni Panel', dean_research: 'Dean Research Panel', dsw: 'DSW Panel', proctor: 'Proctor Panel', wec: 'WEC Panel', hod: 'HOD Panel' };
const sname = (d) => (d.student ? `${d.student.name} (${d.student.enrollmentNo})` : '-');
const fname = (d) => (d.faculty && d.faculty.name ? `${d.faculty.name} (${d.faculty.employeeId || ''})` : '-');
const TONE = { Pending: 'peach', Approved: 'green', Rejected: 'red', Cancelled: 'lavender' };

// ------------------ HR ------------------
function HR() {
  const [tab, setTab] = useState('dash');
  const dash = useFetch(tab === 'dash' ? '/hr/dashboard' : null);
  const [f, setF] = useState({ status: '', q: '' });
  const leaves = useFetch(tab === 'leaves' ? `/hr/leaves?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}` : null);
  const fac = useFetch(tab === 'faculty' ? `/hr/faculty?q=${encodeURIComponent(f.q)}` : null);
  const att = useFetch(tab === 'att' ? '/hr/attendance' : null);
  const [rem, setRem] = useState({}); const [msg, setMsg] = useState(null);
  const decide = async (l, status) => { setMsg(null); try { await api.patch(`/hr/leaves/${l._id}`, { status, remarks: rem[l._id] || '' }); leaves.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } };
  const d = dash.data;
  return (
    <>
      <Tabs value={tab} onChange={setTab} tabs={[['dash', 'Dashboard'], ['leaves', 'Leave requests'], ['faculty', 'Faculty'], ['att', 'Faculty attendance']]} />
      {tab === 'dash' && <Loader state={dash}>{d && <><div className="stats"><Stat label="Total faculty" value={d.faculty} /><Stat label="Pending leave requests" value={d.pending} tone="peach" /><Stat label="Approved" value={d.approved} tone="green" /><Stat label="Rejected" value={d.rejected} /></div>
        <h3 className="section-title">Recent leave applications</h3>{!d.recent.length ? <Empty>None yet.</Empty> : <Table head={['Faculty', 'Type', 'From', 'To', 'Status']}>{d.recent.map((l) => <tr key={l._id}><td>{l.faculty?.name}</td><td>{l.type}</td><td>{fmtDate(l.startDate)}</td><td>{fmtDate(l.endDate)}</td><td><Chip tone={TONE[l.status]}>{l.status}</Chip></td></tr>)}</Table>}</>}</Loader>}
      {(tab === 'leaves' || tab === 'faculty') && <div className="panel filters">{tab === 'leaves' && <label>Status<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All</option>{Object.keys(TONE).map((x) => <option key={x}>{x}</option>)}</select></label>}<label>Search faculty<input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Name, ID, department" /></label></div>}
      <Alert type={msg?.type}>{msg?.text}</Alert>
      {tab === 'leaves' && <Loader state={leaves}>{!leaves.data?.length ? <Empty>No leave applications match.</Empty> : <Table head={['Faculty', 'Type', 'Dates', 'Reason', 'Document', 'Status', 'Remarks / decision']}>
        {leaves.data.map((l) => <tr key={l._id}><td>{l.faculty?.name}<small className="block">{l.faculty?.employeeId} · {l.faculty?.department}</small></td><td>{l.type}</td><td>{fmtDate(l.startDate)} to {fmtDate(l.endDate)}</td><td>{l.reason}</td>
          <td>{l.attachment?.path ? <button className="link-btn" onClick={() => downloadFile(`/hr/leaves/${l._id}/attachment`, l.attachment.originalName)}>View</button> : '-'}</td><td><Chip tone={TONE[l.status]}>{l.status}</Chip></td>
          <td>{l.status === 'Pending' ? <div className="inline-form"><input placeholder="Remarks" value={rem[l._id] || ''} onChange={(e) => setRem({ ...rem, [l._id]: e.target.value })} /><button className="btn btn--small" onClick={() => decide(l, 'Approved')}>Approve</button><button className="btn btn--small btn--ghost" onClick={() => decide(l, 'Rejected')}>Reject</button></div> : l.remarks || '-'}</td></tr>)}</Table>}</Loader>}
      {tab === 'faculty' && <Loader state={fac}>{!fac.data?.length ? <Empty>No faculty found.</Empty> : <Table head={['Name', 'Faculty ID', 'Department', 'Email']}>{fac.data.map((u) => <tr key={u._id}><td>{u.name}</td><td>{u.employeeId}</td><td>{u.department || '-'}</td><td>{u.email || '-'}</td></tr>)}</Table>}</Loader>}
      {tab === 'att' && <HRAttendance state={att} />}
    </>
  );
}
function HRAttendance({ state }) {
  const [msg, setMsg] = useState(null);
  const fix = async (r, status) => { try { await api.put(`/hr/attendance/${r._id}`, { status }); state.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } };
  return <Loader state={state}><Alert type={msg?.type}>{msg?.text}</Alert>{!state.data?.length ? <Empty>No attendance records.</Empty> : <Table head={['Date', 'Faculty', 'IN', 'OUT', 'Minutes', 'Status', 'Correct']}>{state.data.map((r) => <tr key={r._id}><td>{r.date}</td><td>{r.faculty?.name}</td><td>{r.inTime || '-'}</td><td>{r.outTime || '-'}</td><td>{r.totalMinutes}</td><td>{r.status}</td><td><select value={r.status} onChange={(e) => fix(r, e.target.value)}>{['Present', 'Half Day', 'Absent', 'On Leave'].map((x) => <option key={x}>{x}</option>)}</select></td></tr>)}</Table>}</Loader>;
}

// ------------------ Accounts ------------------
function Accounts() {
  const [tab, setTab] = useState('dash');
  const dash = useFetch(tab === 'dash' ? '/accounts/dashboard' : null);
  const [key, setKey] = useState(0);
  const d = dash.data;
  const facRef = { name: 'faculty', label: 'Faculty', type: 'ref', required: true, optionsUrl: '/accounts/faculty', optLabel: (u) => `${u.name} (${u.employeeId})` };
  return (
    <>
      <Tabs value={tab} onChange={setTab} tabs={[['dash', 'Dashboard'], ['fees', 'Student fees'], ['profiles', 'Salary setup & increments'], ['salary', 'Faculty salary records']]} />
      {tab === 'dash' && <Loader state={dash}>{d && <><div className="stats"><Stat label="Total students" value={d.students} /><Stat label="Total fees" value={inr(d.totalFees)} /><Stat label="Collected" value={inr(d.collected)} tone="green" /><Stat label="Pending student fees" value={inr(d.pendingFees)} tone="peach" /><Stat label="Total faculty" value={d.faculty} /><Stat label={`Salary payable (${d.month})`} value={inr(d.salaryPayableThisMonth)} /></div>
        <h3 className="section-title">Recent financial activity</h3>{!d.recent.length ? <Empty>None yet.</Empty> : <ul className="plain">{d.recent.map((r, i) => <li key={i}>{fmtDate(r.at)} · {r.text}</li>)}</ul>}</>}</Loader>}
      {tab === 'fees' && <><PaymentForm onDone={() => setKey((k) => k + 1)} /><div className="mt" /><AdminCrud key={key} title="fee record" endpoint="/fees/records" help="Add or adjust a student's fee. Payments are recorded with the form above so a receipt is created."
        fields={[{ name: 'student', label: 'Student', type: 'ref', required: true, optionsUrl: '/users?role=student', optLabel: (u) => `${u.name} (${u.enrollmentNo})` }, { name: 'semester', label: 'Semester', type: 'number', required: true }, { name: 'session', label: 'Session' }, { name: 'category', label: 'Fee category', required: true }, { name: 'amount', label: 'Amount (₹)', type: 'number', required: true }, { name: 'dueDate', label: 'Due date', type: 'date' }]}
        columns={[{ label: 'Student', render: sname }, { key: 'semester', label: 'Sem' }, { key: 'category', label: 'Category' }, { label: 'Amount', render: (x) => inr(x.amount) }, { label: 'Paid', render: (x) => inr(x.paidAmount) }, { key: 'dueDate', label: 'Due', date: true }, { key: 'status', label: 'Status' }]} /></>}
      {tab === 'profiles' && <SalarySetup />}
      {tab === 'salary' && <AdminCrud title="salary record" endpoint="/accounts/salary/records" help="Basic salary and allowances are taken from the salary setup. Add deductions and additional charges here; net salary is calculated automatically."
        fields={[facRef, { name: 'month', label: 'Month (YYYY-MM)', required: true, default: new Date().toISOString().slice(0, 7) }, { name: 'status', label: 'Disbursement status', type: 'select', options: ['Pending', 'Paid'], default: 'Pending' },
          { name: 'deductions', label: 'Deductions', type: 'rows', rowLabel: 'deduction', rowFields: [{ name: 'reason', label: 'Reason' }, { name: 'amount', label: 'Amount', type: 'number' }] },
          { name: 'charges', label: 'Additional charges', type: 'rows', rowLabel: 'charge', rowFields: [{ name: 'type', label: 'Type: Bus charges / Event charges / Fine / Other' }, { name: 'amount', label: 'Amount', type: 'number' }, { name: 'remarks', label: 'Remarks' }] }]}
        columns={[{ label: 'Faculty', render: fname }, { key: 'month', label: 'Month' }, { label: 'Gross', render: (x) => inr(x.gross) }, { label: 'Net', render: (x) => inr(x.net) }, { key: 'status', label: 'Status' }]} />}
    </>
  );
}
function SalarySetup() {
  const fac = useFetch('/accounts/faculty');
  const [sel, setSel] = useState(''); const [basic, setBasic] = useState(''); const [allow, setAllow] = useState(''); const [inc, setInc] = useState({ amount: '', effectiveDate: '', remarks: '' }); const [msg, setMsg] = useState(null);
  const pick = (id) => { setSel(id); const u = fac.data.find((x) => x._id === id); setBasic(u?.basicSalary ?? ''); setAllow(u?.allowances ?? ''); };
  const save = async () => { setMsg(null); try { await api.put(`/accounts/salary/profile/${sel}`, { basicSalary: basic, allowances: allow || 0 }); setMsg({ type: 'success', text: 'Salary details saved.' }); fac.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } };
  const addInc = async () => { setMsg(null); try { await api.post('/accounts/salary/increments', { faculty: sel, ...inc }); setMsg({ type: 'success', text: 'Increment recorded and applied to basic salary.' }); setInc({ amount: '', effectiveDate: '', remarks: '' }); fac.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } };
  return (
    <Loader state={fac}><div className="panel form form--grid"><div className="full"><Alert type={msg?.type}>{msg?.text}</Alert></div>
      <label className="full">Faculty member<select value={sel} onChange={(e) => pick(e.target.value)}><option value="">Select…</option>{fac.data?.map((u) => <option key={u._id} value={u._id}>{u.name} ({u.employeeId}) {u.basicSalary != null ? `· basic ${inr(u.basicSalary)}` : '· no salary set'}</option>)}</select></label>
      {sel && <><label>Basic salary (₹)<input type="number" min="0" value={basic} onChange={(e) => setBasic(e.target.value)} /></label><label>Allowances (₹)<input type="number" min="0" value={allow} onChange={(e) => setAllow(e.target.value)} /></label><div className="full"><button className="btn" onClick={save}>Save salary details</button></div>
        <h3 className="full">Add increment</h3><label>Increment amount (₹)<input type="number" min="1" value={inc.amount} onChange={(e) => setInc({ ...inc, amount: e.target.value })} /></label><label>Effective date<input type="date" value={inc.effectiveDate} onChange={(e) => setInc({ ...inc, effectiveDate: e.target.value })} /></label><label className="full">Remarks<input value={inc.remarks} onChange={(e) => setInc({ ...inc, remarks: e.target.value })} /></label><div className="full"><button className="btn btn--ghost" onClick={addInc}>Record increment</button></div></>}
    </div></Loader>
  );
}

// ------------------ Bus Incharge ------------------
function Bus() {
  const [tab, setTab] = useState('dash');
  const dash = useFetch(tab === 'dash' ? '/bus/dashboard' : null);
  const d = dash.data;
  const bus = { name: 'bus', label: 'Bus', type: 'ref', required: true, optionsUrl: '/bus', optLabel: (b) => `${b.busNumber} (${b.route}, ${b.status})` };
  const assignFields = (role) => [{ name: 'student', label: role === 'faculty' ? 'Faculty member' : 'Student', type: 'ref', required: true, optionsUrl: `/users?role=${role}`, optLabel: (u) => `${u.name} (${u.enrollmentNo || u.employeeId})` }, bus, { name: 'stop', label: 'Bus stop' }, { name: 'pickupLocation', label: 'Pickup location' }, { name: 'pickupTime', label: 'Pickup time' }, { name: 'reportingTime', label: 'Reporting time' }];
  const cols = [{ label: 'Person', render: (x) => `${x.student?.name} (${x.student?.enrollmentNo || x.student?.employeeId})` }, { label: 'Bus', render: (x) => x.bus?.busNumber }, { key: 'stop', label: 'Stop' }, { key: 'pickupTime', label: 'Pickup' }, { key: 'reportingTime', label: 'Reporting' }];
  return (
    <>
      <Tabs value={tab} onChange={setTab} tabs={[['dash', 'Dashboard'], ['buses', 'Buses & routes'], ['students', 'Student assignment'], ['faculty', 'Faculty assignment'], ['swap', 'Bus swapping'], ['complaints', 'Bus complaints']]} />
      {tab === 'dash' && <Loader state={dash}>{d && <div className="stats"><Stat label="Total buses" value={d.total} /><Stat label="Available" value={d.available} tone="green" /><Stat label="Assigned" value={d.assigned} /><Stat label="Unavailable" value={d.unavailable} tone="peach" /><Stat label="Students using buses" value={d.students} /><Stat label="Faculty using buses" value={d.faculty} /><Stat label="Pending bus complaints" value={d.pendingComplaints} tone="peach" /></div>}</Loader>}
      {tab === 'buses' && <AdminCrud title="bus" endpoint="/bus" fields={[{ name: 'busNumber', label: 'Bus number', required: true }, { name: 'registrationNo', label: 'Registration no.' }, { name: 'route', label: 'Route', required: true }, { name: 'status', label: 'Availability', type: 'select', options: ['available', 'unavailable'], default: 'available' }, { name: 'dropLocation', label: 'Drop location' }, { name: 'driver.name', label: 'Driver name' }, { name: 'driver.phone', label: 'Driver contact' }, { name: 'coordinator.name', label: 'Coordinator name' }, { name: 'coordinator.phone', label: 'Coordinator contact' }, { name: 'routeDetails', label: 'Route details', type: 'textarea' }, { name: 'stops', label: 'Stops', type: 'rows', rowLabel: 'stop', rowFields: [{ name: 'name', label: 'Stop name' }, { name: 'pickupTime', label: 'Pickup time' }] }]}
        columns={[{ key: 'busNumber', label: 'Bus' }, { key: 'route', label: 'Route' }, { key: 'status', label: 'Status' }, { key: 'driver.name', label: 'Driver' }, { key: 'driver.phone', label: 'Driver contact' }, { key: 'coordinator.name', label: 'Coordinator' }]} />}
      {tab === 'students' && <AdminCrud title="student bus assignment" endpoint="/bus/assignments" listQuery="userType=student" fields={assignFields('student')} columns={cols} help="To move a student to another bus later, edit the assignment, or use Bus swapping for a whole bus." />}
      {tab === 'faculty' && <AdminCrud title="faculty bus assignment" endpoint="/bus/assignments" listQuery="userType=faculty" fields={assignFields('faculty')} columns={cols} />}
      {tab === 'swap' && <Swap />}
      {tab === 'complaints' && <ComplaintInbox />}
    </>
  );
}
function Swap() {
  const av = useFetch('/bus/availability');
  const hist = useFetch('/bus/history');
  const [f, setF] = useState({ fromBus: '', toBus: '', reason: '', markUnavailable: true }); const [msg, setMsg] = useState(null);
  const from = av.data?.find((b) => b._id === f.fromBus), to = av.data?.find((b) => b._id === f.toBus);
  const submit = async (e) => {
    e.preventDefault(); setMsg(null);
    if (!window.confirm(`Move everyone on bus ${from?.busNumber} to bus ${to?.busNumber}?`)) return;
    try { const r = await api.post('/bus/swap', f); setMsg({ type: 'success', text: `${r.data.moved} people moved. Their dashboards now show the new bus.` }); setF({ ...f, fromBus: '', toBus: '', reason: '' }); av.reload(); hist.reload(); } catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); }
  };
  return (
    <div>
      <form className="panel form form--grid" onSubmit={submit}><h2 className="full">Swap a bus</h2><div className="full"><Alert type={msg?.type}>{msg?.text}</Alert></div>
        <label>Currently assigned bus<select value={f.fromBus} onChange={(e) => setF({ ...f, fromBus: e.target.value })} required><option value="">Select…</option>{av.data?.filter((b) => b.assignedCount > 0).map((b) => <option key={b._id} value={b._id}>{b.busNumber} · {b.route} · {b.assignedCount} assigned</option>)}</select></label>
        <label>Alternative bus (available only)<select value={f.toBus} onChange={(e) => setF({ ...f, toBus: e.target.value })} required><option value="">Select…</option>{av.data?.filter((b) => b.status === 'available' && b._id !== f.fromBus).map((b) => <option key={b._id} value={b._id}>{b.busNumber} · {b.route} · {b.assignedCount} assigned</option>)}</select></label>
        <label className="full">Reason for swapping<input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} required /></label>
        <label className="check full"><input type="checkbox" checked={f.markUnavailable} onChange={(e) => setF({ ...f, markUnavailable: e.target.checked })} /> Mark the original bus as unavailable</label>
        <div className="full"><button className="btn" disabled={!f.fromBus || !f.toBus}>Confirm bus swap</button></div></form>
      <h2 className="section-title mt">Bus assignment history</h2>
      <Loader state={hist}>{!hist.data?.length ? <Empty>No swaps yet.</Empty> : <Table head={['Date & time', 'Person', 'Original bus', 'New bus', 'Reason', 'Changed by']}>{hist.data.map((h) => <tr key={h._id}><td>{new Date(h.createdAt).toLocaleString('en-IN')}</td><td>{h.user?.name} <small className="block">{h.user?.role}</small></td><td>{h.fromBus?.busNumber}</td><td>{h.toBus?.busNumber}</td><td>{h.reason}</td><td>{h.changedBy?.name}</td></tr>)}</Table>}</Loader>
    </div>
  );
}

// ------------------ HOD ------------------
function HOD({ departments }) {
  const [tab, setTab] = useState('overview');
  const [kind, setKind] = useState('assignments');
  const ov = useFetch(tab === 'overview' ? '/hod/overview' : null);
  const fac = useFetch(tab === 'faculty' ? '/hod/faculty' : null);
  const stu = useFetch(tab === 'students' ? '/hod/students' : null);
  const rec = useFetch(tab === 'records' ? `/hod/records/${kind}` : null);
  const facRef = (name) => ({ name, label: 'Faculty', type: 'ref', required: true, optionsUrl: '/hod/faculty', optLabel: (u) => `${u.name} (${u.employeeId})` });
  const fixed = { department: departments[0] };
  const classFields = [{ name: 'course', label: 'Course', required: true, default: 'B.Tech' }, { name: 'branch', label: 'Branch (All = every branch)', default: 'All' }, { name: 'semester', label: 'Semester', type: 'number', required: true }, { name: 'section', label: 'Section (All = every section)', default: 'All' }];
  const KINDS = { assignments: 'Assignments', attendance: 'Attendance', marks: 'Marks', materials: 'Study materials', quizzes: 'Quizzes' };
  return (
    <>
      <p className="muted">Department: <strong>{departments.join(', ')}</strong>. You can only see and change records of your own department.</p>
      <Tabs value={tab} onChange={setTab} tabs={[['overview', 'Overview'], ['faculty', 'Faculty'], ['subjects', 'Assigned subjects'], ['schedule', 'Class schedule'], ['students', 'Students'], ['records', 'Academic records'], ['complaints', 'Department complaints'], ['meetings', 'Meetings'], ['feedback', 'Feedback']]} />
      {tab === 'overview' && <Loader state={ov}>{ov.data && <div className="stats"><Stat label="Faculty members" value={ov.data.faculty} /><Stat label="Students" value={ov.data.students} /><Stat label="Subjects assigned" value={ov.data.subjects} /><Stat label="Scheduled classes" value={ov.data.scheduledClasses} /></div>}</Loader>}
      {tab === 'faculty' && <Loader state={fac}>{!fac.data?.length ? <Empty>No faculty are assigned to your department yet. The administrator sets a faculty member's department.</Empty> : <Table head={['Name', 'Faculty ID', 'Department']}>{fac.data.map((u) => <tr key={u._id}><td>{u.name}</td><td>{u.employeeId}</td><td>{u.department}</td></tr>)}</Table>}</Loader>}
      {tab === 'subjects' && <AdminCrud title="subject assignment" endpoint="/hod/teaching" fixed={fixed} help="Assign subjects and classes to your faculty. They appear in the faculty member's Study Dashboard."
        fields={[facRef('faculty'), { name: 'subject', label: 'Subject', required: true }, { name: 'subjectCode', label: 'Subject code', required: true }, ...classFields]}
        columns={[{ label: 'Faculty', render: fname }, { key: 'subject', label: 'Subject' }, { key: 'subjectCode', label: 'Code' }, { key: 'course', label: 'Course' }, { key: 'semester', label: 'Sem' }, { key: 'section', label: 'Sec' }]} />}
      {tab === 'schedule' && <AdminCrud title="class schedule entry" endpoint="/hod/timetable" fixed={fixed} help="Students of the class and the assigned faculty both see this."
        fields={[...classFields, { name: 'day', label: 'Day', type: 'select', required: true, options: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] }, { name: 'startTime', label: 'Start time', type: 'time', required: true }, { name: 'endTime', label: 'End time', type: 'time', required: true }, { name: 'subject', label: 'Subject', required: true }, { name: 'subjectCode', label: 'Subject code', required: true }, facRef('facultyUser'), { name: 'faculty', label: 'Faculty name (shown to students)', required: true }, { name: 'classroom', label: 'Classroom' }]}
        columns={[{ label: 'Class', render: (x) => `${x.course} Sem ${x.semester} ${x.section}` }, { key: 'day', label: 'Day' }, { label: 'Time', render: (x) => `${x.startTime}-${x.endTime}` }, { key: 'subject', label: 'Subject' }, { key: 'faculty', label: 'Faculty' }, { key: 'classroom', label: 'Room' }]} />}
      {tab === 'students' && <Loader state={stu}>{!stu.data?.length ? <Empty>No students in your department.</Empty> : <Table head={['Name', 'Enrollment', 'Course', 'Branch', 'Sem', 'Section']}>{stu.data.map((s) => <tr key={s._id}><td>{s.name}</td><td>{s.enrollmentNo}</td><td>{s.course}</td><td>{s.branch}</td><td>{s.semester}</td><td>{s.section}</td></tr>)}</Table>}</Loader>}
      {tab === 'records' && <><Tabs value={kind} onChange={setKind} tabs={Object.entries(KINDS)} /><Loader state={rec}>{!rec.data?.length ? <Empty>No records.</Empty> : <Table head={Object.keys(rec.data[0]).filter((k) => k !== '_id' && k !== '__v')}>{rec.data.map((r) => <tr key={r._id}>{Object.entries(r).filter(([k]) => k !== '_id' && k !== '__v').map(([k, v]) => <td key={k}>{typeof v === 'object' && v !== null ? (v.name ? `${v.name} (${v.enrollmentNo || ''})` : '-') : /(date|At)$/i.test(k) && v && String(v).includes('T') ? fmtDate(v) : String(v ?? '-')}</td>)}</tr>)}</Table>}</Loader></>}
      {tab === 'complaints' && <ComplaintInbox />}
      {tab === 'meetings' && <MeetingsManager hodDepartments={departments} />}
      {tab === 'feedback' && <FeedbackView type="academic" />}
    </>
  );
}

// ------------------ generic designation panels ------------------
function Generic({ role }) {
  const cfg = useFetch(`/panels/${role}/config`);
  const sum = useFetch(`/panels/${role}/summary`);
  const [sec, setSec] = useState('overview');
  const sections = cfg.data?.sections || [];
  const cur = sections.find((s) => s.key === sec);
  return (
    <Loader state={cfg}>
      <Tabs value={sec} onChange={setSec} tabs={[['overview', 'Overview'], ...sections.map((s) => [s.key, s.label])]} />
      {sec === 'overview' && <Loader state={sum}>{sum.data && <><div className="stats"><Stat label="Total students" value={sum.data.students} /><Stat label="Total faculty" value={sum.data.faculty} /><Stat label="Departments" value={sum.data.departments} />{sections.some((s) => s.kind === 'complaints') && <Stat label="Open complaints for you" value={sum.data.openComplaints} tone="peach" />}</div>
        <div className="stats">{sections.filter((s) => s.kind === 'records').map((s) => <Stat key={s.key} label={s.label} value={`${sum.data.sections[s.key] || 0} records`} />)}</div>
        <p className="muted"><Chip tone="peach">DEMO</Chip> Records marked "demo" are sample data for testing. Replace them with real institutional records.</p></>}</Loader>}
      {cur?.kind === 'records' && <AdminCrud key={cur.key} title={cur.label} endpoint={`/panels/${role}/records`} listQuery={`section=${cur.key}`} fixed={{ section: cur.key }}
        fields={[{ name: 'title', label: 'Title / name', required: true }, { name: 'description', label: 'Details', type: 'textarea' }, { name: 'date', label: 'Date', type: 'date' }, { name: 'owner', label: 'Owner / person' }, { name: 'value', label: 'Value / amount / organisation' }, { name: 'department', label: 'Department', type: 'select', options: DEPARTMENTS }, { name: 'status', label: 'Status', type: 'select', options: ['Open', 'In Progress', 'Closed'], default: 'Open' }]}
        columns={[{ key: 'title', label: 'Title' }, { key: 'owner', label: 'Owner' }, { key: 'value', label: 'Value' }, { key: 'date', label: 'Date', date: true }, { key: 'status', label: 'Status' }, { label: '', render: (x) => (x.isDemo ? <Chip tone="peach">demo</Chip> : '') }]} />}
      {cur?.kind === 'complaints' && <ComplaintInbox />}
      {cur?.kind === 'meetings' && <MeetingsManager />}
      {cur?.kind === 'feedback-academic' && <FeedbackView type="academic" />}
      {cur?.kind === 'feedback-college' && <FeedbackView type="college" />}
    </Loader>
  );
}

export default function DesignationPanel() {
  const { role } = useParams();
  const { user } = useAuth();
  if (!role) return (
    <Page title="My panels" subtitle="You hold more than one designation. Choose a panel.">
      <div className="portal-grid">{user.designations.map((d) => <Link key={d.role + d.department} to={`/panel/${d.role}`} className="portal-card option"><h3>{LABEL[d.role] || d.role}</h3>{d.department && <p>{d.department}</p>}</Link>)}</div>
    </Page>
  );
  const mine = user.designations.filter((d) => d.role === role);
  if (!mine.length) return <Navigate to="/panel" replace />;
  return (
    <Page title={LABEL[role] || role} subtitle={`${user.name}${mine[0].department ? ' · ' + mine[0].department : ''}`}>
      {role === 'hr' ? <HR /> : role === 'accounts' ? <Accounts /> : role === 'bus_incharge' ? <Bus /> : role === 'hod' ? <HOD departments={mine.map((d) => d.department).filter(Boolean)} /> : <Generic role={role} />}
    </Page>
  );
}
