import { Fragment, useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg, downloadFile } from '../services/api';
import { Page, Alert, Loader, Empty, Chip, Table, fmtDate, fmtDateTime } from '../components/ui';

const ISSUES = {
  Academic: ['Faculty-related issue', 'Teaching-related issue', 'Examination problem', 'Assignment-related problem', 'Academic scheduling issue'],
  Administration: ['Documentation problem', 'Office-related issue', 'ID card problem', 'Administrative support', 'Other administrative issue'],
  Maintenance: ['Classroom maintenance', 'Electricity problem', 'Water supply issue', 'Washroom maintenance', 'Furniture problem', 'Laboratory maintenance'],
};
export const DEPARTMENTS = ['Management', 'Computer Science & Engineering', 'Chemical Engineering', 'Civil Engineering', 'Electronics & Communication Engineering', 'Information Technology', 'Mechanical Engineering', 'Computer Applications', 'Administration Office', 'Examination Cell', 'Accounts', 'Library', 'Training & Placement', 'Maintenance'];
export const TONE = { Submitted: 'blue', 'Under Review': 'lavender', 'In Progress': 'peach', Resolved: 'green', Rejected: 'red' };
const empty = { title: '', category: 'Academic', issueType: '', department: '', description: '' };

export default function ComplaintPortal() {
  const list = useFetch('/complaints/mine');
  const [f, setF] = useState(empty);
  const [file, setFile] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value, ...(k === 'category' ? { issueType: '' } : {}) });

  const submit = async (e) => {
    e.preventDefault(); setMsg(null); setBusy(true);
    try {
      const fd = new FormData();
      Object.entries(f).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('file', file);
      const r = await api.post('/complaints', fd);
      setMsg({ type: 'success', text: `Complaint submitted. Your complaint ID is ${r.data.complaintId}.` });
      setF(empty); setFile(null); e.target.reset(); list.reload();
    } catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); } finally { setBusy(false); }
  };

  return (
    <Page title="Complaint Box" subtitle="Submit a complaint and track it until it is resolved.">
      <form className="panel form form--grid" onSubmit={submit}>
        <h2 className="full">New complaint</h2>
        <div className="full"><Alert type={msg?.type}>{msg?.text}</Alert></div>
        <label className="full">Complaint title<input value={f.title} onChange={set('title')} maxLength={150} required /></label>
        <label>Category<select value={f.category} onChange={set('category')}>{Object.keys(ISSUES).map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Issue type<select value={f.issueType} onChange={set('issueType')} required><option value="">Select…</option>{ISSUES[f.category].map((i) => <option key={i}>{i}</option>)}</select></label>
        <label>Department<select value={f.department} onChange={set('department')} required><option value="">Select…</option>{DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}</select></label>
        <label>Submission date<input value={fmtDate(new Date())} readOnly /></label>
        <label className="full">Description<textarea rows={4} value={f.description} onChange={set('description')} maxLength={2000} required /></label>
        <label className="full">Photo or document (optional, JPG, PNG, PDF, DOC, max 5 MB)<input type="file" accept=".jpg,.jpeg,.png,.pdf,.doc,.docx" onChange={(e) => setFile(e.target.files[0] || null)} /></label>
        <div className="full"><button className="btn" disabled={busy}>{busy ? 'Submitting…' : 'Submit complaint'}</button></div>
      </form>

      <h2 className="section-title mt">Complaint history</h2>
      <Loader state={list}>
        {!list.data?.length ? <Empty>You have not submitted any complaints yet.</Empty> : (
          <Table head={['ID', 'Title', 'Category', 'Submitted', 'Assigned to', 'Status', 'Remarks', 'Updated']}>
            {list.data.map((c) => (
              <Fragment key={c._id}>
                <tr className="clickable" onClick={() => setOpen(open === c._id ? null : c._id)}>
                  <td>{c.complaintId}</td><td>{c.title}</td><td>{c.category}</td><td>{fmtDate(c.createdAt)}</td>
                  <td>{c.assignedDepartment || '-'}</td><td><Chip tone={TONE[c.status]}>{c.status}</Chip></td><td>{c.remarks || '-'}</td><td>{fmtDate(c.updatedAt)}</td>
                </tr>
                {open === c._id && (
                  <tr key={`${c._id}-h`}><td colSpan={8} className="detail">
                    <p><strong>Department:</strong> {c.department} · <strong>Issue:</strong> {c.issueType || '-'}</p>
                    <p>{c.description}</p>
                    {c.attachment?.path && <button className="link-btn" onClick={() => downloadFile(`/complaints/${c._id}/attachment`, c.attachment.originalName)}>Download attachment</button>}
                    <ol className="timeline">{c.history.map((h, i) => <li key={i}><Chip tone={TONE[h.status]}>{h.status}</Chip> {fmtDateTime(h.at)}{h.remarks ? ` · ${h.remarks}` : ''}</li>)}</ol>
                  </td></tr>
                )}
              </Fragment>
            ))}
          </Table>
        )}
      </Loader>
    </Page>
  );
}
