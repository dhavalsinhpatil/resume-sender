import { bust } from '@/lib/memo';
import { z } from 'zod';
import { q } from '@/lib/db';
import { isDemo } from '@/lib/demo';
import { route, body, HttpError } from '@/lib/http';

export const PATCH = route(async ({ req, user, params }) => {
  if (isDemo(user)) throw new HttpError(403, 'Gmail is not needed in the demo — emails are never really sent.');
  bust(user.id);
  const { is_active } = z.object({ is_active: z.boolean() }).parse(await body(req));
  await q('UPDATE sender_accounts SET is_active=? WHERE id=? AND user_id=?', [is_active ? 1 : 0, Number(params.id), user.id]);
  return { ok: true };
});

export const DELETE = route(async ({ user, params }) => {
  if (isDemo(user)) throw new HttpError(403, 'Gmail is not needed in the demo — emails are never really sent.');
  bust(user.id);
  await q('DELETE FROM sender_accounts WHERE id=? AND user_id=?', [Number(params.id), user.id]);
  return { ok: true };
});
