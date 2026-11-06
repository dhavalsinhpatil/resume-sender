import { bust } from '@/lib/memo';
import { z } from 'zod';
import { q, one } from '@/lib/db';
import { isDemo } from '@/lib/demo';
import { route, body, HttpError } from '@/lib/http';
import { encrypt } from '@/lib/crypto';
import { verifySender } from '@/lib/mailer';

export const GET = route(async ({ user }) => ({
  demo: isDemo(user),
  senders: await q('SELECT id,email,display_name,is_active,created_at FROM sender_accounts WHERE user_id=? ORDER BY id', [user.id]),
}));

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(190),
  display_name: z.string().trim().max(120).default(''),
  app_password: z.string().transform((s) => s.replace(/\s+/g, '')).pipe(z.string().min(8, 'App password looks too short').max(64)),
});

export const POST = route(async ({ req, user }) => {
  if (isDemo(user)) throw new HttpError(403, 'Gmail is not needed in the demo — emails are never really sent.');
  bust(user.id);
  const d = schema.parse(await body(req));
  const n = await one('SELECT COUNT(*) n FROM sender_accounts WHERE user_id=?', [user.id]);
  if (n.n >= 3) throw new HttpError(400, 'Max 3 sender accounts');
  try {
    await verifySender(d.email, d.app_password);
  } catch (e) {
    throw new HttpError(400, 'Gmail rejected this login. Use a Google App Password (2-step verification must be on).');
  }
  try {
    await q('INSERT INTO sender_accounts (user_id,email,display_name,app_password) VALUES (?,?,?,?)', [user.id, d.email, d.display_name, encrypt(d.app_password)]);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Sender already added');
    throw e;
  }
  return { ok: true };
});
