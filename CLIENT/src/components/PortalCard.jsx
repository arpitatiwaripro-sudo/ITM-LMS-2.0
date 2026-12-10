import { Link } from 'react-router-dom';

export default function PortalCard({ title, text, to, icon: Icon }) {
  return (
    <article className="portal-card">
      <span className="portal-card__icon"><Icon /></span>
      <h3>{title}</h3>
      <p>{text}</p>
      <Link to={to} className="btn">View more</Link>
    </article>
  );
}
