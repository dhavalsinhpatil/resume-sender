// Tiny per-process cache with in-flight de-duplication: many identical polls cost one DB round-trip.
const g = globalThis;
g.__memo = g.__memo || new Map();

export async function memo(key, ttlMs, fn) {
  const now = Date.now();
  const hit = g.__memo.get(key);
  if (hit && hit.exp > now) return hit.p;
  const p = Promise.resolve().then(fn);
  g.__memo.set(key, { exp: now + ttlMs, p });
  p.catch(() => g.__memo.delete(key));
  if (g.__memo.size > 5000) for (const k of [...g.__memo.keys()].slice(0, 1000)) g.__memo.delete(k);
  return p;
}

/** Forget everything cached for one user (call after that user changes data). */
export function bust(userId) {
  for (const k of g.__memo.keys()) if (k.startsWith(`u${userId}:`)) g.__memo.delete(k);
}
