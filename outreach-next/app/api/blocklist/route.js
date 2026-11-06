import { z } from 'zod';
import { q } from '@/lib/db';
import { route, body } from '@/lib/http';

export const GET = route(async ({ user }) => ({
  items: await q('SELECT id,value FROM blocklist WHERE user_id=? ORDER BY value LIMIT 2000', [user.id]),
}));

export const POST = route(async ({ req, user }) => {
  const { values } = z.object({ values: z.string().max(100000) }).parse(await body(req));
  const list = [...new Set(values.toLowerCase().split(/[\s,;]+/).map((s) => s.trim()).filter((s) => /^[a-z0-9._%+\-@]+\.[a-z]{2,}$|^[a-z0-9._%+\-]+@[a-z0-9.\-]+$/.test(s)))].slice(0, 2000);
  if (list.length) await q('INSERT IGNORE INTO blocklist (user_id,value) VALUES ?', [list.map((v) => [user.id, v])]);
  return { added: list.length };
});

export const DELETE = route(async ({ req, user }) => {
  const id = Number(new URL(req.url).searchParams.get('id'));
  await q('DELETE FROM blocklist WHERE id=? AND user_id=?', [id, user.id]);
  return { ok: true };
});
