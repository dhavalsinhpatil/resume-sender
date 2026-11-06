const EMAIL_RE = /[a-z0-9._%+\-]+@[a-z0-9\-]+(?:\.[a-z0-9\-]+)*\.[a-z]{2,}/gi;
export const FREE_DOMAINS = new Set([
  'gmail.com','yahoo.com','yahoo.in','hotmail.com','outlook.com','live.com','rediffmail.com','icloud.com','protonmail.com','aol.com','msn.com',
]);

export const isEmail = (s) => /^[a-z0-9._%+\-]+@[a-z0-9\-]+(?:\.[a-z0-9\-]+)*\.[a-z]{2,}$/i.test(s) && s.length <= 190;

/** Pull every email out of free text / CSV, lowercase + dedupe. */
export function extractEmails(text) {
  const found = String(text || '').match(EMAIL_RE) || [];
  const seen = new Set();
  const out = [];
  for (const raw of found) {
    const e = raw.toLowerCase();
    if (e.length > 190 || seen.has(e)) continue;
    seen.add(e);
    out.push(e);
  }
  return { emails: out, rawCount: found.length };
}

const ROLE = new Set(['hr','hrteam','people','talent','recruiting','recruitment','recruiter','hiring','careers','career','jobs','job','apply','resume','cv','admin','office','info','contact','hello','team','sales','marketing','support','help','noreply','mail','accounts','finance','legal']);

export function firstName(email) {
  const local = String(email).split('@')[0].toLowerCase();
  if (ROLE.has(local.replace(/[^a-z]/g, ''))) return null;
  const tokens = local.split(/[.\-_+]+/).map((t) => t.replace(/[^a-z]/g, '')).filter(Boolean);
  if (!tokens.length || ROLE.has(tokens[0])) return null;
  let c = tokens[0];
  if (c.length < 2) c = tokens[1] || '';
  if (!c || c.length < 2 || c.length > 14 || ROLE.has(c)) return null;
  return c[0].toUpperCase() + c.slice(1);
}

export function companyFromEmail(email) {
  const d = String(email).split('@')[1] || '';
  if (!d || FREE_DOMAINS.has(d)) return '';
  const base = d.split('.')[0];
  return base ? base[0].toUpperCase() + base.slice(1) : '';
}

/** Replace {{firstName}} {{company}} and personalise a leading "Hi,". */
export function personalize(text, email) {
  const name = firstName(email) || 'there';
  return String(text || '')
    .replace(/\{\{\s*(first[_ ]?name|name)\s*\}\}/gi, name)
    .replace(/\{\{\s*company\s*\}\}/gi, companyFromEmail(email) || 'your company')
    .replace(/^(\s*)(hi|hello|hey|dear)\s*,/i, (m, lead, w) => `${lead}${w[0].toUpperCase()}${w.slice(1).toLowerCase()} ${name},`);
}
