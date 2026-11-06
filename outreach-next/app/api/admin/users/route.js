import { z } from 'zod';
import { q, audit } from '@/lib/db';
import { route, body, HttpError, clientIp } from '@/lib/http';
import { hashPassword, passwordProblem } from '@/lib/auth';

export const GET = route(async () => ({
  users: await q('SELECT id,username,email,full_name,role,status,daily_limit,monthly_limit,lifetime_limit,last_login_at,created_at FROM users ORDER BY id DESC LIMIT 1000'),
}), { auth: 'admin' });

const lim = z.union([z.number().int().min(0).max(10_000_000), z.null()]).optional();
const schema = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9_]{3,30}$/, 'Username: 3-30 letters, numbers or _'),
  password: z.string(),
  full_name: z.string().trim().max(120).optional().default(''),
  email: z.union([z.string().trim().toLowerCase().email('Enter a valid email').max(190), z.literal('')]).optional().default(''),
  daily_limit: lim, monthly_limit: lim, lifetime_limit: lim,
});

/** Superadmin creates an account directly: approved immediately, no sign-up request needed. */
export const POST = route(async ({ req, user }) => {
  const d = schema.parse(await body(req));
  const bad = passwordProblem(d.password);
  if (bad) throw new HttpError(400, bad);
  const email = d.email || `${d.username}@users.invalid`;
  try {
    const r = await q(
      "INSERT INTO users (username,email,full_name,password_hash,role,status,approved_at,approved_by,daily_limit,monthly_limit,lifetime_limit) VALUES (?,?,?,?, 'user','approved',NOW(),?,?,?,?)",
      [d.username, email, d.full_name || d.username, await hashPassword(d.password), user.id, d.daily_limit ?? null, d.monthly_limit ?? null, d.lifetime_limit ?? null]
    );
    globalThis.__adminStats = null;
    await audit(user.id, 'admin_create_user', d.username, null, clientIp(req));
    return { ok: true, id: r.insertId, username: d.username };
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'That username or email is already taken.');
    throw e;
  }
}, { auth: 'admin' });
