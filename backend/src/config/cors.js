const env = require('./env');

const normalizeOrigin = (origin) => String(origin).trim().replace(/\/+$/, '');
const allowedOrigins = new Set([
  ...env.FRONTEND_URL.split(',').map((origin) => normalizeOrigin(origin)).filter(Boolean),
  'https://planetsalvage.vercel.app',
  'http://localhost:5173',
]);

function isAllowedOrigin(origin) {
  return !origin || allowedOrigins.has(normalizeOrigin(origin));
}

module.exports = { isAllowedOrigin };
