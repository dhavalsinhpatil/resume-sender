import { z } from 'zod';
import { q, one, audit } from '@/lib/db';
import { route, body, HttpError } from '@/lib/http';
import { isDemo } from '@/lib/demo';
import { checkPassword, hashPassword, passwordProblem, startSession, dropSessionCache } from '@/lib/auth';

const schema = z.object({ current: z.string().min(1), next: z.string() });

export const POST = route(async ({ req, user }) => {
  if (isDemo(user)) throw new HttpError(403, 'The demo account password cannot be changed.');
  const d = schema.parse(await body(req));
  const bad = passwordProblem(d.next);
  if (bad) throw new HttpError(400, bad);
  const row = await one('SELECT password_hash FROM users WHERE id=?', [user.id]);
  if (!(await checkPassword(d.current, row.password_hash))) throw new HttpError(400, 'Current password is wrong');
  await q('UPDATE users SET password_hash=?, token_version=token_version+1 WHERE id=?', [await hashPassword(d.next), user.id]);
  // other devices are signed out; keep this one
  dropSessionCache(user.id);
  await startSession({ id: user.id, token_version: user.token_version + 1 });
  await audit(user.id, 'password_change', user.username);
  return { ok: true };
});
