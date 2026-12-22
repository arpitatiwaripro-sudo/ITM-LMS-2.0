import useFetch from '../hooks/useFetch';
import { Loader, Empty, Table, Stat, fmtDate } from './ui';

export default function FeedbackView({ type }) {
  const s = useFetch(`/feedback/manage?type=${type}`);
  const d = s.data;
  return (
    <Loader state={s}>{d && (
      <>
        <div className="stats"><Stat label="Responses" value={d.count} /><Stat label="Average rating" value={`${d.average} / 5`} tone="green" /></div>
        {!d.rows.length ? <Empty>No feedback yet.</Empty> : (
          <Table head={['Date', 'Topic', 'Subject / faculty', 'Department', 'Rating', 'Suggestion', 'By']}>
            {d.rows.map((r) => <tr key={r._id}><td>{fmtDate(r.createdAt)}</td><td>{r.topic}</td><td>{[r.subject, r.facultyName].filter(Boolean).join(' / ') || '-'}</td><td>{r.department || '-'}</td><td>{'★'.repeat(r.rating)}</td><td>{r.suggestion || '-'}</td><td>{r.student ? `${r.student.name} (${r.student.enrollmentNo})` : 'Anonymous'}</td></tr>)}
          </Table>
        )}
      </>
    )}</Loader>
  );
}
