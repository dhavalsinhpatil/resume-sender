'use client';
import * as React from 'react';
import Link from 'next/link';
import QuickSend from '@/components/QuickSend';
import { Btn, Card, Empty, Loading, Progress, StatusChip } from '@/components/ui';
import { fmtDate, fmtNum, useFetch } from '@/lib/client';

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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[18px] font-bold leading-tight tracking-tight sm:text-2xl">{hello || 'Welcome'}{x?.name ? `, ${x.name.split(' ')[0]}` : ''}</h1>
        <p className="muted mt-0.5 text-[13px]">All the best for your job search.</p>
      </div>

      <QuickSend q={q} />

      {!x ? <Loading /> : (<>
        <Card className="p-4 sm:p-6">
          <div className="flex items-end justify-between gap-3">
            <div><div className="muted text-[13px]">Sent today</div><div className="text-[34px] font-bold leading-none tracking-tight">{fmtNum(x.usage.day)}</div></div>
            {allowed > 0 && <div className="muted pb-1 text-[13px]">of {fmtNum(allowed)} allowed today</div>}
          </div>
          {allowed > 0 && <Progress className="mt-3" value={(x.usage.day / allowed) * 100} tone={x.usage.day >= allowed ? 'red' : x.usage.day / allowed > 0.8 ? 'amber' : 'violet'} />}
          {allowed === 0 && <p className="muted mt-2 text-[13px]">Add your Gmail to start sending.</p>}
          <div className="mt-4 grid grid-cols-3 divide-x hair text-center">
            {[['Waiting', x.totals?.queued], ['Failed', x.totals?.failed], ['All time', x.totals?.sent]].map(([k, v]) => (
              <div key={k}><div className="text-[18px] font-bold">{fmtNum(v)}</div><div className="muted text-[12px]">{k}</div></div>
            ))}
          </div>
        </Card>

        <Card className="p-4 sm:p-6">
          <div className="mb-2 flex items-center justify-between"><h2 className="text-[16px] font-bold sm:text-[18px]">Recent emails</h2><Btn variant="text" size="sm" href="/activity">See all</Btn></div>
          {x.recent.length === 0 ? <Empty icon="mail">No emails sent yet.</Empty> : (
            <ul className="divide-y hair">
              {x.recent.slice(0, 5).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0"><div className="truncate text-[14px] font-medium">{r.to_email}</div><div className="muted truncate text-[12px]">{r.status === 'failed' ? r.error : fmtDate(r.sent_at)}</div></div>
                  <StatusChip status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </>)}
    </div>
  );
}
