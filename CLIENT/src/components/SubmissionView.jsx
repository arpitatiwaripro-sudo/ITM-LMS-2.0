import { useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg, downloadFile } from '../services/api';
import { Alert, Loader, Empty, Chip, Table, fmtDateTime } from './ui';

export default function SubmissionsView({ assignment, onBack }) {
  const s = useFetch(`/assignments/${assignment._id}/submissions`);
  const [d, setD] = useState({});
  const [msg, setMsg] = useState(null);
  const max = s.data?.assignment.maxMarks;
  const save = async (sub, extra = {}) => {
    setMsg(null);
    try { const v = d[sub._id] || {}; await api.patch(`/assignments/${assignment._id}/submissions/${sub._id}`, { marks: v.marks ?? sub.marks ?? '', feedback: v.feedback ?? sub.feedback ?? '', ...extra }); setMsg({ type: 'success', text: 'Saved. The student was notified.' }); s.reload(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  const dl = (sub) => downloadFile(`/assignments/${assignment._id}/submissions/${sub._id}/file`, sub.fileName).catch((e) => setMsg({ type: 'error', text: errMsg(e) }));
  return (
    <div>
      <button className="link-btn" onClick={onBack}>← Back to assignments</button>
      <h3>{assignment.title}: submissions</h3>
      <Alert type={msg?.type}>{msg?.text}</Alert>
      <Loader state={s}>{s.data && (!s.data.submissions.length ? <Empty>No submissions yet ({s.data.expected} students in this class).</Empty> : (
        <>
          <p className="muted">{s.data.submissions.length} of {s.data.expected} students submitted. Maximum marks: {max}.</p>
          <Table head={['Student', 'Submitted', 'File', 'Marks', 'Feedback', 'Status', '']}>
            {s.data.submissions.map((sub) => (
              <tr key={sub._id}>
                <td>{sub.student?.name}<small className="block">{sub.student?.enrollmentNo}</small></td><td>{fmtDateTime(sub.submittedAt)}</td>
                <td><button className="link-btn" onClick={() => dl(sub)}>{sub.fileName}</button></td>
                <td><input type="number" min="0" max={max} step="0.5" style={{ width: 90 }} value={d[sub._id]?.marks ?? sub.marks ?? ''} onChange={(e) => setD({ ...d, [sub._id]: { ...d[sub._id], marks: e.target.value } })} /> / {max}</td>
                <td><input value={d[sub._id]?.feedback ?? sub.feedback ?? ''} onChange={(e) => setD({ ...d, [sub._id]: { ...d[sub._id], feedback: e.target.value } })} /></td>
                <td><Chip tone={sub.evaluated ? 'green' : 'peach'}>{sub.evaluated ? 'Evaluated' : 'To check'}</Chip>{sub.allowResubmit && <small className="block">Resubmission allowed</small>}</td>
                <td className="nowrap"><button className="btn btn--small" onClick={() => save(sub)}>Save marks</button> {!sub.allowResubmit && <button className="link-btn" onClick={() => save(sub, { allowResubmit: true })}>Allow resubmit</button>}</td>
              </tr>
            ))}
          </Table>
        </>
      ))}</Loader>
    </div>
  );
}
