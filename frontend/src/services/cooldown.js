export function cooldownSecondsFromError(error) {
  if (error?.response?.status !== 429) return 0;
  const data = error.response.data || {};
  const retryAfter = Number(
    data.retryAfterSeconds ||
    data.remainingSeconds ||
    data.retryAfter ||
    error.response.headers?.['retry-after']
  );
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.ceil(retryAfter);

  const message = String(data.message || error.userMessage || error.message || '');
  const match = message.match(/(?:wait|retry(?:\s+after)?|try again in)\s+(\d+)\s*(?:seconds?|secs?|s)\b/i);
  return match ? Number(match[1]) : 0;
}
