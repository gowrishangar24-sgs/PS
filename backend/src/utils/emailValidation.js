const dns = require('node:dns').promises;

const TYPO_DOMAINS = {
  'gamail.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.comm': 'gmail.com',
  'gmail.commm': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotnail.com': 'hotmail.com',
};

const LOCAL_PART = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i;
const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,10}$/i;

const normalizeEmail = (value) => String(value || '').trim().toLowerCase();

function validateEmail(value) {
  const email = normalizeEmail(value);
  const parts = email.split('@');
  if (/\s/.test(email) || parts.length !== 2 || !parts[0] || !parts[1] ||
      parts[0].length > 64 || parts[1].length > 253 ||
      !LOCAL_PART.test(parts[0]) || !DOMAIN.test(parts[1])) {
    return { valid: false, email, error: 'Please enter a valid email address.' };
  }

  const suggestedDomain = TYPO_DOMAINS[parts[1]];
  if (suggestedDomain) {
    return { valid: false, email, error: `Invalid email domain. Did you mean ${suggestedDomain}?` };
  }

  return { valid: true, email, error: '' };
}

async function hasMxRecords(domain) {
  let timer;
  try {
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise((resolve, reject) => {
        timer = setTimeout(() => {
          const error = new Error('MX lookup timed out.');
          error.code = 'ETIMEOUT';
          reject(error);
        }, 4000);
      }),
    ]);
    return records.length > 0;
  } catch (error) {
    if (error.code === 'ETIMEOUT' || error.code === 'ETIMEDOUT' || error.code === 'EAI_AGAIN') return true;
    if (error.code === 'ENODATA' || error.code === 'ENOTFOUND') return false;
    const unavailable = new Error('Unable to verify this email domain right now. Please try again later.');
    unavailable.status = 503;
    throw unavailable;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { normalizeEmail, validateEmail, hasMxRecords };
