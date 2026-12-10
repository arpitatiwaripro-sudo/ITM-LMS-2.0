import useFetch from '../hooks/useFetch';
import { Page, Loader, Empty, Stat, Table } from '../components/ui';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ReferenceLine, ResponsiveContainer, CartesianGrid } from 'recharts';

function Circle({ pct, ok, size = 140 }) {
  const r = size / 2 - 10, c = 2 * Math.PI * r;
  return (
    <svg width={size} height={size} role="img" aria-label={`${pct}% attendance`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#D7E3F5" strokeWidth="10" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={ok ? '#8DB9F0' : '#F5B69E'} strokeWidth="10" strokeLinecap="round"
        strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(pct, 100) / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fontSize={size < 100 ? size / 6 : size / 5} fontWeight="700" fill="#263653">{pct}%</text>
    </svg>
  );
}
const Bar1 = ({ pct, target }) => <div className="bar" aria-hidden="true"><div className="bar__fill" style={{ width: `${Math.min(pct, 100)}%`, background: pct >= target ? '#8DB9F0' : '#F5B69E' }} /><i style={{ left: `${target}%` }} /></div>;

const advice = (x, target) => x.achieved ? `You are above the ${target}% target. You can miss up to ${x.canMiss} more class${x.canMiss === 1 ? '' : 'es'} and stay at or above it.`
  : x.needed === null ? 'A target of 100% can no longer be reached.' : `Attend the next ${x.needed} class${x.needed === 1 ? '' : 'es'} in a row to reach ${target}%.`;

export default function AttendancePortal() {
  const s = useFetch('/attendance/me');
  const d = s.data, o = d?.overall;
  return (
    <Page title="Attendance" subtitle="Read-only. Attendance is updated by your faculty.">
      <Loader state={s}>
        {!d?.subjects.length ? <Empty>No attendance has been recorded for you yet.</Empty> : (
          <>
            <section className="panel hero">
              <Circle pct={o.percentage} ok={o.achieved} />
              <div>
                <h2>Overall attendance</h2>
                <p className="lead">{advice(o, d.target)}</p>
                <div className="stats stats--tight">
                  <Stat label="Conducted" value={o.totalLectures} /><Stat label="Attended" value={o.attendedLectures} tone="green" /><Stat label="Missed" value={o.missed} tone="peach" /><Stat label="Required" value={`${d.target}%`} />
                </div>
                <p className="muted">Progress to target: {Math.min(100, Math.round((o.percentage / d.target) * 100))}%</p>
                <Bar1 pct={o.percentage} target={d.target} />
              </div>
            </section>

            <h2 className="section-title mt">Subject-wise</h2>
            <div className="portal-grid">
              {d.subjects.map((x) => (
                <article className="panel subj" key={x._id}>
                  <Circle pct={x.percentage} ok={x.achieved} size={92} />
                  <div><h3>{x.subject}</h3><p className="muted">{x.subjectCode} · Sem {x.semester}</p>
                    <p>{x.attendedLectures}/{x.totalLectures} attended · {x.missed} missed</p><p className="small">{advice(x, d.target)}</p></div>
                </article>
              ))}
            </div>

            <section className="panel mt"><h2>Subject comparison</h2>
              <div style={{ width: '100%', height: 280 }}><ResponsiveContainer>
                <BarChart data={d.subjects.map((x) => ({ name: x.subjectCode, pct: x.percentage }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#D7E3F5" /><XAxis dataKey="name" /><YAxis domain={[0, 100]} unit="%" /><Tooltip formatter={(v) => `${v}%`} />
                  <ReferenceLine y={d.target} stroke="#F5B69E" strokeDasharray="5 5" label={{ value: `Target ${d.target}%`, fill: '#263653', fontSize: 12 }} />
                  <Bar dataKey="pct" fill="#8DB9F0" radius={[6, 6, 0, 0]} />
                </BarChart></ResponsiveContainer></div>
            </section>

            <h2 className="section-title mt">Details</h2>
            <Table head={['Subject', 'Code', 'Total', 'Attended', 'Missed', '%', 'Classes needed']}>
              {d.subjects.map((x) => <tr key={x._id}><td>{x.subject}</td><td>{x.subjectCode}</td><td>{x.totalLectures}</td><td>{x.attendedLectures}</td><td>{x.missed}</td><td>{x.percentage}%</td><td>{x.achieved ? '-' : x.needed ?? 'n/a'}</td></tr>)}
            </Table>
          </>
        )}
      </Loader>
    </Page>
  );
}
