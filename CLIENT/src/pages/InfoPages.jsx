import { Link } from 'react-router-dom';
import { FiPhone, FiMail, FiMapPin } from 'react-icons/fi';
import Sidebar from '../components/Sidebar';
import useFetch from '../hooks/useFetch';
import { Loader, Empty, fmtDate } from '../components/ui';
import { contact, instituteBlurb, portals } from '../config/site';

const Shell = ({ title, children }) => (
  <div className="content-grid"><main><h2 className="section-title">{title}</h2>{children}</main><Sidebar /></div>
);

function Posts({ url, dateKey = 'publishedAt' }) {
  const s = useFetch(url);
  return (
    <Loader state={s}>
      {!s.data?.length ? <Empty>Nothing has been published yet.</Empty> : s.data.map((a) => (
        <article className="panel post" key={a._id}>
          <time>{fmtDate(a[dateKey])}</time><h3>{a.title}</h3><p>{a.summary || a.description}</p>
          {a.body && <details><summary>Read more</summary><p>{a.body}</p></details>}
        </article>
      ))}
    </Loader>
  );
}

export const AnnouncementsPage = () => (
  <Shell title="Announcements"><Posts url="/announcements?limit=50" /><h2 className="section-title mt">Blog entries</h2><Posts url="/blogs?limit=50" /></Shell>
);

export function ActivitiesPage() {
  const s = useFetch('/activities?upcoming=1&limit=50');
  return (
    <Shell title="Upcoming activities">
      <Loader state={s}>
        {!s.data?.length ? <Empty>No upcoming workshops, seminars or events.</Empty> : s.data.map((a) => (
          <article className="panel post" key={a._id}>
            <time>{fmtDate(a.startsAt)} · {a.type}{a.venue ? ` · ${a.venue}` : ''}</time><h3>{a.title}</h3>{a.description && <p>{a.description}</p>}
          </article>
        ))}
      </Loader>
    </Shell>
  );
}

export const AcademicsPage = () => (
  <Shell title="Academics">
    <p className="muted">Your academic tools in one place.</p>
    <div className="portal-grid">
      {portals.filter((p) => ['/attendance', '/classes', '/study', '/results'].includes(p.to)).map((p) => (
        <article className="portal-card" key={p.to}><span className="portal-card__icon"><p.icon /></span><h3>{p.title}</h3><p>{p.text}</p><Link to={p.to} className="btn">View more</Link></article>
      ))}
    </div>
  </Shell>
);

export const ContactPage = () => (
  <Shell title="Contact us">
    <section className="panel">
      <p><FiMapPin /> {contact.address}</p>
      <p><FiPhone /> {contact.phone}</p>
      <p><FiMail /> <a href={`mailto:${contact.email}`}>{contact.email}</a></p>
    </section>
  </Shell>
);

export const AboutPage = () => <Shell title="About ITM"><section className="panel"><p>{instituteBlurb}</p></section></Shell>;
