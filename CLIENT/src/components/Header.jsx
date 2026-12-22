import { NavLink, Link } from 'react-router-dom';
import { FiUser, FiLogOut } from 'react-icons/fi';
import { navLinks } from '../config/site';
import { useAuth, homeFor } from '../context/AuthContext';
import Notification from './Notification';

export default function Header() {
  const { user, logout } = useAuth();
  const own = user && (user.role === 'student' ? '/profile' : homeFor(user));
  return (
    <header className="header">
      <Link to="/" className="header__brand">ITM LMS</Link>
      <nav className="header__nav" aria-label="Main">
        {navLinks.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => 'header__link' + (isActive ? ' is-active' : '')}>{l.label}</NavLink>
        ))}
      </nav>
      <div className="header__user">
        {user && <Notification />}
        {user && user.role !== 'student' && <Link to={homeFor(user)} className="header__link header__admin">{user.role === 'admin' ? 'Admin Panel' : user.mode === 'designation' ? 'My Panel' : 'Faculty Dashboard'}</Link>}
        {user ? (
          <>
            <Link to={own} className="header__profile">
              <span className="avatar"><FiUser /></span>
              <span className="header__name">{user.name}{user.enrollmentNo ? ` ${user.enrollmentNo}` : user.mode === 'id' && user.employeeId ? ` ${user.employeeId}` : ''}</span>
            </Link>
            <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out"><FiLogOut /></button>
          </>
        ) : (
          <Link to="/login" className="header__profile"><span className="avatar"><FiUser /></span><span className="header__name">Sign in</span></Link>
        )}
      </div>
    </header>
  );
}
