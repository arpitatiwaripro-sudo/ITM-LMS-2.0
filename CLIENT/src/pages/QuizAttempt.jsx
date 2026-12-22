import { useEffect, useRef, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch';
import api, { errMsg } from '../services/api';
import { Page, Alert, Loader } from '../components/ui';

const pad = (n) => String(n).padStart(2, '0');

export function QuizResult() {
  const { attemptId } = useParams();
  const s = useFetch(`/quizzes/attempts/${attemptId}`);
  const d = s.data;
  return (
    <Page title="Quiz result">
      <Loader state={s}>{d && (
        <>
          <div className="stats"><div className="stat stat--green"><span>Marks obtained</span><strong>{d.attempt.score}</strong></div><div className="stat"><span>Maximum marks</span><strong>{d.attempt.maxScore}</strong></div><div className="stat"><span>Status</span><strong>{d.attempt.status === 'evaluated' ? 'Evaluated' : 'Submitted'}</strong></div></div>
          {d.attempt.needsManual && <Alert type="success">Written answers are still to be checked by your faculty. Your total may increase.</Alert>}
          <Link className="btn" to="/quizzes">Back to quizzes</Link>
        </>
      )}</Loader>
    </Page>
  );
}

export default function QuizAttempt() {
  const { id } = useParams();
  const info = useFetch(`/quizzes/${id}`);
  const [run, setRun] = useState(null); // { attempt, deadline, quiz }
  const [answers, setAnswers] = useState({});
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(null);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submitted = useRef(false);
  const key = run && `itm_quiz_${run.attempt._id}`;

  const start = async () => {
    setErr(''); setBusy(true);
    try { const r = await api.post(`/quizzes/${id}/start`); setRun(r.data); try { setAnswers(JSON.parse(sessionStorage.getItem(`itm_quiz_${r.data.attempt._id}`) || '{}')); } catch { /* ignore */ } }
    catch (e) { setErr(errMsg(e)); } finally { setBusy(false); }
  };
  const submit = useCallback(async (auto) => {
    if (submitted.current || !run) return;
    submitted.current = true; setBusy(true); setErr('');
    try {
      const r = await api.post(`/quizzes/attempts/${run.attempt._id}/submit`, { answers: Object.entries(answers).map(([questionId, answer]) => ({ questionId, answer })) });
      sessionStorage.removeItem(key); setDone({ ...r.data.attempt, auto });
    } catch (e) { submitted.current = false; setErr(errMsg(e)); } finally { setBusy(false); }
  }, [run, answers, key]);

  useEffect(() => { if (key) { try { sessionStorage.setItem(key, JSON.stringify(answers)); } catch { /* ignore */ } } }, [answers, key]);
  useEffect(() => {
    if (!run || done) return undefined;
    const tick = () => { const ms = new Date(run.deadline) - Date.now(); setLeft(Math.max(0, ms)); if (ms <= 0) submit(true); };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [run, done, submit]);

  if (done) return (
    <Page title="Quiz submitted">
      {done.auto && <Alert>Time was up, so your quiz was submitted automatically.</Alert>}
      <div className="stats"><div className="stat stat--green"><span>Marks obtained</span><strong>{done.score}</strong></div><div className="stat"><span>Maximum marks</span><strong>{done.maxScore}</strong></div><div className="stat"><span>Status</span><strong>Submitted</strong></div></div>
      {done.needsManual && <Alert type="success">Written answers will be checked by your faculty. Your total may increase.</Alert>}
      <div className="btn-row"><Link className="btn" to="/quizzes">Back to quizzes</Link></div>
    </Page>
  );

  if (!run) return (
    <Page title="Quiz instructions">
      <Loader state={info}>{info.data && (
        <section className="panel">
          <h2>{info.data.title}</h2>
          <p>{info.data.subject} · {info.data.questions.length} questions · {info.data.questions.reduce((s, q) => s + q.marks, 0)} marks · {info.data.durationMinutes} minutes</p>
          <ul><li>The timer starts when you press Start Quiz and cannot be paused.</li><li>You can move between questions and change answers until you submit.</li><li>The quiz is submitted automatically when time runs out. Once submitted, answers cannot be changed.</li><li>Attempts allowed: {info.data.attemptLimit}.</li></ul>
          <Alert>{err}</Alert>
          <div className="btn-row"><button className="btn" onClick={start} disabled={busy}>{busy ? 'Starting…' : 'Start Quiz'}</button><Link className="btn btn--ghost" to="/quizzes">Back</Link></div>
        </section>
      )}</Loader>
    </Page>
  );

  const qs = run.quiz.questions, q = qs[i], mm = left === null ? '--' : `${pad(Math.floor(left / 60000))}:${pad(Math.floor((left % 60000) / 1000))}`;
  const set = (v) => setAnswers({ ...answers, [q._id]: v });
  return (
    <Page title={run.quiz.title} subtitle={run.quiz.subject} actions={<div className={`timer${left !== null && left < 60000 ? ' timer--low' : ''}`} role="timer" aria-live="off">Time left: {mm}</div>}>
      <Alert>{err}</Alert>
      <div className="quiz">
        <nav className="quiz__nav" aria-label="Questions">{qs.map((x, k) => <button key={x._id} className={`${k === i ? 'is-current' : ''}${answers[x._id] ? ' is-done' : ''}`} onClick={() => setI(k)} aria-label={`Question ${k + 1}${answers[x._id] ? ', answered' : ''}`}>{k + 1}</button>)}</nav>
        <section className="panel">
          <p className="muted">Question {i + 1} of {qs.length} · {q.marks} mark{q.marks === 1 ? '' : 's'}</p>
          <h3>{q.text}</h3>
          {q.type === 'mcq' && <div className="choices">{q.options.map((o, k) => <label key={k} className={answers[q._id] === String(k) ? 'is-on' : ''}><input type="radio" name={q._id} checked={answers[q._id] === String(k)} onChange={() => set(String(k))} /> {o}</label>)}</div>}
          {q.type === 'truefalse' && <div className="choices">{['true', 'false'].map((o) => <label key={o} className={answers[q._id] === o ? 'is-on' : ''}><input type="radio" name={q._id} checked={answers[q._id] === o} onChange={() => set(o)} /> {o === 'true' ? 'True' : 'False'}</label>)}</div>}
          {q.type === 'short' && <textarea rows={5} value={answers[q._id] || ''} onChange={(e) => set(e.target.value)} placeholder="Write your answer" />}
          <div className="btn-row" style={{ marginTop: 14 }}>
            <button className="btn btn--ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Previous</button>
            {i < qs.length - 1 ? <button className="btn" onClick={() => setI(i + 1)}>Next</button> : null}
            <button className="btn" disabled={busy} onClick={() => { if (window.confirm(`Submit the quiz? You have answered ${Object.values(answers).filter(Boolean).length} of ${qs.length} questions. You cannot change answers after submitting.`)) submit(false); }}>{busy ? 'Submitting…' : 'Submit quiz'}</button>
          </div>
        </section>
      </div>
    </Page>
  );
}
