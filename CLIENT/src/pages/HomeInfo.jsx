import { Link } from 'react-router-dom';
import { FiMapPin, FiPhone, FiMail, FiExternalLink } from 'react-icons/fi';
import UniversityCarousel from '../components/UniversityCarousel';
import { contact, instituteBlurb } from '../config/site';

// Institution-only page (the Home link). The student dashboard is a separate page: /dashboard
export default function HomeInfo() {
  const map = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address)}`;
  return (
    <>
      <UniversityCarousel />
      <div className="page">
        <section className="panel">
          <h1>Institute of Technology &amp; Management, Gwalior</h1>
          <p className="lead"><em>Think Big... Think Beyond</em></p>
          <h2>About ITM</h2>
          <p>{instituteBlurb}</p>
        </section>
        <div className="cols mt">
          <section className="panel">
            <h2>Location &amp; address</h2>
            <p><FiMapPin /> {contact.address}</p>
            <a className="btn btn--ghost" href={map} target="_blank" rel="noopener noreferrer">View on map <FiExternalLink /></a>
          </section>
          <section className="panel">
            <h2>Helpline &amp; contact</h2>
            <p><FiPhone /> Phone: <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>{contact.phone}</a></p>
            <p><FiMail /> Admissions e-mail: <a href={`mailto:${contact.email}`}>{contact.email}</a></p>
          </section>
          <section className="panel full">
            <h2>Important information</h2>
            <ul className="plain">
              <li>Institute: Institute of Technology &amp; Management (ITM), Gwalior, Madhya Pradesh, India.</li>
              <li>Students and faculty sign in from the <Link to="/login">Sign in</Link> page, then open their dashboard.</li>
              <li>Notices are published under <Link to="/announcements">Announcements</Link> and <Link to="/activities">Activities</Link>.</li>
              <li>For anything else, write to <a href={`mailto:${contact.email}`}>{contact.email}</a> or visit the <Link to="/contact">Contact</Link> page.</li>
            </ul>
          </section>
        </div>
      </div>
    </>
  );
}
