import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { q, one, audit } from '@/lib/db';
import { route, body, HttpError, clientIp } from '@/lib/http';
import { checkPassword, startSession } from '@/lib/auth';

const schema = z.object({ username: z.string().trim().toLowerCase().min(1).max(190), password: z.string().min(1).max(128) });
let dummy;
const DUMMY = () => (dummy ||= bcrypt.hashSync('not-a-real-password', 12));

export const POST = route(async ({ req }) => {
  const d = schema.parse(await body(req));
  const ip = clientIp(req);
  const ids = [`${ip}|${d.username}`, `ip|${ip}`];
  const [a, b] = await Promise.all([
    q("SELECT COUNT(*) n FROM login_attempts WHERE ident=? AND created_at > NOW() - INTERVAL 15 MINUTE", [ids[0]]),
    q("SELECT COUNT(*) n FROM login_attempts WHERE ident=? AND created_at > NOW() - INTERVAL 15 MINUTE", [ids[1]]),
  ]);
  if (a[0].n >= 6 || b[0].n >= 30) throw new HttpError(429, 'Too many attempts. Try again in 15 minutes.');

  const u = await one('SELECT * FROM users WHERE username=? OR email=? LIMIT 1', [d.username, d.username]);
  const ok = await checkPassword(d.password, u ? u.password_hash : DUMMY());
  if (!u || !ok) {
    await q('INSERT INTO login_attempts (ident) VALUES (?),(?)', ids);
    await audit(null, 'login_failed', d.username, null, ip);
    throw new HttpError(401, 'Invalid username or password');
  }
  if (u.status === 'pending') throw new HttpError(403, 'Your account is waiting for administrator approval.', { code: 'PENDING' });
  if (u.status === 'rejected') throw new HttpError(403, 'Your registration was rejected.', { code: 'REJECTED' });
  if (u.status === 'suspended') throw new HttpError(403, 'Your account is suspended.', { code: 'SUSPENDED' });

  await startSession(u);
  await q('UPDATE users SET last_login_at=NOW() WHERE id=?', [u.id]);
  await q('DELETE FROM login_attempts WHERE ident=?', [ids[0]]);
  await audit(u.id, 'login', u.username, null, ip);
  return { ok: true, role: u.role };
}, { auth: false });
