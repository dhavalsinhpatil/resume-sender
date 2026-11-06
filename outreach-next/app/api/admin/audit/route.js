import { q } from '@/lib/db';
import { route } from '@/lib/http';

export const GET = route(async () => ({
  rows: await q('SELECT a.id,a.action,a.target,a.detail,a.ip,a.created_at,u.username actor FROM audit_log a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.id DESC LIMIT 300'),
}), { auth: 'admin' });
