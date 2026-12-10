import { useEffect, useState } from 'react';
import useFetch from '../hooks/useFetch';
import { downloadFile, errMsg } from '../services/api';
import { Page, Loader, Empty, Chip, Table, Alert, fmtDate } from '../components/ui';

const TYPES = ['Notes', 'PDF', 'PPT', 'Question Paper', 'Important Questions', 'Reference', 'Video'];

export default function StudyDashboard() {
  const [f, setF] = useState({ q: '', semester: '', subject: '', type: '', unit: '' });
  const [debounced, setDebounced] = useState(f);
  const [err, setErr] = useState('');
  useEffect(() => { const t = setTimeout(() => setDebounced(f), 300); return () => clearTimeout(t); }, [f]);
  const qs = new URLSearchParams(Object.entries(debounced).filter(([, v]) => v)).toString();
  const s = useFetch(`/study?${qs}`);
  const all = useFetch('/study');
  const subjects = [...new Set((all.data || []).map((m) => m.subject))].sort();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <Page title="Study Dashboard" subtitle="Notes, presentations, question papers and videos from your faculty.">
      <div className="panel filters">
        <label>Search<input value={f.q} onChange={set('q')} placeholder="Title, subject, faculty…" /></label>
        <label>Semester<select value={f.semester} onChange={set('semester')}><option value="">All</option>{[1, 2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Subject<select value={f.subject} onChange={set('subject')}><option value="">All</option>{subjects.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Type<select value={f.type} onChange={set('type')}><option value="">All</option>{TYPES.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label>Unit<input value={f.unit} onChange={set('unit')} placeholder="e.g. Unit 1" /></label>
      </div>
      <Alert>{err}</Alert>
      <Loader state={s}>
        {!s.data?.length ? <Empty>No study materials match your search.</Empty> : (
          <Table head={['Title', 'Type', 'Subject', 'Unit', 'Sem', 'Faculty', 'Uploaded', '']}>
            {s.data.map((m) => (
              <tr key={m._id}>
                <td>{m.title}{m.description && <small className="block">{m.description}</small>}</td><td><Chip tone="lavender">{m.type}</Chip></td><td>{m.subject}</td><td>{m.unit || '-'}</td><td>{m.semester}</td><td>{m.facultyName || '-'}</td><td>{fmtDate(m.createdAt)}</td>
                <td>{m.type === 'Video' ? <a className="btn btn--small" href={m.videoUrl} target="_blank" rel="noreferrer">Watch</a>
                  : <button className="btn btn--small" onClick={() => { setErr(''); downloadFile(`/study/${m._id}/download`, m.file?.originalName).catch((e) => setErr(errMsg(e))); }}>Download</button>}</td>
              </tr>
            ))}
          </Table>
        )}
      </Loader>
    </Page>
  );
}
