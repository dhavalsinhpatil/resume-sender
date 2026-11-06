import { z } from 'zod';
import { q, one, audit } from '@/lib/db';
import { route, body, HttpError } from '@/lib/http';

export const PATCH = route(async ({ req, user, params }) => {
  const { action } = z.object({ action: z.enum(['pause', 'stop']) }).parse(await body(req));
  const c = await one('SELECT id,name,status FROM campaigns WHERE id=?', [Number(params.id)]);
  if (!c) throw new HttpError(404, 'Not found');
  if (action === 'pause') await q("UPDATE campaigns SET status='paused', pause_reason='Paused by administrator' WHERE id=? AND status='running'", [c.id]);
  else {
    await q("UPDATE campaigns SET status='stopped', pause_reason='Stopped by administrator', next_send_at=NULL WHERE id=? AND status IN ('running','paused')", [c.id]);
    await q("UPDATE email_jobs SET status='skipped', error='Stopped by administrator' WHERE campaign_id=? AND status='queued'", [c.id]);
  }
  await audit(user.id, `admin_campaign_${action}`, c.name);
  return { ok: true };
}, { auth: 'admin' });
