import { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext';
import { errMsg } from '../services/api';
import { Alert, Tabs } from '../components/ui';

export default function Login() {
  const { user, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [kind, setKind] = useState('id');
  const [id, setId] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={user.role === 'student' && loc.state?.from ? loc.state.from : homeFor(user)} replace />;

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const u = await login(id, pw);
      if (kind === 'designation' && u.mode !== 'designation' && u.role !== 'admin') throw new Error('That is not a designation account.');
      nav(u.role === 'student' && loc.state?.from ? loc.state.from : homeFor(u), { replace: true });
    } catch (e2) { setErr(errMsg(e2)); } finally { setBusy(false); }
  };
  return (
    <div className="page page--narrow">
      <form className="panel form" onSubmit={submit}>
        <h1>Sign in</h1>
        <Tabs value={kind} onChange={(k) => { setKind(k); setErr(''); setId(''); setPw(''); }} tabs={[['id', 'Student / Faculty ID'], ['designation', 'Designation login']]} />
        <p className="muted">{kind === 'id' ? 'Students: enrollment number. Faculty: Faculty ID. Opens your own dashboard.' : 'Official designation email (HOD, Dean, HR, Accounts, Bus Incharge, Director, Proctor, WEC...). Opens your designation panel.'}</p>
        <Alert>{err}</Alert>
        <label>{kind === 'id' ? 'Enrollment no. / Faculty ID' : 'Designation email'}<input type={kind === 'id' ? 'text' : 'email'} value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" required /></label>
        <label>Password<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required /></label>
        <button className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}
