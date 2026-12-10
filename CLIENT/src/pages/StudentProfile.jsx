import { useEffect, useState } from 'react';
import { FiUser } from 'react-icons/fi';
import useFetch from '../hooks/useFetch';
import api, { errMsg } from '../services/api';
import { Page, Loader, Alert, Empty, fmtDate } from '../components/ui';

const Row = ({ k, v }) => <div className="kv"><span>{k}</span><strong>{v || '-'}</strong></div>;
const iso = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

export default function StudentProfile() {
  const s = useFetch('/profile/me');
  const [form, setForm] = useState(null);
  const [msg, setMsg] = useState(null);
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState(null);
  const p = s.data?.profile, u = s.data?.user;

  useEffect(() => {
    if (p) setForm({ phone: p.phone || '', gender: p.gender || '', dob: iso(p.dob), address: p.address || '', guardian: { name: '', relation: '', phone: '', ...p.guardian }, emergencyContact: { name: '', phone: '', ...p.emergencyContact } });
  }, [p]);

  const save = async (e) => {
    e.preventDefault(); setMsg(null);
    try { await api.patch('/profile/me', form); setMsg({ type: 'success', text: 'Profile updated.' }); s.reload(); } catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); }
  };
  const photo = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    const fd = new FormData(); fd.append('file', file);
    try { await api.post('/profile/me/photo', fd); setMsg({ type: 'success', text: 'Photo updated.' }); s.reload(); } catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); }
  };
  const changePw = async (e) => {
    e.preventDefault(); setPwMsg(null);
    try { await api.put('/auth/password', pw); setPwMsg({ type: 'success', text: 'Password changed.' }); setPw({ currentPassword: '', newPassword: '' }); } catch (e2) { setPwMsg({ type: 'error', text: errMsg(e2) }); }
  };
  const set = (path) => (e) => { const [a, b] = path.split('.'); setForm(b ? { ...form, [a]: { ...form[a], [b]: e.target.value } } : { ...form, [a]: e.target.value }); };

  return (
    <Page title="Student Profile">
      <Loader state={s}>
        {!p ? <Empty>Your profile has not been set up yet. Please contact the administrator.</Empty> : (
          <>
            <Alert type={msg?.type}>{msg?.text}</Alert>
            <div className="cols">
              <section className="panel profile-head">
                <div className="photo">{p.photoUrl ? <img src={p.photoUrl} alt="Your profile" /> : <FiUser size={56} />}</div>
                <h2>{u.name}</h2><p className="muted">{u.enrollmentNo}</p>
                <label className="btn btn--ghost">Change photo<input type="file" accept=".jpg,.jpeg,.png,.webp" hidden onChange={photo} /></label>
              </section>
              <section className="panel"><h2>Academic information</h2><p className="muted">Only the administrator can change these.</p>
                <Row k="Enrollment no." v={p.enrollmentNo} /><Row k="University roll no." v={p.rollNo} /><Row k="Course" v={p.course} /><Row k="Branch" v={p.branch} /><Row k="Department" v={p.department} />
                <Row k="Semester" v={p.semester} /><Row k="Section" v={p.section} /><Row k="Batch" v={p.batch} /><Row k="Academic session" v={p.session} /><Row k="Email" v={u.email} />
              </section>
            </div>

            {form && (
              <form className="panel form form--grid mt" onSubmit={save}>
                <h2 className="full">Personal details</h2>
                <label>Contact number<input value={form.phone} onChange={set('phone')} /></label>
                <label>Gender<select value={form.gender} onChange={set('gender')}><option value="">-</option><option>Male</option><option>Female</option><option>Other</option></select></label>
                <label>Date of birth<input type="date" value={form.dob} onChange={set('dob')} /></label>
                <label>Residential address<input value={form.address} onChange={set('address')} /></label>
                <label>Parent / guardian name<input value={form.guardian.name} onChange={set('guardian.name')} /></label>
                <label>Relation<input value={form.guardian.relation} onChange={set('guardian.relation')} /></label>
                <label>Guardian contact<input value={form.guardian.phone} onChange={set('guardian.phone')} /></label>
                <label>Emergency contact name<input value={form.emergencyContact.name} onChange={set('emergencyContact.name')} /></label>
                <label>Emergency contact number<input value={form.emergencyContact.phone} onChange={set('emergencyContact.phone')} /></label>
                <div className="full"><button className="btn">Save changes</button> <span className="muted">Date of birth: {fmtDate(p.dob)}</span></div>
              </form>
            )}

            <form className="panel form form--grid mt" onSubmit={changePw}>
              <h2 className="full">Change password</h2><div className="full"><Alert type={pwMsg?.type}>{pwMsg?.text}</Alert></div>
              <label>Current password<input type="password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required /></label>
              <label>New password (min 8 characters)<input type="password" autoComplete="new-password" minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required /></label>
              <div className="full"><button className="btn">Change password</button></div>
            </form>
          </>
        )}
      </Loader>
    </Page>
  );
}
