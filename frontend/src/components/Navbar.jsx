import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { PhoneIcon } from './Icons.jsx';
import HomeBrandLink from './HomeBrandLink.jsx';

const LINKS = [
  { label: 'Home', to: '/', hash: '' },
  { label: 'About', to: '/#about', hash: '#about' },
  { label: 'Service', to: '/#services', hash: '#services' },
  { label: 'Bank Details', to: '/#bank', hash: '#bank' },
  { label: 'Contact', to: '/#contact', hash: '#contact' },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const onHome = location.pathname === '/';
  const isActive = (l) => onHome && location.hash === l.hash;
  const adminHome = user?.role === 'admin1' ? '/admin-1/dashboard' : '/admin-2/dashboard';
  const mobileAccount = user
    ? (user.role === 'user' ? { label: 'My Bids', to: '/my-bids' } : { label: 'Dashboard', to: adminHome })
    : { label: 'Login', to: '/login' };

  const go = (to) => {
    setOpen(false);
    navigate(to);
    if (to === '/' || to === '/#') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (to === '/#contact' && location.pathname === '/' && location.hash === '#contact') {
      window.requestAnimationFrame(() => {
        document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname !== '/' || location.hash !== '#contact') return undefined;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const signOut = () => {
    logout();
    setOpen(false);
    navigate('/login');
  };

  return (
    <header className="ps-navbar">
      <div className="container ps-navbar-row">
        <HomeBrandLink className="ps-brand text-decoration-none" onClick={() => setOpen(false)}>
          <span className="ps-brand-name">Planet Salvages</span>
          <span className="ps-brand-tag">Makes your money worth</span>
        </HomeBrandLink>

        <div className="ps-mobile-controls d-lg-none">
          <Link className="ps-mobile-login" to={mobileAccount.to} onClick={() => setOpen(false)}>{mobileAccount.label}</Link>
          <button className="ps-menu-toggle" type="button" aria-label="Toggle navigation" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? (
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
            ) : (
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
            )}
          </button>
        </div>

        <nav className={`ps-nav ${open ? 'open' : ''}`} aria-label="Main">
          <ul className="ps-nav-links">
            {LINKS.map((l) => (
              <li key={l.label}>
                <a
                  href={l.to}
                  className={isActive(l) ? 'active' : ''}
                  onClick={(e) => {
                    e.preventDefault();
                    go(l.to);
                  }}
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="ps-nav-actions">
            {user ? (
              <>
                {user.role === 'user'
                  ? <Link to="/my-bids" className="ps-login-link">My Bids</Link>
                  : <Link to={adminHome} className="ps-login-link">Dashboard</Link>}
                <button className="ps-login-link ps-signout" type="button" onClick={signOut}>Sign out</button>
              </>
            ) : (
              <Link to="/login" className="ps-login-link" onClick={() => setOpen(false)}>Login / Sign Up</Link>
            )}
            <a href="/#contact" className="btn btn-ps btn-pill" onClick={(e) => { e.preventDefault(); go('/#contact'); }}>
              <PhoneIcon size={15} /> Get in Touch
            </a>
          </div>
        </nav>
      </div>
      {open && (
        <nav className="ps-mobile-drawer d-lg-none" aria-label="Mobile main">
          {LINKS.map((l) => (
            <a href={l.to} key={l.label} className={isActive(l) ? 'active' : ''} onClick={(e) => { e.preventDefault(); go(l.to); }}>{l.label}</a>
          ))}
          <div className="ps-mobile-divider" />
          {user ? (
            <>
              <Link to={mobileAccount.to} onClick={() => setOpen(false)}>{mobileAccount.label}</Link>
              <button type="button" onClick={signOut}>Sign Out</button>
            </>
          ) : (
            <>
              <Link to="/login" onClick={() => setOpen(false)}>Login</Link>
              <Link to="/register" onClick={() => setOpen(false)}>Sign Up</Link>
            </>
          )}
          <a href="/#contact" className="btn btn-ps ps-mobile-contact" onClick={(e) => { e.preventDefault(); go('/#contact'); }}><PhoneIcon size={15} /> Get in Touch</a>
        </nav>
      )}
    </header>
  );
}
