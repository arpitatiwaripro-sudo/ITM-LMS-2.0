import { Link } from 'react-router-dom';
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaYoutube } from 'react-icons/fa';
import { FiPhone, FiMail } from 'react-icons/fi';
import logo from '../assets/itm-logo/itm-branding.png';
import { social, contact, instituteBlurb } from '../config/site';

const socials = [
  { key: 'facebook', label: 'Facebook', Icon: FaFacebookF },
  { key: 'instagram', label: 'Instagram', Icon: FaInstagram },
  { key: 'linkedin', label: 'LinkedIn', Icon: FaLinkedinIn },
  { key: 'youtube', label: 'YouTube', Icon: FaYoutube },
];

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer__grid">
        <div>
          <img className="footer__logo" src={logo} alt="ITM Gwalior" />
          <p>{instituteBlurb}</p>
        </div>
        <div>
          <h4>Quick Links</h4>
          <ul>
            <li><Link to="/about">About Us</Link></li>
            <li><Link to="/contact">Contact</Link></li>
            <li><Link to="/dashboard">Dashboard</Link></li>
            <li><Link to="/portals">Student Portals</Link></li>
            <li><Link to="/announcements">Announcements</Link></li>
          </ul>
        </div>
        <div>
          <h4>Follow Us</h4>
          <ul>
            {socials.filter((s) => social[s.key]).map(({ key, label, Icon }) => (
              <li key={key}><a className="social" href={social[key]} target="_blank" rel="noreferrer"><span><Icon /></span>{label}</a></li>
            ))}
            {!socials.some((s) => social[s.key]) && <li className="muted">Social links will appear here.</li>}
          </ul>
        </div>
        <div>
          <h4>Contact</h4>
          <p>{contact.address}</p>
          <p><FiPhone /> Phone: {contact.phone}</p>
          <p><FiMail /> E-mail: <a href={`mailto:${contact.email}`}>{contact.email}</a></p>
        </div>
      </div>
      <div className="footer__bar">Copyright © {new Date().getFullYear()} ITM University Gwalior. Design &amp; developed by ERP CELL - ITM University Gwalior</div>
    </footer>
  );
}
