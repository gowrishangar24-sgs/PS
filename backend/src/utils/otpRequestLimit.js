const ApiError = require('./ApiError');

const WINDOW_MS = 60 * 60 * 1000;
const COOLDOWN_MS = 60 * 1000;
const MAX_EMAIL_REQUESTS = 3;
const MAX_IP_REQUESTS = 10;
const emailRequests = new Map();
const ipRequests = new Map();

function prune(map, now) {
  for (const [key, timestamps] of map) {
    const active = timestamps.filter((timestamp) => now - timestamp < WINDOW_MS);
    if (active.length) map.set(key, active);
    else map.delete(key);
  }
}

function rejectLimit(message, retryAfterSeconds) {
  throw new ApiError(429, message, { retryAfterSeconds });
}

function consumeOtpRequest(email, ip, now = Date.now()) {
  prune(emailRequests, now);
  prune(ipRequests, now);

  const emailHistory = emailRequests.get(email) || [];
  const lastEmailRequest = emailHistory[emailHistory.length - 1];
  if (lastEmailRequest !== undefined && now - lastEmailRequest < COOLDOWN_MS) {
    const remaining = Math.ceil((COOLDOWN_MS - (now - lastEmailRequest)) / 1000);
    rejectLimit(`Please wait ${remaining} seconds before requesting another code.`, remaining);
  }
  if (emailHistory.length >= MAX_EMAIL_REQUESTS) {
    const remaining = Math.max(1, Math.ceil((emailHistory[0] + WINDOW_MS - now) / 1000));
    rejectLimit('Too many requests. Please try again later.', remaining);
  }

  const ipHistory = ipRequests.get(ip) || [];
  if (ipHistory.length >= MAX_IP_REQUESTS) {
    const remaining = Math.max(1, Math.ceil((ipHistory[0] + WINDOW_MS - now) / 1000));
    rejectLimit('Too many requests. Please try again later.', remaining);
  }

  emailRequests.set(email, [...emailHistory, now]);
  ipRequests.set(ip, [...ipHistory, now]);
}

module.exports = { consumeOtpRequest };
