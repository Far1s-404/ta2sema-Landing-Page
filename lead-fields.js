function normalizeLead({ kind, details, phone } = {}) {
  if (!['venue','player'].includes(kind) || typeof details !== 'string' || typeof phone !== 'string') return null;
  details = details.trim().replace(/\s+/g, ' ');
  if (!/\p{L}/u.test(details) || details.length > (kind === 'venue' ? 180 : 80)) return null;
  phone = phone.replace(/[٠-٩۰-۹]/g, n => String(n.charCodeAt(0) & 15))
    .replace(/[\s().-]/g, '').replace(/^00/, '+');
  if (/^01[0125]\d{8}$/.test(phone)) phone = '+2' + phone;
  else if (/^201[0125]\d{8}$/.test(phone)) phone = '+' + phone;
  if (!/^\+[1-9]\d{7,14}$/.test(phone) || (phone.startsWith('+20') && !/^\+201[0125]\d{8}$/.test(phone))) return null;
  return { kind, details, phone };
}
if (typeof module !== 'undefined') module.exports = normalizeLead;
