import { useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg } from '../services/api';
import { Alert, Loader, Empty, Chip, Table, fmtDate } from './ui';

const blank = (type) => (type === 'mcq' ? { type, text: '', options: ['', '', '', ''], correct: '', marks: 1 } : type === 'truefalse' ? { type, text: '', options: [], correct: 'true', marks: 1 } : { type, text: '', options: [], marks: 1 });

function Attempts({ quiz, onBack }) {
  const s = useFetch(`/quizzes/${quiz._id}/attempts`);
  const [marks, setMarks] = useState({});
  const [msg, setMsg] = useState(null);
  const save = async (a) => {
    setMsg(null);
    try { await api.patch(`/quizzes/attempts/${a._id}/evaluate`, { marks: Object.entries(marks[a._id] || {}).map(([questionId, awarded]) => ({ questionId, awarded })) }); setMsg({ type: 'success', text: 'Evaluation saved.' }); s.reload(); }
    catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  return (
    <div><button className="link-btn" onClick={onBack}>← Back to quizzes</button><h3>{quiz.title}: attempts</h3><Alert type={msg?.type}>{msg?.text}</Alert>
      <Loader state={s}>{!s.data?.attempts.length ? <Empty>No student has attempted this quiz yet.</Empty> : s.data.attempts.map((a) => (
        <section className="panel" key={a._id} style={{ marginBottom: 12 }}>
          <strong>{a.student?.name}</strong> ({a.student?.enrollmentNo}) · Score {a.score}/{a.maxScore} · <Chip tone={a.status === 'evaluated' ? 'green' : a.status === 'submitted' ? 'peach' : 'blue'}>{a.status}</Chip>
          {s.data.quiz.questions.filter((q) => q.type === 'short').map((q) => {
            const ans = a.answers.find((x) => x.questionId === String(q._id));
            return <div key={q._id} className="detail" style={{ marginTop: 8 }}><strong>{q.text}</strong> ({q.marks} marks)<p>{ans?.answer || <em>No answer</em>}</p>
              <label className="inline-form">Marks <input type="number" min="0" max={q.marks} step="0.5" style={{ width: 90 }} value={marks[a._id]?.[q._id] ?? ans?.awarded ?? ''} onChange={(e) => setMarks({ ...marks, [a._id]: { ...marks[a._id], [q._id]: e.target.value } })} /></label></div>;
          })}
          {s.data.quiz.questions.some((q) => q.type === 'short') && <button className="btn btn--small" style={{ marginTop: 8 }} onClick={() => save(a)}>Save evaluation</button>}
        </section>
      ))}</Loader>
    </div>
  );
}

// Faculty: create / edit / publish quizzes for one class (max 20 questions)
export default function QuizBuilder({ cls, facultyName }) {
  const list = useFetch('/quizzes');
  const [edit, setEdit] = useState(null); // { _id?, details, questions }
  const [view, setView] = useState(null);
  const [preview, setPreview] = useState(false);
  const [msg, setMsg] = useState(null);
  const mine = (list.data || []).filter((q) => q.subject === cls.subject && q.semester === cls.semester && q.course === cls.course);

  const newQuiz = () => { setMsg(null); setPreview(false); setEdit({ details: { title: '', date: '', startTime: '', durationMinutes: 20, attemptLimit: 1 }, questions: [] }); };
  const open = async (q) => { setMsg(null); setPreview(false); const r = await api.get(`/quizzes/${q._id}`); setEdit({ _id: q._id, status: r.data.status, details: { title: r.data.title, date: r.data.date.slice(0, 10), startTime: r.data.startTime, durationMinutes: r.data.durationMinutes, attemptLimit: r.data.attemptLimit }, questions: r.data.questions.map((x) => ({ ...x, options: x.options?.length ? x.options : x.type === 'mcq' ? ['', '', '', ''] : [] })) }); };
  const base = { subject: cls.subject, course: cls.course, branch: cls.branch, semester: cls.semester, section: cls.section, faculty: facultyName };
  const save = async (publish) => {
    setMsg(null);
    try {
      let id = edit._id;
      const body = { ...base, ...edit.details, questions: edit.questions };
      if (!id) { const c = await api.post('/quizzes', { ...base, ...edit.details }); id = c.data._id; }
      await api.put(`/quizzes/${id}`, body);
      if (publish) await api.post(`/quizzes/${id}/publish`);
      setMsg({ type: 'success', text: publish ? 'Quiz published. Students were notified.' : 'Saved as draft.' }); setEdit(null); list.reload();
    } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };
  const del = async (q) => { if (!window.confirm('Delete this quiz?')) return; try { await api.delete(`/quizzes/${q._id}`); list.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); } };
  const upd = (i, patch) => setEdit({ ...edit, questions: edit.questions.map((q, k) => (k === i ? { ...q, ...patch } : q)) });
  const total = edit?.questions.reduce((s, q) => s + Number(q.marks || 0), 0) || 0;

  if (view) return <Attempts quiz={view} onBack={() => setView(null)} />;
  if (edit) return (
    <div>
      <button className="link-btn" onClick={() => setEdit(null)}>← Back to quizzes</button>
      <Alert type={msg?.type}>{msg?.text}</Alert>
      <section className="panel form form--grid">
        <h3 className="full">{edit._id ? 'Edit quiz' : 'New quiz'} for {cls.subject} · Sem {cls.semester}</h3>
        <label>Quiz title<input value={edit.details.title} onChange={(e) => setEdit({ ...edit, details: { ...edit.details, title: e.target.value } })} required /></label>
        <label>Date<input type="date" value={edit.details.date} onChange={(e) => setEdit({ ...edit, details: { ...edit.details, date: e.target.value } })} /></label>
        <label>Start time<input type="time" value={edit.details.startTime} onChange={(e) => setEdit({ ...edit, details: { ...edit.details, startTime: e.target.value } })} /></label>
        <label>Duration (minutes)<input type="number" min="1" value={edit.details.durationMinutes} onChange={(e) => setEdit({ ...edit, details: { ...edit.details, durationMinutes: e.target.value } })} /></label>
        <label>Attempts allowed<input type="number" min="1" max="5" value={edit.details.attemptLimit} onChange={(e) => setEdit({ ...edit, details: { ...edit.details, attemptLimit: e.target.value } })} /></label>
        <p className="full muted">Section: {cls.section} · Branch: {cls.branch} · Maximum marks (sum of questions): <strong>{total}</strong> · Questions: {edit.questions.length}/20</p>
      </section>
      {preview ? (
        <section className="panel mt"><h3>Preview (as students will see it)</h3>{edit.questions.map((q, i) => <div key={i} className="detail"><strong>{i + 1}. {q.text || '(no text)'}</strong> ({q.marks} marks){q.type === 'mcq' && <ol type="A">{q.options.filter(Boolean).map((o, k) => <li key={k}>{o}{String(k) === q.correct ? ' ✓' : ''}</li>)}</ol>}{q.type === 'truefalse' && <p>True / False (correct: {q.correct})</p>}{q.type === 'short' && <p><em>Written answer, checked manually</em></p>}</div>)}</section>
      ) : edit.questions.map((q, i) => (
        <section className="panel mt form" key={i}>
          <div className="btn-row"><strong>Question {i + 1}</strong><Chip tone="lavender">{q.type === 'mcq' ? 'Multiple choice' : q.type === 'truefalse' ? 'True / False' : 'Written (manual)'}</Chip><button className="link-btn danger" onClick={() => setEdit({ ...edit, questions: edit.questions.filter((_, k) => k !== i) })}>Delete</button></div>
          <label>Question<textarea rows={2} value={q.text} onChange={(e) => upd(i, { text: e.target.value })} /></label>
          {q.type === 'mcq' && <div className="rows">{q.options.map((o, k) => <label key={k} className="inline-form"><input type="radio" style={{ width: 'auto' }} name={`c${i}`} checked={q.correct === String(k)} onChange={() => upd(i, { correct: String(k) })} title="Correct answer" /><input placeholder={`Option ${k + 1}`} value={o} onChange={(e) => upd(i, { options: q.options.map((x, j) => (j === k ? e.target.value : x)) })} /></label>)}<small className="muted">Select the circle next to the correct option.</small></div>}
          {q.type === 'truefalse' && <label>Correct answer<select value={q.correct} onChange={(e) => upd(i, { correct: e.target.value })}><option value="true">True</option><option value="false">False</option></select></label>}
          <label>Marks<input type="number" min="0.5" step="0.5" style={{ width: 120 }} value={q.marks} onChange={(e) => upd(i, { marks: e.target.value })} /></label>
        </section>
      ))}
      {!preview && edit.questions.length < 20 && <div className="btn-row mt">{[['mcq', 'Add multiple choice'], ['truefalse', 'Add true / false'], ['short', 'Add written question']].map(([t, l]) => <button key={t} className="btn btn--ghost btn--small" onClick={() => setEdit({ ...edit, questions: [...edit.questions, blank(t)] })}>{l}</button>)}</div>}
      <div className="btn-row mt"><button className="btn btn--ghost" onClick={() => setPreview(!preview)}>{preview ? 'Back to editing' : 'Preview quiz'}</button><button className="btn btn--ghost" onClick={() => save(false)}>Save as draft</button><button className="btn" onClick={() => save(true)}>Publish quiz</button></div>
    </div>
  );
  return (
    <div>
      <Alert type={msg?.type}>{msg?.text}</Alert>
      <div className="btn-row"><button className="btn" onClick={newQuiz}>Create quiz</button></div>
      <Loader state={list}>{!mine.length ? <Empty>No quizzes for this class yet.</Empty> : (
        <Table head={['Quiz', 'Subject', 'Sem', 'Date', 'Time', 'Duration', 'Max marks', 'Status', 'Actions']}>
          {mine.map((q) => <tr key={q._id}><td>{q.title}</td><td>{q.subject}</td><td>{q.semester}</td><td>{fmtDate(q.date)}</td><td>{q.startTime}</td><td>{q.durationMinutes} min</td><td>{q.maxMarks}</td><td><Chip tone={q.status === 'published' ? 'green' : 'lavender'}>{q.status}</Chip>{q.attemptCount > 0 && <small className="block">{q.attemptCount} attempt(s)</small>}</td>
            <td className="nowrap"><button className="link-btn" onClick={() => setView(q)}>View attempts</button> <button className="link-btn" onClick={() => open(q)}>{q.attemptCount ? 'View' : 'Edit'}</button> <button className="link-btn danger" onClick={() => del(q)}>Delete</button></td></tr>)}
        </Table>
      )}</Loader>
    </div>
  );
}
