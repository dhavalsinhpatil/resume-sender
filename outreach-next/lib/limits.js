import { one } from './db';
import { cfg } from './config';

const off = () => Number(cfg('app_tz_offset_min') || 330) * 60000;

/** Day/month boundaries in app timezone, expressed as real UTC Dates. */
export function periods(now = new Date()) {
  const o = off();
  const l = new Date(now.getTime() + o);
  const y = l.getUTCFullYear(), m = l.getUTCMonth(), d = l.getUTCDate();
  return {
    hour: l.getUTCHours(),
    dayStart: new Date(Date.UTC(y, m, d) - o),
    nextDay: new Date(Date.UTC(y, m, d + 1) - o),
    monthStart: new Date(Date.UTC(y, m, 1) - o),
    nextMonth: new Date(Date.UTC(y, m + 1, 1) - o),
  };
}

export function nextWindowStart(startHour, now = new Date()) {
  const o = off();
  const l = new Date(now.getTime() + o);
  let t = Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate(), startHour) - o;
  if (t <= now.getTime()) t += 864e5;
  return new Date(t);
}

export async function usage(userId, now = new Date()) {
  const p = periods(now);
  const r = await one(
    "SELECT COALESCE(SUM(sent_at>=?),0) AS day, COALESCE(SUM(sent_at>=?),0) AS month, COUNT(*) AS life FROM email_jobs WHERE user_id=? AND status='sent'",
    [p.dayStart, p.monthStart, userId]
  );
  return { day: Number(r.day), month: Number(r.month), life: Number(r.life) };
}

/** -> { ok:true } or { ok:false, scope, resumeAt|null, message } */
export function evaluate(user, u, now = new Date()) {
  const p = periods(now);
  if (user.lifetime_limit != null && u.life >= user.lifetime_limit)
    return { ok: false, scope: 'lifetime', resumeAt: null, message: `Lifetime limit (${user.lifetime_limit}) reached. Ask admin to raise it.` };
  if (user.monthly_limit != null && u.month >= user.monthly_limit)
    return { ok: false, scope: 'monthly', resumeAt: p.nextMonth, message: `Monthly limit (${user.monthly_limit}) reached. Resumes next month.` };
  if (user.daily_limit != null && u.day >= user.daily_limit)
    return { ok: false, scope: 'daily', resumeAt: p.nextDay, message: `Daily limit (${user.daily_limit}) reached. Resumes tomorrow.` };
  return { ok: true };
}

/** Cheap version for the sender loop: counts only the periods that actually have a limit. */
export async function usageFor(user, now = new Date()) {
  const p = periods(now);
  const r = await one(
    `SELECT COALESCE(SUM(sent_at>=?),0) AS day FROM email_jobs WHERE user_id=? AND status='sent' AND sent_at>=?`,
    [p.dayStart, user.id, p.monthStart <= p.dayStart ? p.monthStart : p.dayStart]
  );
  const out = { day: Number(r.day), month: 0, life: 0 };
  if (user.monthly_limit != null) out.month = Number((await one("SELECT COUNT(*) n FROM email_jobs WHERE user_id=? AND status='sent' AND sent_at>=?", [user.id, p.monthStart])).n);
  if (user.lifetime_limit != null) out.life = Number((await one("SELECT COUNT(*) n FROM email_jobs WHERE user_id=? AND status='sent'", [user.id])).n);
  return out;
}
