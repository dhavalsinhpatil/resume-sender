import { z } from 'zod';
import { q, audit } from '@/lib/db';
import { route, body, HttpError, clientIp } from '@/lib/http';
import { cfg } from '@/lib/config';
import { hashPassword, passwordProblem } from '@/lib/auth';

const schema = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/, 'Username: 3-30 letters, numbers or _'),
  email: z.string().trim().toLowerCase().email('Valid email required').max(190),
  full_name: z.string().trim().min(2, 'Enter your name').max(120),
  password: z.string(),
});

export const POST = route(async ({ req }) => {
  if (cfg('signup_open') === 'false') throw new HttpError(403, 'Sign-ups are currently closed.');
  const d = schema.parse(await body(req));
  const bad = passwordProblem(d.password);
  if (bad) throw new HttpError(400, bad);
  const ip = clientIp(req);
  const recent = await q("SELECT COUNT(*) n FROM login_attempts WHERE ident=? AND created_at > NOW() - INTERVAL 1 HOUR", [`signup|${ip}`]);
  if (recent[0].n >= 5) throw new HttpError(429, 'Too many sign-ups from this network. Try later.');
  try {
    await q('INSERT INTO users (username,email,full_name,password_hash) VALUES (?,?,?,?)', [
      d.username, d.email, d.full_name, await hashPassword(d.password),
    ]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Username or email already registered');
    throw e;
  }
  await q('INSERT INTO login_attempts (ident) VALUES (?)', [`signup|${ip}`]);
  await audit(null, 'signup', d.username, null, ip);
  return { ok: true, message: 'Account created. Wait for the administrator to approve it.' };
}, { auth: false });
