import { Link } from 'react-router-dom';
import { ShieldIcon } from './Icons.jsx';
import HomeBrandLink from './HomeBrandLink.jsx';

export default function AuthShell({ title, subtitle, children, footer, variant = 'user', brand = true }) {
  return (
    <div className="ps-auth-page">
      <main className="ps-auth-main">
        <HomeBrandLink className="auth-brand text-decoration-none">
          {brand && <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="#0a3b82" strokeWidth="1.8"><path d="M16 2l10 4v8c0 7-4 12-10 16C10 26 6 21 6 14V6z"/><path d="M10 16l3-5h7l3 5v6h-2v-2H12v2h-2z"/><circle cx="13" cy="17" r="1"/><circle cx="20" cy="17" r="1"/></svg>}
          <div><span>Planet Salvages</span><small>Makes your money worth</small></div>
        </HomeBrandLink>
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="text-muted mb-4">{subtitle}</p>
          {children}
          {footer && <div className="mt-4 small text-center">{footer}</div>}
        </div>
        {variant === 'user' && <div className="auth-security"><ShieldIcon size={16} /> Verified Buyers Only • 3-Bid Fair Auction Policy</div>}
        <footer className="ps-auth-footer">
          <div><Link to="/">Home</Link><Link to="/vehicles">Live Vehicles</Link><Link to="/#about">About</Link><Link to="/#services">Services</Link><Link to="/#bank">Bank Details</Link><Link to="/#contact">Contact</Link></div>
          <span>© 2026 Planet Salvages • Coimbatore, Tamil Nadu, India</span>
        </footer>
      </main>
    </div>
  );
}
