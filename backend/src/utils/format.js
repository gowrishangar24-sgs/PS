const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

const istTime = (d) =>
  new Date(d || Date.now()).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }) + ' IST';

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const maskName = (n) =>
  !n ? '' : n.trim().split(/\s+/).map((w) => w[0].toUpperCase() + '***').join(' ');

const maskReg = (reg) => {
  const raw = String(reg || '').toUpperCase().replace(/\s+/g, '');
  if (!raw) return '';
  if (raw.includes('X')) return String(reg).toUpperCase();
  const m = raw.match(/^([A-Z]{2})(\d{1,2})([A-Z]{0,3})(\d{4})$/);
  return m ? `${m[1]} ${m[2].padStart(2, '0')} XX XXXX` : String(reg).toUpperCase();
};

module.exports = { escapeHtml, inr, istTime, escapeRegex, maskName, maskReg };
