import { Link } from 'react-router-dom';

export default function HomeBrandLink({ children, className = '', onClick }) {
  const handleClick = (event) => {
    if (onClick) onClick(event);
    if (event.defaultPrevented) return;
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'smooth' }));
  };

  return (
    <Link
      to="/"
      className={`ps-home-brand-link ${className}`.trim()}
      aria-label="Go to Planet Salvage home"
      onClick={handleClick}
    >
      {children}
    </Link>
  );
}
