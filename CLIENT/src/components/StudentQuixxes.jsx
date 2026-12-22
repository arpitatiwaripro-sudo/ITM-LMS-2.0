import { Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import { Loader, Empty, Chip, Table, fmtDate } from './ui';

const GROUPS = [['available', 'Available quizzes', 'peach'], ['in_progress', 'In progress', 'peach'], ['upcoming', 'Upcoming quizzes', 'blue'], ['attempted', 'Attempted / completed quizzes', 'green'], ['expired', 'Expired quizzes', 'red']];

export default function StudentQuizzes() {
  const s = useFetch('/quizzes');
  return (
    <Loader state={s}>
      {!s.data?.length ? <Empty>No quizzes are scheduled for your class.</Empty> : GROUPS.map(([k, label, tone]) => {
        const rows = s.data.filter((q) => q.state === k);
        if (!rows.length) return null;
        return (
          <section key={k} className="mt"><h3 className="section-title">{label}</h3>
            <Table head={['Quiz', 'Subject', 'Date', 'Time', 'Duration', 'Marks', 'Result', '']}>
              {rows.map((q) => (
                <tr key={q._id}>
                  <td>{q.title}</td><td>{q.subject}</td><td>{fmtDate(q.date)}</td><td>{q.startTime}</td><td>{q.durationMinutes || '-'} min</td><td>{q.maxMarks}</td>
                  <td>{q.attempts.length ? q.attempts.map((a) => <div key={a._id}><Chip tone={tone}>{a.status === 'evaluated' ? `${a.score}/${a.maxScore}` : `${a.score}/${a.maxScore} so far`}</Chip>{a.needsManual && <small className="block">Written answers awaiting faculty</small>}</div>) : '-'}</td>
                  <td>{(k === 'available' || k === 'in_progress') && <Link className="btn btn--small" to={`/quiz/${q._id}`}>{k === 'in_progress' ? 'Resume Quiz' : 'Attempt Quiz'}</Link>}{k === 'attempted' && q.attempts[0] && <Link className="link-btn" to={`/quiz/result/${q.attempts[0]._id}`}>View result</Link>}</td>
                </tr>
              ))}
            </Table>
          </section>
        );
      })}
    </Loader>
  );
}
