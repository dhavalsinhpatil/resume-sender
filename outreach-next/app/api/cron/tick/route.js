import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { tick } from '@/lib/worker';
import { ensureReady } from '@/lib/db';
import { cfg } from '@/lib/config';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req) {
  const key = new URL(req.url).searchParams.get('key') || '';
  try { await ensureReady(); } catch { return NextResponse.json({ error: 'Not ready' }, { status: 503 }); }
  const want = cfg('cron_secret') || '';
  const a = crypto.createHash('sha256').update(key).digest();
  const b = crypto.createHash('sha256').update(want).digest();
  if (!want || !crypto.timingSafeEqual(a, b)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  try {
    return NextResponse.json({ ok: true, ...(await tick()) });
  } catch (e) {
    console.error('cron tick', e.message);
    return NextResponse.json({ error: 'tick failed' }, { status: 500 });
  }
}
