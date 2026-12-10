import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiBell } from 'react-icons/fi';
import api from '../services/api';
import { fmtDateTime } from './ui';

export default function Notification() {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ unread: 0, items: [] });
  const ref = useRef(null);
  const load = () => api.get('/notifications').then((r) => setData(r.data)).catch(() => {});

  useEffect(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const read = async (n) => { if (!n.isRead) { await api.patch(`/notifications/${n._id}/read`).catch(() => {}); load(); } setOpen(false); };
  const readAll = async () => { await api.post('/notifications/read-all').catch(() => {}); load(); };

  return (
    <div className="notif" ref={ref}>
      <button className="icon-btn" aria-label={`Notifications, ${data.unread} unread`} aria-expanded={open} onClick={() => { setOpen(!open); if (!open) load(); }}>
        <FiBell />{data.unread > 0 && <span className="badge">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <div className="notif__panel">
          <div className="notif__head"><strong>Notifications</strong>{data.unread > 0 && <button className="link-btn" onClick={readAll}>Mark all as read</button>}</div>
          {data.items.length === 0 ? <p className="muted pad">You have no notifications.</p> : (
            <ul>{data.items.map((n) => (
              <li key={n._id} className={n.isRead ? '' : 'is-unread'}>
                <Link to={n.link || '/'} onClick={() => read(n)}><strong>{n.title}</strong>{n.message && <span>{n.message}</span>}<time>{fmtDateTime(n.createdAt)}</time></Link>
              </li>
            ))}</ul>
          )}
        </div>
      )}
    </div>
  );
}
