import { Fragment, useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg, downloadFile } from '../services/api';
import { Alert, Loader, Empty, Chip, Table, fmtDate, fmtDateTime } from './ui';
import { DEPARTMENTS, TONE, CATEGORIES } from '../pages/ComplaintPortal';

const TARGETS = [['hod', 'HOD (department)'], ['bus_incharge', 'Bus Coordinator'], ['dean_admin', 'Dean Administration'], ['dsw', 'DSW - Dean Student Welfare'], ['wec', 'WEC - Women Empowerment Cell'], ['director', 'Management (Director)'], ['proctor', 'Proctor']];
const STATUSES = Object.keys(TONE);

// Shows ONLY complaints the server has routed to this person's designation.
export default function ComplaintInbox() {
  const [f, setF] = useState({ category: '', status: '', q: '' });
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  const s = useFetch(`/complaints?${qs}`);
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState({ status: '', remarks: '', file: null, role: '', department: '' });
  const [msg, setMsg] = useState(null);
  const pick = (c) => { setOpen(open === c._id ? null : c._id); setForm({ status: c.status, remarks: c.remarks || '', file: null, role: '', department: '' }); setMsg(null); };
  const save = async (c) => {
    setMsg(null);
    try { const fd = new FormData(); fd.append('status', form.status); fd.append('remarks', form.remarks); if (form.file) fd.append('file', form.file); await api.patch(`/complaints/${c._id}`, fd); setMsg({ type: 'success', text: 'Updated. The student was notified.' }); s.reload(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  const forward = async (c) => {
    setMsg(null);
    try { await api.post(`/complaints/${c._id}/forward`, { role: form.role, department: form.department, remarks: form.remarks }); setOpen(null); s.reload(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  return (
    <div>
      <div className="panel filters">
        <label>Category<select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}><option value="">All</option>{Object.entries(CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label>Status<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All</option>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Search<input value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="ID, title, text" /></label>
      </div>
      <p className="muted">Only complaints sent to your designation appear here. Forwarding a complaint moves it to the other department and removes it from yours.</p>
      <Loader state={s}>
        {!s.data?.length ? <Empty>No complaints are assigned to you.</Empty> : (
          <Table head={['ID', 'Student', 'Complaint', 'Category', 'Date', 'Status', '']}>
            {s.data.map((c) => (
              <Fragment key={c._id}>
                <tr className="clickable" onClick={() => pick(c)}><td>{c.complaintId}</td><td>{c.student?.name} <small className="block">{c.student?.enrollmentNo}</small></td><td>{c.title}</td><td>{CATEGORIES[c.category] || c.category}{c.confidential && <Chip tone="lavender">Confidential</Chip>}</td><td>{fmtDate(c.createdAt)}</td><td><Chip tone={TONE[c.status]}>{c.status}</Chip></td><td><button className="link-btn">Open</button></td></tr>
                {open === c._id && (
                  <tr><td colSpan={7} className="detail">
                    <p>{c.description}</p>
                    {c.attachment?.path && <button className="link-btn" onClick={() => downloadFile(`/complaints/${c._id}/attachment`, c.attachment.originalName)}>Student's attachment: {c.attachment.originalName}</button>}
                    <ol className="timeline">{c.history.map((h, i) => <li key={i}><Chip tone={TONE[h.status]}>{h.status}</Chip> {fmtDateTime(h.at)}{h.remarks ? ` · ${h.remarks}` : ''}</li>)}</ol>
                    <Alert type={msg?.type}>{msg?.text}</Alert>
                    <div className="form form--grid">
                      <label>Status<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{STATUSES.map((x) => <option key={x}>{x}</option>)}</select></label>
                      <label>Remarks (student can see this)<input value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} /></label>
                      <label>Upload supporting document<input type="file" onChange={(e) => setForm({ ...form, file: e.target.files[0] })} /></label>
                      <div><button className="btn btn--small" onClick={() => save(c)}>Save update</button></div>
                      <label>Forward to<select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}><option value="">Select…</option>{TARGETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                      {form.role === 'hod' && <label>Department<select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}><option value="">Select…</option>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</select></label>}
                      <div><button className="btn btn--small btn--ghost" disabled={!form.role} onClick={() => forward(c)}>Forward complaint</button></div>
                    </div>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </Table>
        )}
      </Loader>
    </div>
  );
}
