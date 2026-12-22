export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '-');
export const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-');
export const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

export const Page = ({ title, subtitle, children, actions }) => (
  <div className="page">
    <div className="page__head"><div><h1>{title}</h1>{subtitle && <p className="muted">{subtitle}</p>}</div>{actions && <div className="no-print">{actions}</div>}</div>
    {children}
  </div>
);
export const Alert = ({ type = 'error', children }) => (children ? <div className={`alert alert--${type}`} role="alert">{children}</div> : null);
export const Loader = ({ state, children }) => (state.loading ? <p className="muted">Loading…</p> : state.error ? <Alert>{state.error}</Alert> : children);
export const Empty = ({ children }) => <p className="empty">{children}</p>;
export const Chip = ({ tone = 'blue', children }) => <span className={`chip chip--${tone}`}>{children}</span>;
export const Stat = ({ label, value, tone }) => <div className={`stat${tone ? ` stat--${tone}` : ''}`}><span>{label}</span><strong>{value}</strong></div>;
export const Table = ({ head, children }) => (
  <div className="table-wrap"><table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
);
export const Tabs = ({ tabs, value, onChange }) => (
  <div className="tabs" role="tablist">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={value === k} className={value === k ? 'is-active' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>
);
export const Modal = ({ title, onClose, children }) => (
  <div className="modal" role="dialog" aria-modal="true" aria-label={title}><div className="modal__box"><div className="modal__head"><h2>{title}</h2>{onClose && <button className="icon-btn" onClick={onClose} aria-label="Close">×</button>}</div>{children}</div></div>
);
