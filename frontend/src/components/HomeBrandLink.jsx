import { Link, useLocation } from 'react-router-dom';

export default function HomeBrandLink({ children, className = '', onClick }) {
  const location = useLocation();

  const handleClick = (event) => {
    if (onClick) onClick(event);
    if (event.defaultPrevented) return;

    if (location.pathname === '/') {
      event.preventDefault();
      window.history.replaceState(window.history.state, '', '/');
      window.scrollTo({ top: 0 });
      window.location.reload();
      return;
    }

    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  };

  return (
    <Link
      to="/"
      className={`ps-home-brand-link ${className}`.trim()}
      aria-label="Go to Planet Salvages home"
      onClick={handleClick}
    >
      {children}
    </Link>
  );
}
