import { bust } from '@/lib/memo';
import { dropResumeCache } from '@/lib/resumeCache';
import { q, one } from '@/lib/db';
import { route, body, HttpError } from '@/lib/http';
import { tplSchema, TPL_COLS, tplValues } from '@/lib/tplSchema';

export const PUT = route(async ({ req, user, params }) => {
  bust(user.id);
  const d = tplSchema.parse(await body(req));
  if (d.max_delay_sec < d.min_delay_sec) throw new HttpError(400, 'Max delay must be ≥ min delay');
  const r = await q(`UPDATE templates SET ${TPL_COLS.map((c) => `${c}=?`).join(',')} WHERE id=? AND user_id=?`, [...tplValues(d), Number(params.id), user.id]);
  if (!r.affectedRows) throw new HttpError(404, 'Not found');
  return { ok: true };
});

export const DELETE = route(async ({ user, params }) => {
  bust(user.id);
  const t = await one('SELECT id,is_active FROM templates WHERE id=? AND user_id=?', [Number(params.id), user.id]);
  if (!t) throw new HttpError(404, 'Not found');
  const n = await one('SELECT COUNT(*) n FROM templates WHERE user_id=?', [user.id]);
  if (n.n <= 1) throw new HttpError(400, 'Keep at least one template');
  await q('DELETE FROM resumes WHERE template_id=?', [t.id]);
  dropResumeCache(t.id);
  await q('DELETE FROM templates WHERE id=?', [t.id]);
  if (t.is_active) await q('UPDATE templates SET is_active=1 WHERE user_id=? ORDER BY id LIMIT 1', [user.id]);
  return { ok: true };
});
