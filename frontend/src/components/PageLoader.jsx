import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

const LOADER_DURATION_MS = 2000;
const FADE_OUT_MS = 350;
const ENABLE_ON_ROUTE_CHANGE = true;

export default function PageLoader() {
  const location = useLocation();
  const first = useRef(true);
  const timers = useRef([]);
  const [state, setState] = useState({ visible: true, fading: false });

  useEffect(() => {
    if (!ENABLE_ON_ROUTE_CHANGE && !first.current) return;
    first.current = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 0 : LOADER_DURATION_MS;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setState({ visible: true, fading: false });
    document.body.style.overflow = 'hidden';
    const fade = window.setTimeout(() => {
      setState((s) => ({ ...s, fading: true }));
      const done = window.setTimeout(() => {
        setState((s) => ({ ...s, visible: false, fading: false }));
        document.body.style.overflow = '';
      }, reduced ? 0 : FADE_OUT_MS);
      timers.current.push(done);
    }, duration);
    timers.current.push(fade);
    return () => {
      timers.current.forEach(clearTimeout);
      document.body.style.overflow = '';
    };
  }, [location.pathname]);

  if (!state.visible) return null;
  return (
    <div className={`page-loader ${state.fading ? 'fade-out' : ''}`} role="status" aria-live="polite" aria-label="Loading Planet Salvages">
      <div className="page-loader-center">
        <svg className="page-loader-logo" viewBox="0 0 260 62" width="260" height="62" role="img" aria-label="Planet Salvages">
          <g fill="none" stroke="#ffffff" strokeWidth="2.2" strokeLinejoin="round">
            <path d="M31 5l21 8v15c0 13-8 21-21 27C18 49 10 41 10 28V13l21-8z"/>
            <path d="M19 34l7-12h12l7 12v11H19V34zm8-12l-4 12h20l-4-12M22 45h20"/>
            <circle cx="25" cy="38" r="1.5" fill="#ffffff" stroke="none"/><circle cx="38" cy="38" r="1.5" fill="#ffffff" stroke="none"/>
          </g>
          <text x="58" y="36" fill="#ffffff" fontFamily="Segoe UI, Arial, sans-serif" fontSize="25" fontWeight="800">Planet Salvages</text>
        </svg>
      </div>
    </div>
  );
}
