import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { one, ensureReady } from './db';
import { cfg } from './config';

export const COOKIE = 'sid';
const MAX_AGE = 7 * 24 * 3600;

function secret() {
  const s = cfg('auth_secret');
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET missing or shorter than 32 chars');
    return new TextEncoder().encode('dev-only-auth-secret-dev-only-auth-secret');
  }
  return new TextEncoder().encode(s);
}

export const hashPassword = (p) => bcrypt.hash(p, 12);
export const checkPassword = (p, h) => bcrypt.compare(p, h);

export function passwordProblem(p) {
  if (typeof p !== 'string' || p.length < 8) return 'Password must be at least 8 characters';
  if (p.length > 128) return 'Password too long';
  if (!/[A-Za-z]/.test(p) || !/[0-9]/.test(p)) return 'Password needs letters and numbers';
  return null;
}

export async function startSession(user) {
  const token = await new SignJWT({ uid: user.id, tv: user.token_version })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  const secure = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production';
  cookies().set(COOKIE, token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: MAX_AGE });
}

export function endSession() {
  cookies().set(COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
}

/** Returns the live user row or null. Re-checks DB each time so suspension is instant. */
const SESS_TTL = 15000;
export const dropSessionCache = (uid) => { const c = globalThis.__sessCache; if (!c) return; if (uid) c.delete(uid); else c.clear(); };

export async function getSession() {
  await ensureReady();
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    const cache = (globalThis.__sessCache ||= new Map());
    let hit = cache.get(payload.uid);
    if (!hit || Date.now() - hit.t > SESS_TTL) {
      const row = await one(
        'SELECT id,username,email,full_name,role,status,daily_limit,monthly_limit,lifetime_limit,token_version FROM users WHERE id=?',
        [payload.uid]
      );
      hit = { u: row, t: Date.now() };
      cache.set(payload.uid, hit);
      if (cache.size > 2000) cache.delete(cache.keys().next().value);
    }
    const u = hit.u;
    if (!u || u.token_version !== payload.tv || u.status !== 'approved') return null;
    return u;
  } catch {
    return null;
  }
}
