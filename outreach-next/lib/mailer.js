import nodemailer from 'nodemailer';
import { decrypt } from './crypto';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const toHtml = (text) =>
  esc(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')
    .replace(/\n/g, '<br>');

function transport(email, pass) {
  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: email, pass },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
  });
}

export async function verifySender(email, appPassword) {
  const t = transport(email, appPassword);
  try {
    await t.verify();
  } finally {
    t.close();
  }
}

const g = globalThis;
g.__smtp = g.__smtp || new Map();

// One pooled, reusable SMTP connection per Gmail account; closed after 90s idle (no handshake per email).
function cached(sender) {
  const key = `${sender.id}:${String(sender.app_password).slice(-12)}`;
  let c = g.__smtp.get(key);
  if (!c) {
    const t = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, pool: true, maxConnections: 1, maxMessages: 100, auth: { user: sender.email, pass: decrypt(sender.app_password) }, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000 });
    c = { t, timer: null, key };
    g.__smtp.set(key, c);
  }
  g.__smtp.delete(key); g.__smtp.set(key, c); // most-recently-used goes last
  while (g.__smtp.size > 300) { const [k, old] = g.__smtp.entries().next().value; clearTimeout(old.timer); try { old.t.close(); } catch {} g.__smtp.delete(k); }
  clearTimeout(c.timer);
  c.timer = setTimeout(() => { try { c.t.close(); } catch {} g.__smtp.delete(key); }, 90000);
  c.timer.unref?.();
  return c;
}

export async function sendMail({ sender, to, subject, text, resume, inReplyTo }) {
  const c = cached(sender);
  try {
    const info = await c.t.sendMail({
      from: sender.display_name ? { name: sender.display_name, address: sender.email } : sender.email,
      to,
      subject,
      text,
      html: toHtml(text),
      inReplyTo: inReplyTo || undefined,
      references: inReplyTo || undefined,
      attachments: resume ? [{ filename: resume.filename, content: resume.data, contentType: 'application/pdf' }] : [],
    });
    return info.messageId;
  } catch (e) {
    try { c.t.close(); } catch {}
    clearTimeout(c.timer);
    g.__smtp.delete(c.key); // fresh connection next time
    throw e;
  }
}

export const isAuthError = (e) =>
  e && (e.code === 'EAUTH' || e.responseCode === 535 || /Invalid login|Username and Password not accepted/i.test(e.message || ''));
