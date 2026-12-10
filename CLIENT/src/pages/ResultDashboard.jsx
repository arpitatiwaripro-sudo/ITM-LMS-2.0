import { useState } from 'react';
import useFetch from '../hooks/useFetch';
import { downloadFile, errMsg } from '../services/api';
import { Page, Loader, Empty, Stat, Chip, Table, Alert } from '../components/ui';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';

export default function ResultDashboard() {
  const s = useFetch('/results/me');
  const [sel, setSel] = useState(null);
  const [err, setErr] = useState('');
  const list = s.data || [];
  const r = list.find((x) => x._id === sel) || list[0];
  const trend = [...list].sort((a, b) => a.semester - b.semester).map((x) => ({ name: `Sem ${x.semester}`, SGPA: x.sgpa, CGPA: x.cgpa }));

  return (
    <Page title="Results" subtitle="Official results are published by the examination office." actions={r && (
      <div className="btn-row">
        <button className="btn" onClick={() => { setErr(''); downloadFile(`/results/${r._id}/pdf`, `result-sem-${r.semester}.pdf`).catch((e) => setErr(errMsg(e))); }}>Download PDF</button>
        <button className="btn btn--ghost" onClick={() => window.print()}>Print</button>
      </div>)}>
      <Alert>{err}</Alert>
      <Loader state={s}>
        {!list.length ? <Empty>No results have been published for you yet.</Empty> : (
          <>
            <div className="tabs no-print">{list.map((x) => <button key={x._id} className={x._id === r._id ? 'is-active' : ''} onClick={() => setSel(x._id)}>Semester {x.semester}</button>)}</div>
            <div className="stats">
              <Stat label="Semester" value={r.semester} /><Stat label="SGPA" value={r.sgpa} /><Stat label="CGPA" value={r.cgpa} />
              <Stat label="Result" value={r.status} tone={r.status === 'Pass' ? 'green' : 'peach'} />
            </div>
            <p className="muted">Examination session: {r.examSession}</p>
            <Table head={['Subject', 'Code', 'Internal', 'External', 'Total', 'Grade', 'Grade point', 'Credits']}>
              {r.subjects.map((x) => <tr key={x.code}><td>{x.name}</td><td>{x.code}</td><td>{x.internal}</td><td>{x.external}</td><td>{x.total}</td><td><Chip tone="lavender">{x.grade}</Chip></td><td>{x.gradePoint}</td><td>{x.credits ?? '-'}</td></tr>)}
            </Table>
            {trend.length > 1 && (
              <section className="panel mt no-print"><h2>Academic performance</h2>
                <div style={{ width: '100%', height: 260 }}><ResponsiveContainer><LineChart data={trend}><CartesianGrid strokeDasharray="3 3" stroke="#D7E3F5" /><XAxis dataKey="name" /><YAxis domain={[0, 10]} /><Tooltip />
                  <Line type="monotone" dataKey="SGPA" stroke="#8DB9F0" strokeWidth={3} /><Line type="monotone" dataKey="CGPA" stroke="#F5B69E" strokeWidth={3} /></LineChart></ResponsiveContainer></div>
              </section>
            )}
          </>
        )}
      </Loader>
    </Page>
  );
}
