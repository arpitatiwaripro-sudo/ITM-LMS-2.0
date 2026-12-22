import { useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg } from '../services/api';
import { Alert, Loader, Empty, Table, Chip, fmtDate } from './ui';
import { DEPARTMENTS } from '../pages/ComplaintPortal';

export function MeetingTable({ rows, onCancel }) {
  return !rows.length ? <Empty>No meetings.</Empty> : (
    <Table head={['Meeting', 'Date', 'Time', 'Where', 'Agenda', 'By', 'Departments', onCancel ? '' : 'Status'].filter((h, i, a) => h !== '' || onCancel)}>
      {rows.map((m) => <tr key={m._id}><td><strong>{m.title}</strong>{m.instructions && <small className="block">{m.instructions}</small>}</td><td>{m.date}</td><td>{m.startTime}-{m.endTime}</td><td>{m.link ? <a href={m.link} target="_blank" rel="noopener noreferrer">Join link</a> : m.location || '-'}</td><td>{m.agenda || '-'}</td><td>{m.organiserName} <small className="block">{m.organiserRole}</small></td><td>{m.departments.join(', ')}</td>
        <td>{m.status === 'cancelled' ? <Chip tone="red">Cancelled</Chip> : onCancel ? <button className="link-btn danger" onClick={() => onCancel(m)}>Cancel meeting</button> : <Chip tone="blue">Scheduled</Chip>}</td></tr>)}
    </Table>
  );
}

// Create / cancel meetings (Director, Deans, HODs) and see them split into upcoming and past.
export default function MeetingsManager({ hodDepartments }) {
  const s = useFetch('/meetings');
  const empty = { title: '', date: '', startTime: '', endTime: '', location: '', link: '', agenda: '', instructions: '', departments: hodDepartments ? hodDepartments[0] : 'All' };
  const [f, setF] = useState(empty);
  const [msg, setMsg] = useState(null);
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setMsg(null);
    try { await api.post('/meetings', f); setMsg({ type: 'success', text: 'Meeting created. Faculty were notified.' }); setF(empty); s.reload(); } catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); }
  };
  const cancel = async (m) => { if (window.confirm('Cancel this meeting?')) { await api.post(`/meetings/${m._id}/cancel`).catch((e) => setMsg({ type: 'error', text: errMsg(e) })); s.reload(); } };
  const depts = hodDepartments || ['All', ...DEPARTMENTS];
  return (
    <div>
      <form className="panel form form--grid" onSubmit={submit}>
        <h2 className="full">Create a meeting</h2><div className="full"><Alert type={msg?.type}>{msg?.text}</Alert></div>
        <label>Title<input value={f.title} onChange={on('title')} required /></label>
        <label>Date<input type="date" value={f.date} onChange={on('date')} required /></label>
        <label>Start time<input type="time" value={f.startTime} onChange={on('startTime')} required /></label>
        <label>End time<input type="time" value={f.endTime} onChange={on('endTime')} required /></label>
        <label>Location<input value={f.location} onChange={on('location')} /></label>
        <label>Or meeting link<input type="url" value={f.link} onChange={on('link')} /></label>
        <label>Participating department<select value={f.departments} onChange={on('departments')}>{depts.map((d) => <option key={d}>{d}</option>)}</select></label>
        <label className="full">Agenda<textarea rows={2} value={f.agenda} onChange={on('agenda')} /></label>
        <label className="full">Instructions<input value={f.instructions} onChange={on('instructions')} /></label>
        <div className="full"><button className="btn">Create meeting</button></div>
      </form>
      <Loader state={s}>{s.data && <><h2 className="section-title mt">Upcoming meetings</h2><MeetingTable rows={s.data.upcoming} onCancel={cancel} /><h2 className="section-title mt">Past meetings</h2><MeetingTable rows={s.data.past} /></>}</Loader>
    </div>
  );
}
