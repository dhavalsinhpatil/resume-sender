import { q, one } from '@/lib/db';
import { route, page } from '@/lib/http';
import { jobFilters, LIST_SQL } from '@/lib/jobsQuery';

export const GET = route(async ({ req }) => {
  const sp = new URL(req.url).searchParams;
  const { limit, offset } = page(sp, 25, 100);
  const f = jobFilters(sp, null);
  const [rows, total] = await Promise.all([
    q(`${LIST_SQL} ${f.sql} ORDER BY j.id DESC LIMIT ? OFFSET ?`, [...f.args, limit, offset]),
    one(`SELECT COUNT(*) n FROM email_jobs j ${f.sql}`, f.args),
  ]);
  return { rows, total: total.n };
}, { auth: 'admin' });
