import { one } from '@/lib/db';
import { route, HttpError } from '@/lib/http';

export const GET = route(async ({ user, params }) => {
  const j = await one(
    `SELECT j.*,u.username,c.name campaign FROM email_jobs j JOIN users u ON u.id=j.user_id JOIN campaigns c ON c.id=j.campaign_id
      WHERE j.id=? AND (j.user_id=? OR ?)`, [Number(params.id), user.id, user.role === 'superadmin' ? 1 : 0]);
  if (!j) throw new HttpError(404, 'Not found');
  return { email: j };
});
