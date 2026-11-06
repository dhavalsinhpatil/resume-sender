import { bust } from '@/lib/memo';
import { q } from '@/lib/db';
import { route } from '@/lib/http';

export const POST = route(async ({ user, params }) => {
  bust(user.id);
  await q('UPDATE templates SET is_active = (id=?) WHERE user_id=?', [Number(params.id), user.id]);
  return { ok: true };
});
