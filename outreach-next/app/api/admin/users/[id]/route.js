import { z } from 'zod';
import crypto from 'crypto';
import { q, one, audit } from '@/lib/db';
import { route, body, HttpError, clientIp } from '@/lib/http';
import { hashPassword, dropSessionCache } from '@/lib/auth';
import { bust } from '@/lib/memo';

const lim = z.number().int().min(0).max(10_000_000).nullable().optional();
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('approve') }),
  z.object({ action: z.literal('reject') }),
  z.object({ action: z.literal('suspend') }),
  z.object({ action: z.literal('reactivate') }),
  z.object({ action: z.literal('limits'), daily_limit: lim, monthly_limit: lim, lifetime_limit: lim }),
  z.object({ action: z.literal('reset_password') }),
]);

async function target(id, me) {
  const t = await one('SELECT id,username,role,status FROM users WHERE id=?', [Number(id)]);
  if (!t) throw new HttpError(404, 'User not found');
  if (t.role === 'superadmin' && t.id !== me.id) throw new HttpError(403, 'Cannot modify another superadmin');
  return t;
}

export const PATCH = route(async ({ req, user, params }) => {
  const d = schema.parse(await body(req));
  const t = await target(params.id, user);
  const ip = clientIp(req);
  if (t.id === user.id && ['reject', 'suspend'].includes(d.action)) throw new HttpError(400, 'You cannot disable yourself');
  let extra = {};
  switch (d.action) {
    case 'approve':
      await q("UPDATE users SET status='approved', approved_at=NOW(), approved_by=? WHERE id=?", [user.id, t.id]); break;
    case 'reject':
      await q("UPDATE users SET status='rejected', token_version=token_version+1 WHERE id=?", [t.id]); break;
    case 'suspend':
      await q("UPDATE users SET status='suspended', token_version=token_version+1 WHERE id=?", [t.id]);
      await q("UPDATE campaigns SET status='paused', pause_reason='Account suspended' WHERE user_id=? AND status='running'", [t.id]); break;
    case 'reactivate':
      await q("UPDATE users SET status='approved' WHERE id=?", [t.id]); break;
    case 'limits':
      await q('UPDATE users SET daily_limit=?, monthly_limit=?, lifetime_limit=? WHERE id=?', [d.daily_limit ?? null, d.monthly_limit ?? null, d.lifetime_limit ?? null, t.id]); break;
    case 'reset_password': {
      const temp = crypto.randomBytes(9).toString('base64url') + 'a1';
      await q('UPDATE users SET password_hash=?, token_version=token_version+1 WHERE id=?', [await hashPassword(temp), t.id]);
      extra = { temp_password: temp };
      break;
    }
  }
  globalThis.__adminStats = null;
  dropSessionCache();
  bust(t.id);
  await audit(user.id, `admin_${d.action}`, t.username, d.action === 'limits' ? JSON.stringify({ d: d.daily_limit, m: d.monthly_limit, l: d.lifetime_limit }) : null, ip);
  return { ok: true, ...extra };
}, { auth: 'admin' });

export const DELETE = route(async ({ req, user, params }) => {
  const t = await target(params.id, user);
  if (t.role === 'superadmin') throw new HttpError(400, 'Cannot delete superadmin');
  await q('DELETE FROM users WHERE id=?', [t.id]);
  globalThis.__adminStats = null;
  dropSessionCache();
  await audit(user.id, 'admin_delete_user', t.username, null, clientIp(req));
  return { ok: true };
}, { auth: 'admin' });
