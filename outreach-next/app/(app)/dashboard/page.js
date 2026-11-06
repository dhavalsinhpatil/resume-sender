'use client';
import * as React from 'react';
import QuickSend from '@/components/QuickSend';
import { Avatar, Btn, Card, Empty, Skeleton, StatusChip } from '@/components/ui';
import { fmtDate, fmtNum, useFetch } from '@/lib/client';

function Ring({ pct, size = 92 }) {
  const r = (size - 12) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.22)" strokeWidth="9" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} style={{ transition: 'stroke-dashoffset .8s ease' }} />
    </svg>
  );
}

export default function Dashboard() {
  const running = (x) => x?.scheduler?.state === 'RUNNING';
  const q = useFetch('/api/quick', { poll: (x) => (running(x) ? 15000 : 0) });
  const d = useFetch('/api/dashboard', { poll: () => (running(q.data) ? 30000 : 0) });
  const [hello, setHello] = React.useState('');
  React.useEffect(() => {
    const h = new Date().getHours();
    setHello(h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : h >= 17 && h < 21 ? 'Good evening' : 'Good night');
  }, []);
  const x = d.data;
  const cap = x ? x.gmail_cap.per_account * x.gmail_cap.accounts : 0;
  const allowed = x ? (x.limits.day != null ? Math.min(x.limits.day, cap || x.limits.day) : cap) : 0;
  const pct = allowed ? (x.usage.day / allowed) * 100 : 0;

  return (
    <div className="space-y-6">
      {!x ? <Skeleton className="h-[188px] !rounded-[26px]" /> : (
        <div className="hero rounded-[26px] p-5 sm:p-6">
          <div className="truncate text-[20px] font-bold leading-tight tracking-tight sm:text-[24px]">{hello || 'Welcome'}, {x.name ? x.name.split(' ')[0] : 'there'}</div>
          <div className="mt-4 flex items-center gap-4">
            <div className="relative grid place-items-center">
              <Ring pct={pct} />
              <div className="absolute text-center"><div className="text-[22px] font-bold leading-none">{fmtNum(x.usage.day)}</div><div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-white/75">today</div></div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-white/80">Emails sent today</div>
              <div className="text-[15px] font-semibold leading-snug">{allowed > 0 ? <>{fmtNum(Math.max(0, allowed - x.usage.day))} left of {fmtNum(allowed)} allowed</> : 'Add your Gmail to start sending'}</div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {[['Waiting', x.totals?.queued], ['Failed', x.totals?.failed], ['All time', x.totals?.sent]].map(([k, v]) => (
                  <span key={k} className="glass-chip rounded-full px-2.5 py-1 text-[11.5px] font-semibold">{k} <b>{fmtNum(v)}</b></span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <QuickSend q={q} />

      <div>
        <div className="mb-2 flex items-center justify-between px-1"><h2 className="text-[18px] font-bold tracking-tight">Recent emails</h2><Btn variant="text" size="sm" href="/activity">See all</Btn></div>
        {!x ? <Skeleton className="h-[220px] !rounded-[22px]" /> : x.recent.length === 0 ? <Card className="p-4"><Empty icon="mail">No emails sent yet.</Empty></Card> : (
          <Card className="divide-y hair overflow-hidden">
            {x.recent.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                <Avatar text={r.to_email} />
                <div className="min-w-0 flex-1"><div className="truncate text-[14.5px] font-semibold">{r.to_email}</div><div className="muted truncate text-[12px]">{r.status === 'failed' ? r.error : fmtDate(r.sent_at)}</div></div>
                <StatusChip status={r.status} />
              </div>
            ))}
          </Card>
        )}
      </div>
    </div>
  );
}
