import { z } from 'zod';
import { q, one } from '@/lib/db';
import { route, body, HttpError, page } from '@/lib/http';
import { ownCampaign } from '@/lib/campaignLib';

export const GET = route(async ({ req, user, params }) => {
  const c = await ownCampaign(user, params.id);
  const sp = new URL(req.url).searchParams;
  const { limit, offset } = page(sp, 20, 100);
  const status = sp.get('status');
  const where = ['campaign_id=?'];
  const args = [c.id];
  if (['queued', 'sent', 'failed', 'skipped'].includes(status)) { where.push('status=?'); args.push(status); }
  const [counts, jobs] = await Promise.all([
    q('SELECT kind,status,COUNT(*) n, SUM(replied_at IS NOT NULL) replied FROM email_jobs WHERE campaign_id=? GROUP BY kind,status', [c.id]),
    q(`SELECT id,to_email,kind,status,sent_at,due_at,replied_at,error,sender_email FROM email_jobs WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT ? OFFSET ?`, [...args, limit, offset]),
  ]);
  return { campaign: c, counts, jobs };
});

const act = z.object({ action: z.enum(['start', 'pause', 'resume', 'stop']) });

export const PATCH = route(async ({ req, user, params }) => {
  const c = await ownCampaign(user, params.id);
  if (c.user_id !== user.id) throw new HttpError(403, 'Only the owner can control this campaign');
  const { action } = act.parse(await body(req));
  if (action === 'pause') {
    if (c.status !== 'running') throw new HttpError(400, 'Not running');
    await q("UPDATE campaigns SET status='paused', pause_reason='Paused by you' WHERE id=?", [c.id]);
  } else if (action === 'stop') {
    if (!['running', 'paused'].includes(c.status)) throw new HttpError(400, 'Cannot stop');
    await q("UPDATE campaigns SET status='stopped', pause_reason=NULL, next_send_at=NULL WHERE id=?", [c.id]);
    await q("UPDATE email_jobs SET status='skipped', error='Campaign stopped' WHERE campaign_id=? AND status='queued'", [c.id]);
  } else {
    if (!['draft', 'paused'].includes(c.status)) throw new HttpError(400, 'Cannot start from this state');
    const s = await one('SELECT COUNT(*) n FROM sender_accounts WHERE user_id=? AND is_active=1', [c.user_id]);
    if (!s.n) throw new HttpError(400, 'Add a Gmail sender first (Senders page).');
    if (c.attach_resume && !(await one('SELECT id FROM resumes WHERE user_id=?', [c.user_id]))) throw new HttpError(400, 'Upload a resume or disable attachment.');
    await q("UPDATE campaigns SET status='running', pause_reason=NULL, next_send_at=NOW() WHERE id=?", [c.id]);
  }
  return { ok: true };
});

export const DELETE = route(async ({ user, params }) => {
  const c = await ownCampaign(user, params.id);
  if (c.user_id !== user.id) throw new HttpError(403, 'Forbidden');
  if (c.status === 'running') throw new HttpError(400, 'Pause or stop it first');
  await q('DELETE FROM campaigns WHERE id=?', [c.id]);
  return { ok: true };
});
