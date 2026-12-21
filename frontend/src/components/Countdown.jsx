import { useEffect, useState } from 'react';

export function useCountdown(endsAt) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const diff = Math.max(new Date(endsAt).getTime() - now, 0);
  return {
    ended: diff === 0,
    days: Math.floor(diff / 86400000),
    hours: Math.floor((diff % 86400000) / 3600000),
    minutes: Math.floor((diff % 3600000) / 60000),
    seconds: Math.floor((diff % 60000) / 1000),
  };
}

export default function Countdown({ endsAt, compact = false }) {
  const c = useCountdown(endsAt);
  if (c.ended) return <span className="fw-semibold text-muted">Auction ended</span>;
  const pad = (n) => String(n).padStart(2, '0');
  if (compact) return <span>{c.days > 0 ? `${c.days}d ` : ''}{pad(c.hours)}:{pad(c.minutes)}:{pad(c.seconds)}</span>;
  const cells = [
    [c.days, 'Days'],
    [c.hours, 'Hours'],
    [c.minutes, 'Minutes'],
    [c.seconds, 'Seconds'],
  ];
  return (
    <div className="countdown" role="timer" aria-label="Time left in auction">
      {cells.map(([n, l]) => (
        <div key={l} className="countdown-cell">
          <strong>{pad(n)}</strong>
          <span>{l}</span>
        </div>
      ))}
    </div>
  );
}
