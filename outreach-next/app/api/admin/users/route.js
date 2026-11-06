import { q } from '@/lib/db';
import { route } from '@/lib/http';

export const GET = route(async () => ({
  users: await q('SELECT id,username,email,full_name,role,status,daily_limit,monthly_limit,lifetime_limit,last_login_at,created_at FROM users ORDER BY id DESC LIMIT 1000'),
}), { auth: 'admin' });
