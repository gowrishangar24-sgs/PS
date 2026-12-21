import { Link, useNavigate } from 'react-router-dom';

export default function NotFoundPage({ title, message, code = '404' }) {
  const navigate = useNavigate();
  return (
    <main className="not-found-page">
      <section className="not-found-card">
        <div className="not-found-accent" />
        <div className="not-found-code">{code}</div>
        <svg className="not-found-car" viewBox="0 0 180 90" role="img" aria-label="Vehicle route">
          <path d="M18 70h144M30 70l18-25h78l24 25" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="M58 45l12-16h42l14 16" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round"/>
          <circle cx="55" cy="70" r="9" fill="#f6f9fd" stroke="currentColor" strokeWidth="5"/>
          <circle cx="126" cy="70" r="9" fill="#f6f9fd" stroke="currentColor" strokeWidth="5"/>
        </svg>
        <h1>{title || 'Page not found'}</h1>
        <p>{message || 'The page you are looking for does not exist or may have moved.'}</p>
        <div className="not-found-actions">
          <Link className="btn btn-ps" to="/">Back to Home</Link>
          <Link className="btn btn-outline-primary" to="/vehicles">Browse Live Vehicles</Link>
          <button className="btn btn-light" type="button" onClick={() => navigate(-1)}>Go Back</button>
        </div>
        <nav className="not-found-links" aria-label="Quick links">
          <Link to="/#about">About</Link><Link to="/#services">Services</Link><Link to="/#bank">Bank Details</Link><Link to="/#contact">Contact</Link>
        </nav>
      </section>
    </main>
  );
}
