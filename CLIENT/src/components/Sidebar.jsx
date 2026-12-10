import { Link } from 'react-router-dom';
import useFetch from '../hooks/useFetch';

const fmt = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function Block({ title, children }) {
  return (
    <section className="side-block">
      <h3>{title}</h3>
      <div className="side-block__body">{children}</div>
    </section>
  );
}

function List({ state, empty, render }) {
  if (state.loading) return <p className="muted">Loading…</p>;
  if (state.error) return <p className="muted">Could not load this section. Check that the server is running.</p>;
  if (!state.data.length) return <p className="muted">{empty}</p>;
  return <ul className="side-list">{state.data.map(render)}</ul>;
}

export default function Sidebar() {
  const ann = useFetch('/announcements?limit=3');
  const act = useFetch('/activities?limit=4');
  const blog = useFetch('/blogs?limit=3');

  return (
    <aside className="sidebar" aria-label="Latest updates">
      <Block title="Latest Announcements">
        <List state={ann} empty="No announcements yet." render={(a) => (
          <li key={a._id}>
            <time>{fmt(a.publishedAt)}</time>
            <strong>{a.title}</strong>
            <span>{a.summary}</span>
            <Link to="/announcements" className="read-more">Read more</Link>
          </li>
        )} />
      </Block>

      <Block title="Recent Activity">
        <p className="muted">No recent activity.</p>
      </Block>

      <Block title="ITM GOI - Gwalior">
        <p>Institute of Technology &amp; Management, Gwalior, Madhya Pradesh.</p>
      </Block>

      <Block title="Recent Blog Entries">
        <List state={blog} empty="No recent entries." render={(b) => (
          <li key={b._id}>
            <time>{fmt(b.publishedAt)}</time>
            <strong>{b.title}</strong>
            <span>{b.summary}</span>
            <Link to="/announcements" className="read-more">Read more</Link>
          </li>
        )} />
      </Block>

      <Block title="Activities">
        <List state={act} empty="No upcoming workshops, seminars or events." render={(a) => (
          <li key={a._id}>
            <time>{fmt(a.startsAt)} · {a.type}</time>
            <strong>{a.title}</strong>
          </li>
        )} />
      </Block>
    </aside>
  );
}
