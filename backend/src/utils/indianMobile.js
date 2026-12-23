function normalizeIndianMobile(value) {
  let mobile = String(value || '').trim().replace(/[\s-]/g, '');
  if (mobile.startsWith('+91')) mobile = mobile.slice(3);
  else if (/^91\d{10}$/.test(mobile)) mobile = mobile.slice(2);
  return mobile;
}

function isValidIndianMobile(value) {
  return /^[6-9]\d{9}$/.test(normalizeIndianMobile(value));
}

module.exports = { normalizeIndianMobile, isValidIndianMobile };
