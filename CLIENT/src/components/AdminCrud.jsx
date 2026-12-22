import { useEffect, useMemo, useState } from 'react';
import useFetch from '../hooks/useFetch';
import api, { errMsg } from '../services/api';
import { Alert, Loader, Empty, Table, fmtDate } from './ui';

const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
const set = (o, path, v) => { const ks = path.split('.'); const out = { ...o }; let c = out; ks.forEach((k, i) => { if (i === ks.length - 1) c[k] = v; else { c[k] = { ...(c[k] || {}) }; c = c[k]; } }); return out; };
const toInput = (type, v) => { if (v == null) return ''; if (type === 'date') return new Date(v).toISOString().slice(0, 10); if (type === 'datetime-local') { const d = new Date(v); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); } return v; };

// Generic list + create/edit form used by most Admin Panel tabs.
export default function AdminCrud({ title, endpoint, fields, columns, fixed = {}, listQuery = '', deleteLabel = 'Delete', help, rowActions }) {
  const list = useFetch(`${endpoint}${listQuery ? `?${listQuery}` : ''}`);
  const refFields = fields.filter((f) => f.type === 'ref');
  const [opts, setOpts] = useState({});
  const [editing, setEditing] = useState(null);
  const initial = useMemo(() => fields.reduce((o, f) => set(o, f.name, f.default ?? (f.type === 'rows' ? [] : f.type === 'checkbox' ? true : '')), {}), [fields]);
  const [form, setForm] = useState(initial);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const hasFile = fields.some((f) => f.type === 'file');

  useEffect(() => {
    refFields.forEach((f) => api.get(f.optionsUrl).then((r) => setOpts((o) => ({ ...o, [f.name]: r.data.map((x) => ({ value: x._id, label: f.optLabel(x) })) }))).catch(() => {}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startEdit = (doc) => {
    let v = {};
    fields.forEach((f) => { if (f.type === 'file' || f.type === 'password') return; let x = get(doc, f.name); if (x && typeof x === 'object' && x._id && f.type === 'ref') x = x._id; v = set(v, f.name, f.type === 'rows' ? (x || []).map((r) => ({ ...r })) : toInput(f.type, x)); });
    setEditing(doc._id); setForm({ ...initial, ...v }); setMsg(null); window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const reset = () => { setEditing(null); setForm(initial); };

  const submit = async (e) => {
    e.preventDefault(); setMsg(null); setBusy(true);
    try {
      const values = { ...fixed };
      let out = values;
      fields.forEach((f) => {
        let v = get(form, f.name);
        if (f.type === 'password' && !v) return;
        if (f.type === 'file') return;
        if (f.type === 'number') v = v === '' ? undefined : Number(v);
        if (f.type === 'rows') v = v.map((r) => Object.fromEntries(Object.entries(r).map(([k, x]) => [k, f.rowFields.find((rf) => rf.name === k)?.type === 'number' ? (x === '' ? undefined : Number(x)) : x])));
        out = set(out, f.name, v);
      });
      let body = out;
      if (hasFile) {
        body = new FormData();
        Object.entries(out).forEach(([k, v]) => { if (v !== undefined && v !== '') body.append(k, typeof v === 'object' ? JSON.stringify(v) : v); });
        const file = form.__file; if (file) body.append('file', file);
      }
      if (editing) await api.put(`${endpoint}/${editing}`, body); else await api.post(endpoint, body);
      setMsg({ type: 'success', text: editing ? 'Saved.' : 'Added.' });
      reset(); e.target.reset?.(); list.reload();
    } catch (e2) { setMsg({ type: 'error', text: errMsg(e2) }); } finally { setBusy(false); }
  };

  const remove = async (doc) => {
    if (!window.confirm(`${deleteLabel} this item?`)) return;
    try { await api.delete(`${endpoint}/${doc._id}`); list.reload(); } catch (e) { setMsg({ type: 'error', text: errMsg(e) }); }
  };

  const input = (f) => {
    const v = get(form, f.name) ?? '';
    const on = (e) => setForm(set(form, f.name, f.type === 'checkbox' ? e.target.checked : e.target.value));
    if (f.type === 'select') return <select value={v} onChange={on} required={f.required}><option value="">Select…</option>{f.options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}</select>;
    if (f.type === 'ref') return <select value={v} onChange={on} required={f.required}><option value="">Select…</option>{(opts[f.name] || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
    if (f.type === 'textarea') return <textarea rows={3} value={v} onChange={on} required={f.required} />;
    if (f.type === 'checkbox') return <input type="checkbox" checked={!!v} onChange={on} />;
    if (f.type === 'file') return <input type="file" onChange={(e) => setForm({ ...form, __file: e.target.files[0] })} />;
    if (f.type === 'rows') return (
      <div className="rows">
        {v.map((row, i) => (
          <div className="rows__row" key={i}>
            {f.rowFields.map((rf) => <input key={rf.name} placeholder={rf.label} title={rf.label} type={rf.type || 'text'} step={rf.type === 'number' ? 'any' : undefined} value={row[rf.name] ?? ''} onChange={(e) => setForm(set(form, f.name, v.map((r, j) => (j === i ? { ...r, [rf.name]: e.target.value } : r))))} />)}
            <button type="button" className="link-btn" onClick={() => setForm(set(form, f.name, v.filter((_, j) => j !== i)))}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn btn--ghost btn--small" onClick={() => setForm(set(form, f.name, [...v, {}]))}>Add {f.rowLabel || 'row'}</button>
      </div>
    );
    return <input type={f.type || 'text'} step={f.type === 'number' ? 'any' : undefined} value={v} onChange={on} required={f.required && !(f.type === 'password' && editing)} minLength={f.type === 'password' ? 8 : undefined} autoComplete={f.type === 'password' ? 'new-password' : undefined} />;
  };

  return (
    <div>
      {help && <p className="muted">{help}</p>}
      <form className="panel form form--grid" onSubmit={submit}>
        <h2 className="full">{editing ? `Edit ${title}` : `Add ${title}`}</h2>
        <div className="full"><Alert type={msg?.type}>{msg?.text}</Alert></div>
        {fields.map((f) => (
          <label key={f.name} className={f.type === 'rows' || f.type === 'textarea' ? 'full' : f.type === 'checkbox' ? 'check' : ''}>
            {f.label}{f.required ? ' *' : ''}{f.type === 'password' && editing ? ' (leave blank to keep)' : ''}{input(f)}
          </label>
        ))}
        <div className="full btn-row"><button className="btn" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add'}</button>{editing && <button type="button" className="btn btn--ghost" onClick={reset}>Cancel</button>}</div>
      </form>
      <h2 className="section-title mt">{title} list</h2>
      <Loader state={list}>
        {!list.data?.length ? <Empty>Nothing here yet.</Empty> : (
          <Table head={[...columns.map((c) => c.label), 'Actions']}>
            {list.data.map((d) => (
              <tr key={d._id}>{columns.map((c) => <td key={c.label}>{c.render ? c.render(d) : c.date ? fmtDate(get(d, c.key)) : String(get(d, c.key) ?? '-')}</td>)}
                <td className="nowrap">{rowActions?.(d)} <button className="link-btn" onClick={() => startEdit(d)}>Edit</button> <button className="link-btn danger" onClick={() => remove(d)}>{deleteLabel}</button></td></tr>
            ))}
          </Table>
        )}
      </Loader>
    </div>
  );
}
