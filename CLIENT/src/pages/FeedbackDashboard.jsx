import { useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg } from '../services/api';
import { Page, Alert, Loader, Empty, Table, fmtDate } from '../components/ui';

const empty = { topic: '', subject: '', facultyName: '', rating: 0, suggestion: '', anonymous: false };

export default function FeedbackDashboard() {
  const topics = useFetch('/feedback/topics');
  const hist = useFetch('/feedback/mine');
  const [type, setType] = useState(null);
  const [f, setF] = useState(empty);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setMsg(null);
    if (!f.rating) return setMsg({ type: 'error', text: 'Please give a rating.' });
    setBusy(true);
    try { await api.post('/feedback', { ...f, type }); setMsg({ type: 'success', text: 'Thank you. Your feedback was submitted.' }); setF(empty); hist.reload(); }
    catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); } finally { setBusy(false); }
  };
  return (
    <Page title="Feedback" subtitle="Tell us how we are doing. Feedback is seen only by the people responsible for that area.">
      <div className="portal-grid">
        <button className={`portal-card option${type === 'academic' ? ' is-on' : ''}`} onClick={() => { setType('academic'); setF(empty); setMsg(null); }}><h3>Academic Feedback</h3><p>Teaching quality, faculty, subjects, classroom teaching, study materials, academic facilities.</p></button>
        <button className={`portal-card option${type === 'college' ? ' is-on' : ''}`} onClick={() => { setType('college'); setF(empty); setMsg(null); }}><h3>College Feedback</h3><p>Infrastructure, campus, transportation, administration, library, canteen, cleanliness.</p></button>
      </div>
      {type && (
        <form className="panel form form--grid mt" onSubmit={submit}>
          <h2 className="full">{type === 'academic' ? 'Academic feedback' : 'College feedback'}</h2>
          <div className="full"><Alert type={msg?.type}>{msg?.text}</Alert></div>
          <label>Topic<select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })} required><option value="">Select…</option>{(topics.data?.[type] || []).map((t) => <option key={t}>{t}</option>)}</select></label>
          {type === 'academic' && <><label>Subject<input value={f.subject} onChange={(e) => setF({ ...f, subject: e.target.value })} /></label><label>Faculty (optional)<input value={f.facultyName} onChange={(e) => setF({ ...f, facultyName: e.target.value })} /></label></>}
          <div className="full"><strong>Rating</strong>
            <div className="stars" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} role="radio" aria-checked={f.rating === n} className={n <= f.rating ? 'on' : ''} onClick={() => setF({ ...f, rating: n })} aria-label={`${n} star`}>★</button>)}<span className="muted">{f.rating ? `${f.rating} / 5` : 'Tap to rate'}</span></div></div>
          <label className="full">Suggestions<textarea rows={3} maxLength={1500} value={f.suggestion} onChange={(e) => setF({ ...f, suggestion: e.target.value })} /></label>
          <label className="check full"><input type="checkbox" checked={f.anonymous} onChange={(e) => setF({ ...f, anonymous: e.target.checked })} /> Submit anonymously (your name is hidden from staff)</label>
          <div className="full"><button className="btn" disabled={busy}>{busy ? 'Submitting…' : 'Submit feedback'}</button></div>
        </form>
      )}
      <h2 className="section-title mt">My feedback history</h2>
      <Loader state={hist}>
        {!hist.data?.length ? <Empty>You have not submitted any feedback yet.</Empty> : (
          <Table head={['Date', 'Type', 'Topic', 'Subject / faculty', 'Rating', 'Suggestion', 'Anonymous']}>
            {hist.data.map((h) => <tr key={h._id}><td>{fmtDate(h.createdAt)}</td><td>{h.type}</td><td>{h.topic}</td><td>{[h.subject, h.facultyName].filter(Boolean).join(' / ') || '-'}</td><td>{'★'.repeat(h.rating)}</td><td>{h.suggestion || '-'}</td><td>{h.anonymous ? 'Yes' : 'No'}</td></tr>)}
          </Table>
        )}
      </Loader>
    </Page>
  );
}
