import { route } from '@/lib/http';
import { usage } from '@/lib/limits';
import { one } from '@/lib/db';
import { cfg } from '@/lib/config';

export const GET = route(async ({ user }) => {
  const { token_version, ...safe } = user;
  const sn = await one('SELECT COUNT(*) n FROM sender_accounts WHERE user_id=? AND is_active=1', [user.id]);
  return { user: safe, usage: await usage(user.id), gmail_cap: { per_account: Number(cfg('sender_daily_cap')) || 100, accounts: sn.n } };
});
