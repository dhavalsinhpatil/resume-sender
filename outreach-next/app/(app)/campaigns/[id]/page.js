'use client';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Alert, Btn, Card, Chip, Dialog, Loading, PageHeader, Progress, StatCard, StatusChip, useToast } from '@/components/ui';
import JobsTable from '@/components/JobsTable';
import { api, fmtDate, useFetch } from '@/lib/client';

export default function CampaignDetail() {
  const { id } = useParams();
  const router = useRouter();
  const toast = useToast();
  const { data, error, reload } = useFetch(`/api/campaigns/${id}`, { poll: (x) => (x?.campaign?.status === 'running' ? 15000 : 0) });
  const [confirm, setConfirm] = React.useState(null);
  if (error && !data) return <Alert tone="red">{error}</Alert>;
  if (!data) return <Loading />;
  const c = data.campaign;
  const n = (st) => data.counts.filter((x) => !st || x.status === st).reduce((a, x) => a + Number(x.n), 0);
  const sent = data.counts.filter((x) => x.kind === 'initial' && x.status === 'sent').reduce((a, x) => a + Number(x.n), 0);
  const act = async (action) => { try { await api(`/api/campaigns/${id}`, { method: 'PATCH', json: { action } }); toast('Done'); reload(); } catch (e) { toast(e.message, 'error'); } };
  const del = async () => { try { await api(`/api/campaigns/${id}`, { method: 'DELETE' }); router.replace('/campaigns'); } catch (e) { toast(e.message, 'error'); } };
  return (
    <div className="space-y-5">
      <PageHeader title={c.name} subtitle={<span className="inline-flex items-center gap-2"><StatusChip status={c.status} /> started {fmtDate(c.created_at)}</span>}
        actions={<>
          {c.status === 'running' && <Btn variant="ghost" icon="pause" onClick={() => act('pause')}>Pause</Btn>}
          {['draft', 'paused'].includes(c.status) && <Btn icon="play_arrow" onClick={() => act('start')}>{c.status === 'draft' ? 'Start' : 'Resume'}</Btn>}
          {['running', 'paused'].includes(c.status) && <Btn variant="ghost" className="!text-red-500" icon="stop_circle" onClick={() => setConfirm('stop')}>Stop</Btn>}
          {c.status !== 'running' && <Btn variant="ghost" className="!text-red-500" icon="delete" onClick={() => setConfirm('delete')}>Delete</Btn>}
        </>} />
      {c.pause_reason && c.status !== 'completed' && <Alert tone={c.status === 'running' ? 'blue' : 'amber'}>{c.pause_reason}</Alert>}
      {c.status === 'running' && <Alert tone="green">Running on our server — you can close this page. Next send: {fmtDate(c.next_send_at)}</Alert>}
      <Card className="p-5"><div className="mb-2 flex justify-between text-sm font-bold"><span>Progress</span><span>{sent} / {c.total_count}</span></div><Progress value={c.total_count ? (sent / c.total_count) * 100 : 0} /></Card>
      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Sent" value={sent} icon="mark_email_read" tone="#10b981" /><StatCard label="Waiting" value={n('queued')} icon="schedule" tone="#f59e0b" /><StatCard label="Failed" value={n('failed')} icon="error" tone="#ef4444" />
      </div>
      <div className="flex flex-wrap gap-2"><Chip>delay {c.min_delay_sec}–{c.max_delay_sec}s</Chip><Chip>{c.window_start}:00–{c.window_end}:00</Chip><Chip>{c.attach_resume ? 'resume attached' : 'no attachment'}</Chip>{c.dry_run ? <Chip tone="amber">dry run</Chip> : null}</div>
      <div><h2 className="mb-3 text-[16px] font-bold tracking-tight sm:text-[18px]">Recipients</h2><JobsTable rows={data.jobs} /></div>
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} title={confirm === 'stop' ? 'Stop sending?' : 'Delete this send?'}
        footer={<><Btn variant="ghost" onClick={() => setConfirm(null)}>Cancel</Btn><Btn variant="danger" onClick={() => { const k = confirm; setConfirm(null); k === 'stop' ? act('stop') : del(); }}>Confirm</Btn></>}>
        <p className="muted text-sm">{confirm === 'stop' ? 'Emails still waiting will be cancelled. This cannot be undone.' : 'This send and its email records will be removed.'}</p>
      </Dialog>
    </div>
  );
}
