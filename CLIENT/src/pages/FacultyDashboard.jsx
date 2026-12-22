import { useEffect, useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg, downloadFile } from '../services/api';
import { useAuth } from '../context/AuthContext';
import AdminCrud from '../components/AdminCrud';
import QuizBuilder from '../components/QuizBuilder';
import SubmissionsView from '../components/SubmissionView';
import { MeetingTable } from '../components/MeetingsManager';
import BusPortal from './BusPortal';
import { Page, Tabs, Alert, Loader, Empty, Chip, Table, Stat, fmtDate, inr } from '../components/ui';
import { DEPARTMENTS } from './ComplaintPortal';

const LEAVE_TYPES = ['Casual', 'Sick', 'Earned', 'Maternity/Paternity', 'Duty', 'Unpaid', 'Other'];
const LTONE = { Pending: 'peach', Approved: 'green', Rejected: 'red', Cancelled: 'lavender' };
const mins = (m) => `${Math.floor((m || 0) / 60)}h ${(m || 0) % 60}m`;

function Profile() {
  const s = useFetch('/faculty/me');
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState(null);
  const d = s.data;
  const change = async (e) => { e.preventDefault(); setMsg(null); try { await api.put('/auth/password', pw); setMsg({ type: 'success', text: 'Password changed.' }); setPw({ currentPassword: '', newPassword: '' }); } catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); } };
  return (
    <Loader state={s}>{d && (
      <div className="cols">
        <section className="panel"><h2>My profile</h2>{[['Name', d.name], ['Faculty ID', d.employeeId], ['Department', d.department], ['Email', d.email]].map(([k, v]) => <div className="kv" key={k}><span>{k}</span><strong>{v || '-'}</strong></div>)}
          {d.designations.length > 0 && <p className="muted">You also hold designations ({d.designations.map((x) => x.role + (x.department ? `: ${x.department}` : '')).join('; ')}). Use the <strong>Designation login</strong> (your designation email) to open that panel.</p>}</section>
        <form className="panel form" onSubmit={change}><h2>Change password</h2><Alert type={msg?.type}>{msg?.text}</Alert>
          <label>Current password<input type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></label>
          <label>New password (min 8)<input type="password" minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required /></label><button className="btn">Change password</button></form>
      </div>
    )}</Loader>
  );
}

function Salary() {
  const s = useFetch('/faculty/salary');
  const [err, setErr] = useState('');
  const p = s.data?.profile, rec = s.data?.records || [];
  return (
    <Loader state={s}>{!p && !rec.length ? <Empty>Your salary details have not been added by the Accounts department yet.</Empty> : (
      <>
        <Alert>{err}</Alert>
        {p && <div className="stats"><Stat label="Basic salary" value={inr(p.basicSalary)} /><Stat label="Allowances" value={inr(p.allowances)} /><Stat label="Gross salary" value={inr(p.basicSalary + p.allowances)} tone="green" /></div>}
        {p?.increments?.length > 0 && <><h3 className="section-title">Increments</h3><Table head={['Effective date', 'Amount', 'Remarks']}>{p.increments.map((i, k) => <tr key={k}><td>{fmtDate(i.effectiveDate)}</td><td>+ {inr(i.amount)}</td><td>{i.remarks || '-'}</td></tr>)}</Table></>}
        <h3 className="section-title mt">Monthly salary history</h3>
        {!rec.length ? <Empty>No monthly records yet.</Empty> : <Table head={['Month', 'Basic', 'Gross', 'Deductions', 'Additional charges', 'Net salary', 'Status', '']}>
          {rec.map((r) => <tr key={r._id}><td>{r.month}</td><td>{inr(r.basic)}</td><td>{inr(r.gross)}</td>
            <td>{r.deductions.length ? r.deductions.map((d, k) => <div key={k}>{d.reason}: {inr(d.amount)}</div>) : '-'}</td><td>{r.charges.length ? r.charges.map((c, k) => <div key={k}>{c.type}: {inr(c.amount)}</div>) : '-'}</td>
            <td><strong>{inr(r.net)}</strong></td><td><Chip tone={r.status === 'Paid' ? 'green' : 'peach'}>{r.status}</Chip>{r.paidOn && <small className="block">{fmtDate(r.paidOn)}</small>}</td>
            <td><button className="link-btn" onClick={() => downloadFile(`/faculty/salary/${r._id}/pdf`, `salary-${r.month}.pdf`).catch((e) => setErr(errMsg(e)))}>Statement (PDF)</button></td></tr>)}
        </Table>}
      </>
    )}</Loader>
  );
}

function DailyAttendance() {
  const s = useFetch('/faculty/attendance');
  const [msg, setMsg] = useState(null);
  const act = async (w) => { setMsg(null); try { await api.post(`/faculty/attendance/${w}`); s.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } };
  const t = s.data?.todayRecord;
  return (
    <Loader state={s}>{s.data && (
      <>
        <section className="panel"><h2>Today, {s.data.today}</h2><Alert type={msg?.type}>{msg?.text}</Alert>
          <div className="stats"><Stat label="IN time" value={t?.inTime || '-'} /><Stat label="OUT time" value={t?.outTime || '-'} /><Stat label="Time in college" value={t?.outAt ? mins(t.totalMinutes) : t ? 'In progress' : '-'} /><Stat label="Status" value={t?.status || 'Not marked'} /></div>
          <div className="btn-row"><button className="btn" disabled={!!t} onClick={() => act('in')}>Mark IN (check in)</button><button className="btn btn--ghost" disabled={!t || !!t.outAt} onClick={() => act('out')}>Mark OUT (check out)</button></div>
          <p className="muted">Only HR can correct a record after it is saved.</p></section>
        <h3 className="section-title mt">History (total {mins(s.data.totalMinutes)})</h3>
        {!s.data.records.length ? <Empty>No attendance recorded yet.</Empty> : <Table head={['Date', 'IN', 'OUT', 'Working hours', 'Status', 'Remarks']}>{s.data.records.map((r) => <tr key={r._id}><td>{r.date}</td><td>{r.inTime || '-'}</td><td>{r.outTime || '-'}</td><td>{r.outAt || r.totalMinutes ? mins(r.totalMinutes) : '-'}</td><td>{r.status}</td><td>{r.remarks || '-'}</td></tr>)}</Table>}
      </>
    )}</Loader>
  );
}

function Leave() {
  const s = useFetch('/faculty/leaves');
  const empty = { type: 'Casual', startDate: '', endDate: '', reason: '' };
  const [f, setF] = useState(empty); const [file, setFile] = useState(null); const [msg, setMsg] = useState(null);
  const submit = async (e) => {
    e.preventDefault(); setMsg(null);
    try { const fd = new FormData(); Object.entries(f).forEach(([k, v]) => fd.append(k, v)); if (file) fd.append('file', file); await api.post('/faculty/leaves', fd); setMsg({ type: 'success', text: 'Leave application submitted to HR.' }); setF(empty); setFile(null); e.target.reset(); s.reload(); }
    catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); }
  };
  const cancel = async (l) => { try { await api.post(`/faculty/leaves/${l._id}/cancel`); s.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } };
  return (
    <div>
      <form className="panel form form--grid" onSubmit={submit}>
        <h2 className="full">Apply for leave</h2><div className="full"><Alert type={msg?.type}>{msg?.text}</Alert></div>
        <label>Leave type<select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{LEAVE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Start date<input type="date" value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} required /></label>
        <label>End date<input type="date" value={f.endDate} onChange={(e) => setF({ ...f, endDate: e.target.value })} required /></label>
        <label>Supporting document (optional)<input type="file" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
        <label className="full">Reason<textarea rows={3} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} required maxLength={1000} /></label>
        <div className="full"><button className="btn">Submit application</button></div>
      </form>
      <h2 className="section-title mt">My leave history</h2>
      <Loader state={s}>{!s.data?.length ? <Empty>No leave applications yet.</Empty> : <Table head={['Type', 'From', 'To', 'Reason', 'Status', 'HR remarks', '']}>
        {s.data.map((l) => <tr key={l._id}><td>{l.type}</td><td>{fmtDate(l.startDate)}</td><td>{fmtDate(l.endDate)}</td><td>{l.reason}</td><td><Chip tone={LTONE[l.status]}>{l.status}</Chip></td><td>{l.remarks || '-'}</td><td>{l.status === 'Pending' && <button className="link-btn danger" onClick={() => cancel(l)}>Cancel</button>}</td></tr>)}
      </Table>}</Loader>
    </div>
  );
}

function Meetings() {
  const s = useFetch('/meetings/mine');
  return <Loader state={s}>{s.data && <><h2 className="section-title">Upcoming meetings</h2><MeetingTable rows={s.data.upcoming} /><h2 className="section-title mt">Past meetings</h2><MeetingTable rows={s.data.past} /></>}</Loader>;
}

function Schedule() {
  const s = useFetch('/faculty/schedule');
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  return <Loader state={s}>{!s.data?.length ? <Empty>Your HOD has not assigned any classes to your timetable yet.</Empty> : (
    <div className="week">{DAYS.map((d) => { const rows = s.data.filter((t) => t.day === d); return <section key={d} className={`panel day${d === today ? ' is-today' : ''}`}><h3>{d}{d === today && <Chip tone="peach">Today</Chip>}</h3>{!rows.length ? <p className="muted">No classes</p> : rows.map((t) => <div className="lecture" key={t._id}><strong>{t.startTime} - {t.endTime}</strong><span>{t.subject} <small>({t.subjectCode})</small></span><small>{t.course} {t.branch !== 'All' ? t.branch : ''} · Sem {t.semester} · Sec {t.section}{t.classroom ? ` · ${t.classroom}` : ''}</small></div>)}</section>; })}</div>
  )}</Loader>;
}

// ---------- Study Dashboard: subject -> class -> activities ----------
function ClassAttendance({ cls }) {
  const st = useFetch(`/faculty/classes/${cls._id}/students`);
  const hist = useFetch(`/faculty/classes/${cls._id}/attendance-history`);
  const [present, setPresent] = useState({}); const [date, setDate] = useState(new Date().toLocaleDateString('en-CA')); const [again, setAgain] = useState(false); const [msg, setMsg] = useState(null);
  useEffect(() => { if (st.data) setPresent(Object.fromEntries(st.data.map((s) => [s._id, true]))); }, [st.data]);
  const save = async () => { setMsg(null); try { await api.post(`/faculty/classes/${cls._id}/attendance`, { date, again, records: st.data.map((s) => ({ student: s._id, present: !!present[s._id] })) }); setMsg({ type: 'success', text: 'Attendance saved.' }); hist.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } };
  return (
    <div><Alert type={msg?.type}>{msg?.text}</Alert>
      <Loader state={st}>{!st.data?.length ? <Empty>No students found for this class.</Empty> : (
        <section className="panel"><div className="filters"><label>Date<input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label><label className="check"><input type="checkbox" checked={again} onChange={(e) => setAgain(e.target.checked)} /> Mark another lecture on this date</label></div>
          <div className="btn-row"><button className="link-btn" onClick={() => setPresent(Object.fromEntries(st.data.map((s) => [s._id, true])))}>All present</button><button className="link-btn" onClick={() => setPresent(Object.fromEntries(st.data.map((s) => [s._id, false])))}>All absent</button></div>
          <ul className="checks">{st.data.map((s) => <li key={s._id}><label className="check"><input type="checkbox" checked={!!present[s._id]} onChange={(e) => setPresent({ ...present, [s._id]: e.target.checked })} /> {s.name} <small>({s.enrollmentNo})</small></label></li>)}</ul>
          <button className="btn" onClick={save}>Save attendance</button></section>
      )}</Loader>
      <h3 className="section-title mt">Attendance history</h3>
      <Loader state={hist}>{!hist.data?.length ? <Empty>No attendance marked yet.</Empty> : <Table head={['Date', 'Present', 'Absent', 'Absent students']}>{hist.data.map((h) => <tr key={h._id}><td>{h.date}</td><td>{h.presentCount}</td><td>{h.absentCount}</td><td>{h.absent.map((a) => a.name).join(', ') || '-'}</td></tr>)}</Table>}</Loader>
    </div>
  );
}

function ClassMarks({ cls }) {
  const st = useFetch(`/faculty/classes/${cls._id}/students`);
  const done = useFetch(`/faculty/classes/${cls._id}/marks`);
  const [type, setType] = useState('internal'); const [max, setMax] = useState(30); const [m, setM] = useState({}); const [msg, setMsg] = useState(null);
  const save = async () => { setMsg(null); try { await api.post(`/faculty/classes/${cls._id}/marks`, { type, maxMarks: max, records: st.data.map((s) => ({ student: s._id, marks: m[s._id] ?? '' })) }); setMsg({ type: 'success', text: 'Marks saved. Students were notified.' }); setM({}); done.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } };
  return (
    <div><Alert type={msg?.type}>{msg?.text}</Alert>
      <section className="panel"><div className="filters"><label>Marks type<select value={type} onChange={(e) => setType(e.target.value)}><option value="midterm">Mid-Term</option><option value="activity">Activity</option><option value="internal">Internal</option></select></label><label>Maximum marks<input type="number" min="1" value={max} onChange={(e) => setMax(e.target.value)} /></label></div>
        <Loader state={st}>{!st.data?.length ? <Empty>No students.</Empty> : <Table head={['Student', 'Enrollment', `Marks (out of ${max})`]}>{st.data.map((s) => <tr key={s._id}><td>{s.name}</td><td>{s.enrollmentNo}</td><td><input type="number" min="0" max={max} step="0.5" style={{ width: 110 }} value={m[s._id] ?? ''} onChange={(e) => setM({ ...m, [s._id]: e.target.value })} /></td></tr>)}</Table>}</Loader>
        <button className="btn" style={{ marginTop: 10 }} onClick={save}>Upload marks</button></section>
      <h3 className="section-title mt">Marks uploaded</h3>
      <Loader state={done}>{!done.data?.length ? <Empty>No marks uploaded yet.</Empty> : <Table head={['Type', 'Student', 'Marks', 'Out of']}>{done.data.map((r) => <tr key={r._id}><td>{r.type}</td><td>{r.student?.name} ({r.student?.enrollmentNo})</td><td>{r.marks}</td><td>{r.maxMarks}</td></tr>)}</Table>}</Loader>
    </div>
  );
}

function ClassWork({ cls, user }) {
  const [tab, setTab] = useState('attendance');
  const [subs, setSubs] = useState(null);
  const classFixed = { course: cls.course, branch: cls.branch, semester: cls.semester, section: cls.section, subject: cls.subject, faculty: user.name };
  return (
    <div>
      <Tabs value={tab} onChange={(t) => { setTab(t); setSubs(null); }} tabs={[['attendance', 'Attendance'], ['assignments', 'Assignments'], ['quizzes', 'Quizzes'], ['marks', 'Marks Uploaded'], ['materials', 'Study Materials Uploaded']]} />
      {tab === 'attendance' && <ClassAttendance cls={cls} />}
      {tab === 'marks' && <ClassMarks cls={cls} />}
      {tab === 'quizzes' && <QuizBuilder cls={cls} facultyName={user.name} />}
      {tab === 'assignments' && (subs ? <SubmissionsView assignment={subs} onBack={() => setSubs(null)} /> : (
        <AdminCrud title="assignment" endpoint="/assignments" fixed={classFixed} listQuery={`course=${encodeURIComponent(cls.course)}&semester=${cls.semester}&subject=${encodeURIComponent(cls.subject)}`}
          help="Students in this class are notified. Attach instructions or reference files (PDF, DOC, PPT, images)."
          fields={[{ name: 'title', label: 'Assignment title', required: true }, { name: 'description', label: 'Description / instructions', type: 'textarea' }, { name: 'assignedDate', label: 'Assigned date', type: 'date' }, { name: 'deadline', label: 'Deadline', type: 'date', required: true }, { name: 'maxMarks', label: 'Maximum marks', type: 'number', default: 10 }, { name: 'file', label: 'Reference file', type: 'file' }]}
          columns={[{ key: 'title', label: 'Assignment' }, { key: 'subject', label: 'Subject' }, { key: 'assignedDate', label: 'Assigned', date: true }, { key: 'deadline', label: 'Deadline', date: true }, { label: 'Class', render: (d) => `Sem ${d.semester} ${d.section}` }, { label: 'Submissions', render: (d) => `${d.submissionCount}` }, { label: 'Evaluated', render: (d) => `${d.evaluatedCount}/${d.submissionCount}` }]}
          rowActions={(d) => <button className="link-btn" onClick={() => setSubs(d)}>Submissions</button>} />
      ))}
      {tab === 'materials' && (
        <AdminCrud title="study material" endpoint="/study" listQuery={`course=${encodeURIComponent(cls.course)}&semester=${cls.semester}&subject=${encodeURIComponent(cls.subject)}`}
          fixed={{ course: cls.course, semester: cls.semester, subject: cls.subject, department: cls.department }} help="Upload PDF, PPT, DOC and other academic files, or add a video link."
          fields={[{ name: 'title', label: 'Title', required: true }, { name: 'type', label: 'Type', type: 'select', required: true, options: ['Notes', 'PDF', 'PPT', 'Question Paper', 'Important Questions', 'Reference', 'Video'] }, { name: 'unit', label: 'Unit' }, { name: 'description', label: 'Description', type: 'textarea' }, { name: 'videoUrl', label: 'Video link (type Video)', type: 'url' }, { name: 'file', label: 'File', type: 'file' }]}
          columns={[{ key: 'title', label: 'Title' }, { key: 'type', label: 'Type' }, { key: 'unit', label: 'Unit' }, { key: 'createdAt', label: 'Uploaded', date: true }]} />
      )}
    </div>
  );
}

function StudyDashboard({ user }) {
  const s = useFetch('/faculty/classes');
  const [sel, setSel] = useState(null);
  const bySubject = (s.data || []).reduce((o, c) => ({ ...o, [c.subjectCode]: [...(o[c.subjectCode] || []), c] }), {});
  const [subject, setSubject] = useState(null);
  if (sel) return <div><button className="link-btn" onClick={() => setSel(null)}>← Back to my classes</button><h2 className="section-title">{sel.subject} ({sel.subjectCode}) · {sel.course} {sel.branch !== 'All' ? sel.branch : ''} · Sem {sel.semester} · Section {sel.section}</h2><ClassWork cls={sel} user={user} /></div>;
  return (
    <Loader state={s}>{!s.data?.length ? <Empty>No subjects have been assigned to you yet. Your HOD assigns subjects and classes.</Empty> : (
      <>
        <h2 className="section-title">My subjects</h2>
        <div className="portal-grid">{Object.entries(bySubject).map(([code, list]) => <button key={code} className={`portal-card option${subject === code ? ' is-on' : ''}`} onClick={() => setSubject(code)}><h3>{list[0].subject}</h3><p>{code} · {list.length} class{list.length > 1 ? 'es' : ''}</p></button>)}</div>
        {subject && <><h2 className="section-title mt">Classes for {bySubject[subject][0].subject}</h2>
          <div className="portal-grid">{bySubject[subject].map((c) => <button key={c._id} className="portal-card option" onClick={() => setSel(c)}><h3>{c.course} {c.branch !== 'All' ? c.branch : ''}</h3><p>Semester {c.semester} · Section {c.section}</p><small>Open class</small></button>)}</div></>}
      </>
    )}</Loader>
  );
}

const SECTIONS = [['profile', 'My Profile'], ['salary', 'Salary Portal'], ['attendance', 'Daily Attendance'], ['leave', 'Leave Portal'], ['meetings', 'Meeting Portal'], ['schedule', 'Class Schedule'], ['study', 'Study Dashboard'], ['bus', 'Bus Portal']];
export default function FacultyDashboard() {
  const { user } = useAuth();
  const [tab, setTab] = useState('profile');
  return (
    <Page title="Faculty Dashboard" subtitle={`${user.name} · ${user.employeeId || ''}`}>
      <Tabs value={tab} onChange={setTab} tabs={SECTIONS} />
      {tab === 'profile' && <Profile />}{tab === 'salary' && <Salary />}{tab === 'attendance' && <DailyAttendance />}{tab === 'leave' && <Leave />}
      {tab === 'meetings' && <Meetings />}{tab === 'schedule' && <Schedule />}{tab === 'study' && <StudyDashboard user={user} />}{tab === 'bus' && <BusPortal />}
    </Page>
  );
}
