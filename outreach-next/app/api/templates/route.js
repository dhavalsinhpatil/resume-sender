import { bust } from '@/lib/memo';
import { q, one } from '@/lib/db';
import { route, body, HttpError } from '@/lib/http';
import { tplSchema, TPL_COLS, tplValues } from '@/lib/tplSchema';

const DEFAULT_BODY = 'Hi,\n\nI am reaching out about roles you may currently be hiring for.\n\nMy resume is attached. If there is a fit, I would welcome the chance to talk.\n\nBest regards,\nYour Name';

export const GET = route(async ({ user }) => {
  let rows = await q('SELECT * FROM templates WHERE user_id=? ORDER BY id', [user.id]);
  if (!rows.length) {
    await q('INSERT INTO templates (user_id,name,subject,body,is_active) VALUES (?,?,?,?,1)', [user.id, 'My Template', 'Application – your name', DEFAULT_BODY]);
    rows = await q('SELECT * FROM templates WHERE user_id=? ORDER BY id', [user.id]);
  } else if (!rows.some((r) => r.is_active)) {
    await q('UPDATE templates SET is_active=1 WHERE id=?', [rows[0].id]);
    rows[0].is_active = 1;
  }
  return { templates: rows };
});

export const POST = route(async ({ req, user }) => {
  bust(user.id);
  const d = tplSchema.parse(await body(req));
  const n = await one('SELECT COUNT(*) n FROM templates WHERE user_id=?', [user.id]);
  if (n.n >= 50) throw new HttpError(400, 'Template limit reached');
  if (d.max_delay_sec < d.min_delay_sec) throw new HttpError(400, 'Max delay must be ≥ min delay');
  const r = await q(`INSERT INTO templates (user_id,${TPL_COLS.join(',')}) VALUES (?,${TPL_COLS.map(() => '?').join(',')})`, [user.id, ...tplValues(d)]);
  return { id: r.insertId };
});
