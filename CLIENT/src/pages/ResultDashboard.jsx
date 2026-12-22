import { useState } from 'react';
import { FiExternalLink } from 'react-icons/fi';
import useFetch from '../hooks/useFetch';
import { Page, Loader, Empty, Table, Tabs } from '../components/ui';
import { RGPV_RESULT_URL } from '../config/site';

const TYPES = { midterm: 'Mid-Term Marks', activity: 'Activity Marks', internal: 'Internal Marks' };

function MarksTable({ type }) {
  const s = useFetch(`/results/marks/me?type=${type}`);
  return (
    <Loader state={s}>
      {!s.data?.length ? <Empty>No {TYPES[type].toLowerCase()} have been uploaded for you yet.</Empty> : (
        <Table head={['Semester', 'Subject', 'Code', 'Marks', 'Out of', 'Remarks']}>
          {s.data.map((m) => <tr key={m._id}><td>{m.semester}</td><td>{m.subject}</td><td>{m.subjectCode}</td><td><strong>{m.marks}</strong></td><td>{m.maxMarks}</td><td>{m.remarks || '-'}</td></tr>)}
        </Table>
      )}
    </Loader>
  );
}

export default function ResultDashboard() {
  const [tab, setTab] = useState(null);
  return (
    <Page title="Results" subtitle="Choose what you want to see.">
      <div className="portal-grid">
        {Object.entries(TYPES).map(([k, label], i) => (
          <button key={k} className={`portal-card option${tab === k ? ' is-on' : ''}`} onClick={() => setTab(k)}>
            <h3>Option {i + 1}</h3><p>Show {label}</p>
          </button>
        ))}
        <a className="portal-card option" href={RGPV_RESULT_URL} target="_blank" rel="noopener noreferrer">
          <h3>Option 4</h3><p>RGPV Result <FiExternalLink /></p><small>Opens the official RGPV result website in a new tab. End-semester results are published by the university.</small>
        </a>
      </div>
      {tab && <><h2 className="section-title mt">{TYPES[tab]}</h2><MarksTable type={tab} /></>}
    </Page>
  );
}