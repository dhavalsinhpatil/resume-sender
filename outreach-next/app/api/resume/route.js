import { bust } from '@/lib/memo';
import { q, qx, one } from '@/lib/db';
import { route, HttpError } from '@/lib/http';
import { dropResumeCache } from '@/lib/resumeCache';

const MAX = 10 * 1024 * 1024;

async function ownTemplate(user, id) {
  const t = await one('SELECT id FROM templates WHERE id=? AND user_id=?', [Number(id), user.id]);
  if (!t) throw new HttpError(404, 'Template not found');
  return t.id;
}

export const GET = route(async ({ req, user }) => {
  const sp = new URL(req.url).searchParams;
  const tid = await ownTemplate(user, sp.get('template'));
  if (sp.get('download')) {
    const r = await one('SELECT filename,data FROM resumes WHERE template_id=?', [tid]);
    if (!r) throw new HttpError(404, 'No resume');
    return new Response(r.data, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${r.filename.replace(/"/g, '')}"` } });
  }
  return { resume: await one('SELECT filename,size_bytes,created_at FROM resumes WHERE template_id=?', [tid]) };
});

export const POST = route(async ({ req, user }) => {
  bust(user.id);
  const form = await req.formData();
  const tid = await ownTemplate(user, form.get('template_id'));
  const f = form.get('file');
  if (!f || typeof f === 'string') throw new HttpError(400, 'Choose a PDF file');
  if (f.size > MAX) throw new HttpError(400, 'This PDF is too big. The limit is 10 MB.');
  const buf = Buffer.from(await f.arrayBuffer());
  if (buf.subarray(0, 5).toString() !== '%PDF-') throw new HttpError(400, 'File is not a PDF');
  const name = String(f.name || 'resume.pdf').replace(/[^\w.\- ]/g, '_').slice(0, 150);
  try {
    await qx(
      'INSERT INTO resumes (user_id,template_id,filename,size_bytes,data) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE filename=VALUES(filename), size_bytes=VALUES(size_bytes), data=VALUES(data), created_at=NOW()',
      [user.id, tid, name, buf.length, buf]
    );
  } catch (e) {
    if (e.code === 'ER_NET_PACKET_TOO_LARGE') {
      const lim = await one('SELECT @@max_allowed_packet AS n');
      const mb = Math.max(0.5, Math.floor((Number(lim.n) / 1048576 - 1) * 10) / 10);
      throw new HttpError(400, `This server's database accepts files up to about ${mb} MB. Please use a smaller PDF.`);
    }
    throw e;
  }
  dropResumeCache(tid);
  return { ok: true };
});

export const DELETE = route(async ({ req, user }) => {
  bust(user.id);
  const tid = await ownTemplate(user, new URL(req.url).searchParams.get('template'));
  await q('DELETE FROM resumes WHERE template_id=?', [tid]);
  dropResumeCache(tid);
  return { ok: true };
});
