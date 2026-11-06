'use client';
import Link from 'next/link';
import QuickSend from '@/components/QuickSend';
import { Alert, Card, Empty, Loading, PageHeader, Progress, StatusChip } from '@/components/ui';
import { fmtDate, useFetch } from '@/lib/client';

export default function Send() {
  const q = useFetch('/api/quick', { poll: (x) => (x?.scheduler?.state === 'RUNNING' ? 15000 : 0) });
  const { data, loading, error } = useFetch('/api/campaigns', { poll: (x) => (x?.campaigns?.some((c) => c.status === 'running') ? 20000 : 0) });
  return (
    <div className="space-y-6">
      <PageHeader title="Send" subtitle="Upload, check, send. It continues on our server even if you close this page." />
      <QuickSend q={q} />
      <div>
        <h2 className="mb-3 text-[16px] font-bold tracking-tight sm:text-[18px]">Your sends</h2>
        {loading && !data && <Loading />}
        {error && <Alert tone="red">{error}</Alert>}
        {data?.campaigns.length === 0 && <Card className="p-4"><Empty icon="send">Nothing sent yet.</Empty></Card>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data?.campaigns.map((c) => (
            <Link key={c.id} href={`/campaigns/${c.id}`}>
              <Card className="p-4 transition hover:border-accent/50">
                <div className="flex items-start justify-between gap-2"><div className="truncate font-bold">{c.name}</div><StatusChip status={c.status} /></div>
                <Progress value={c.total_count ? (c.sent / c.total_count) * 100 : 0} className="my-3" />
                <div className="text-sm font-semibold">{c.sent} / {c.total_count} sent{c.failed ? <span className="text-red-500"> · {c.failed} failed</span> : ''}</div>
                <div className="muted mt-0.5 truncate text-xs">{c.pause_reason || (c.status === 'running' ? `Next: ${fmtDate(c.next_send_at)}` : fmtDate(c.created_at))}</div>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
