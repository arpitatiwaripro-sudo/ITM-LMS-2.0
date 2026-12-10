import { useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg } from '../services/api';
import { Page, Loader, Empty, Chip, Tabs, Table, Alert, fmtDate } from '../components/ui';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY = 86400000;
const hhmm = () => new Date().toTimeString().slice(0, 5);

function Timetable() {
  const s = useFetch('/timetables');
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  return (
    <Loader state={s}>
      {!s.data?.length ? <Empty>No timetable has been published for your class yet.</Empty> : (
        <div className="week">
          {DAYS.map((d) => {
            const rows = s.data.filter((t) => t.day === d).sort((a, b) => a.startTime.localeCompare(b.startTime));
            return (
              <section key={d} className={`panel day${d === today ? ' is-today' : ''}`}>
                <h3>{d}{d === today && <Chip tone="peach">Today</Chip>}</h3>
                {!rows.length ? <p className="muted">No lectures</p> : rows.map((t) => (
                  <div className="lecture" key={t._id}>
                    <strong>{t.startTime} - {t.endTime}</strong>
                    <span>{t.subject} <small>({t.subjectCode})</small></span>
                    <small>{t.faculty}{t.classroom ? ` · ${t.classroom}` : ''}</small>
                    {d === today && t.startTime > hhmm() && <Chip tone="blue">Upcoming</Chip>}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      )}
    </Loader>
  );
}

function Quizzes() {
  const s = useFetch('/quizzes');
  const status = (q) => { const d = new Date(q.date); const t = new Date(); d.setHours(0, 0, 0, 0); t.setHours(0, 0, 0, 0); return d < t ? ['Completed', 'green'] : d.getTime() === t.getTime() ? ['Today', 'peach'] : ['Upcoming', 'blue']; };
  return (
    <Loader state={s}>
      {!s.data?.length ? <Empty>No quizzes are scheduled for your class.</Empty> : (
        <Table head={['Quiz', 'Subject', 'Date', 'Start time', 'Max marks', 'Faculty', 'Status']}>
          {s.data.map((q) => { const [t, tone] = status(q); return <tr key={q._id}><td>{q.title}</td><td>{q.subject}</td><td>{fmtDate(q.date)}</td><td>{q.startTime}</td><td>{q.maxMarks}</td><td>{q.faculty}</td><td><Chip tone={tone}>{t}</Chip></td></tr>; })}
        </Table>
      )}
    </Loader>
  );
}

function Assignments() {
  const s = useFetch('/assignments');
  const [files, setFiles] = useState({});
  const [msg, setMsg] = useState(null);
  const state = (a) => {
    if (a.mySubmission) return ['Submitted', 'green'];
    const left = new Date(a.deadline) - Date.now();
    return left < 0 ? ['Overdue', 'red'] : left < 2 * DAY ? ['Due soon', 'peach'] : ['Pending', 'blue'];
  };
  const submit = async (a) => {
    setMsg(null);
    try { const fd = new FormData(); if (files[a._id]) fd.append('file', files[a._id]); await api.post(`/assignments/${a._id}/submit`, fd); setMsg({ type: 'success', text: `Submitted: ${a.title}` }); s.reload(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  return (
    <Loader state={s}>
      <Alert type={msg?.type}>{msg?.text}</Alert>
      {!s.data?.length ? <Empty>No assignments for your class.</Empty> : (
        <Table head={['Assignment', 'Subject', 'Assigned', 'Deadline', 'Faculty', 'Status', 'Submit']}>
          {s.data.map((a) => { const [t, tone] = state(a); return (
            <tr key={a._id} className={t === 'Due soon' ? 'row-warn' : ''}>
              <td>{a.title}{a.description && <small className="block">{a.description}</small>}</td><td>{a.subject}</td><td>{fmtDate(a.assignedDate)}</td><td>{fmtDate(a.deadline)}</td><td>{a.faculty}</td>
              <td><Chip tone={tone}>{t}</Chip>{a.mySubmission && <small className="block">{fmtDate(a.mySubmission.submittedAt)}</small>}</td>
              <td>{a.mySubmission ? '-' : <div className="inline-form"><input type="file" accept=".jpg,.jpeg,.png,.pdf,.doc,.docx" onChange={(e) => setFiles({ ...files, [a._id]: e.target.files[0] })} /><button className="btn btn--small" onClick={() => submit(a)}>Submit</button></div>}</td>
            </tr>); })}
        </Table>
      )}
    </Loader>
  );
}

export default function ClassDashboard() {
  const [tab, setTab] = useState('timetable');
  return (
    <Page title="Class Dashboard" subtitle="Showing schedules for your course, semester and section.">
      <Tabs value={tab} onChange={setTab} tabs={[['timetable', 'Weekly timetable'], ['quizzes', 'Quiz schedule'], ['assignments', 'Assignments']]} />
      {tab === 'timetable' ? <Timetable /> : tab === 'quizzes' ? <Quizzes /> : <Assignments />}
    </Page>
  );
}
