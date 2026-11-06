// Resumes can be up to 10 MB. Reading one from the database for every email would be heavy,
// so the sender keeps recently used resumes in memory (2 min, max ~120 MB total).
import { one } from './db';

const g = globalThis;
g.__resumeCache = g.__resumeCache || new Map();
const TTL = 120000, MAX_BYTES = 120 * 1024 * 1024;

export const dropResumeCache = (templateId) => g.__resumeCache.delete(`t${templateId}`);

export async function getResume(templateId, userId) {
  const key = templateId ? `t${templateId}` : `u${userId}`;
  const hit = g.__resumeCache.get(key);
  if (hit && hit.exp > Date.now()) return hit.r;
  const r = await one(templateId ? 'SELECT filename,data FROM resumes WHERE template_id=?' : 'SELECT filename,data FROM resumes WHERE user_id=? ORDER BY id DESC LIMIT 1', [templateId || userId]);
  g.__resumeCache.set(key, { r, exp: Date.now() + TTL });
  let total = 0;
  for (const [k, v] of g.__resumeCache) { if (v.exp < Date.now()) g.__resumeCache.delete(k); else total += v.r?.data?.length || 0; }
  while (total > MAX_BYTES && g.__resumeCache.size > 1) { const k = g.__resumeCache.keys().next().value; total -= g.__resumeCache.get(k).r?.data?.length || 0; g.__resumeCache.delete(k); }
  return r;
}
