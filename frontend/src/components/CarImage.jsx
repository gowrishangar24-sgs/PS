import { useEffect, useState } from 'react';
import { imgUrl } from '../services/api';

const TINTS = [
  ['#0a2a5e', '#1e7bff'],
  ['#07172b', '#3b6fb8'],
  ['#12335f', '#6aa3e8'],
  ['#0a2342', '#2f6fd1'],
];

function hash(s = '') {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

// Styled SVG placeholder: shown whenever a vehicle has no photo or the photo fails to load.
export function CarPlaceholder({ label = '', className = '' }) {
  const [a, b] = TINTS[hash(label) % TINTS.length];
  const id = `g${hash(label)}`;
  return (
    <svg className={className} viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label || 'Vehicle photo placeholder'}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={a} />
          <stop offset="1" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="400" height="260" fill={`url(#${id})`} />
      <rect y="190" width="400" height="70" fill="#000" opacity=".25" />
      <path d="M70 180l22-60q6-16 24-16h168q18 0 26 16l24 60v26H70z" fill="#fff" opacity=".16" />
      <path d="M120 130l16-26h128l16 26z" fill="#fff" opacity=".22" />
      <circle cx="132" cy="206" r="20" fill="#06101f" opacity=".85" />
      <circle cx="268" cy="206" r="20" fill="#06101f" opacity=".85" />
      <circle cx="132" cy="206" r="8" fill="#8fb1e0" opacity=".7" />
      <circle cx="268" cy="206" r="8" fill="#8fb1e0" opacity=".7" />
    </svg>
  );
}

export default function CarImage({ src, alt = '', className = '' }) {
  const [failed, setFailed] = useState(false);
  const imageUrl = imgUrl(src);
  useEffect(() => setFailed(false), [imageUrl]);
  if (!imageUrl || failed) return <CarPlaceholder label={alt} className={className} />;
  return <img src={imageUrl} alt={alt} className={className} loading="lazy" onError={() => setFailed(true)} />;
}
