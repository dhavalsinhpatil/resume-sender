'use client';
import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Alert, Btn, Card, Empty, Icon, Input, Loading, PageHeader, StatusChip } from '@/components/ui';
import EmailsView from '@/components/EmailsView';
import { fmtDate, fmtNum, useFetch } from '@/lib/client';

function Crumbs({ items }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-1 text-[13px]">
      {items.map((c, i) => (
        <React.Fragment key={i}>
          {i > 0 && <Icon n="chevron_right" className="muted !text-[16px]" />}
          {c.href ? <Link href={c.href} className="font-semibold text-accent-dark dark:text-accent-light">{c.label}</Link> : <span className="font-bold">{c.label}</span>}
        </React.Fragment>
      ))}
    </div>
  );
}

function Users({ router }) {
  const { data, error } = useFetch('/api/admin/mail-users');
  const [q, setQ] = React.useState('');
  if (!data) return error ? <Alert tone="red">{error}</Alert> : <Loading />;
  const rows = data.users.filter((u) => !q || `${u.username} ${u.full_name} ${u.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="All mails" subtitle="Pick a user, then a campaign, to see exactly what was sent." actions={<><Btn variant="ghost" size="sm" icon="download" href="/api/admin/export">Export everything</Btn><Btn variant="ghost" size="sm" icon="article" href="/api/admin/export?body=1">With text</Btn></>} />
      <Input className="mb-4" placeholder="Search users…" value={q} onChange={(e) => setQ(e.target.value)} />
      {rows.length === 0 && <Card className="p-4"><Empty icon="group">No users found.</Empty></Card>}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {rows.map((u) => (
          <Card key={u.id} className="p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="truncate font-bold">{u.full_name || u.username}</div><div className="muted truncate text-xs">@{u.username} · {u.email}</div></div>
              <StatusChip status={u.status} />
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2 text-center">
              {[['Campaigns', u.campaigns], ['Sent', u.sent], ['Failed', u.failed], ['Waiting', u.queued]].map(([k, v]) => (
                <div key={k} className="soft rounded-lg py-2"><div className="text-[16px] font-bold">{fmtNum(v)}</div><div className="muted text-[11px]">{k}</div></div>
              ))}
            </div>
            <div className="muted mt-2 text-xs">Last sent: {fmtDate(u.last_sent)}</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Btn size="sm" icon="folder_open" onClick={() => router.push(`/admin/emails?user=${u.id}`)}>View campaigns</Btn>
              <Btn size="sm" variant="ghost" icon="download" href={`/api/admin/export?user=${u.id}`}>Export all</Btn>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function Campaigns({ userId, router }) {
  const camps = useFetch(`/api/admin/campaigns?user=${userId}`);
  const users = useFetch('/api/admin/mail-users');
  const u = users.data?.users.find((x) => String(x.id) === String(userId));
  return (
    <>
      <Crumbs items={[{ label: 'All users', href: '/admin/emails' }, { label: u ? `@${u.username}` : '…' }]} />
      <PageHeader title={u ? (u.full_name || u.username) : 'Campaigns'} subtitle="Pick a campaign to see its mails." actions={<><Btn variant="ghost" size="sm" icon="download" href={`/api/admin/export?user=${userId}`}>Export all mails</Btn><Btn variant="ghost" size="sm" icon="article" href={`/api/admin/export?user=${userId}&body=1`}>With text</Btn></>} />
      {!camps.data ? (camps.error ? <Alert tone="red">{camps.error}</Alert> : <Loading />) : camps.data.campaigns.length === 0 ? <Card className="p-4"><Empty icon="send">This user has no campaigns yet.</Empty></Card> : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {camps.data.campaigns.map((c) => (
            <Card key={c.id} className="p-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate font-bold">{c.name}</div><div className="muted text-xs">{fmtDate(c.created_at)}</div></div><StatusChip status={c.status} /></div>
              <div className="mt-3 flex gap-4 text-sm"><span><b>{c.sent}</b> <span className="muted">of {c.total_count} sent</span></span>{c.failed > 0 && <span className="text-red-500"><b>{c.failed}</b> failed</span>}</div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Btn size="sm" icon="mail" onClick={() => router.push(`/admin/emails?user=${userId}&campaign=${c.id}`)}>View mails</Btn>
                <Btn size="sm" variant="ghost" icon="download" href={`/api/admin/export?campaign=${c.id}`}>CSV</Btn>
                <Btn size="sm" variant="ghost" icon="article" href={`/api/admin/export?campaign=${c.id}&body=1`}>CSV + text</Btn>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

function Mails({ userId, campaignId }) {
  const camps = useFetch(`/api/admin/campaigns?user=${userId}`);
  const users = useFetch('/api/admin/mail-users');
  const u = users.data?.users.find((x) => String(x.id) === String(userId));
  const c = camps.data?.campaigns.find((x) => String(x.id) === String(campaignId));
  return (
    <>
      <Crumbs items={[{ label: 'All users', href: '/admin/emails' }, { label: u ? `@${u.username}` : '…', href: `/admin/emails?user=${userId}` }, { label: c ? c.name : 'Campaign' }]} />
      <PageHeader title={c ? c.name : 'Mails'} subtitle={c ? `${c.sent} of ${c.total_count} sent${c.failed ? ` · ${c.failed} failed` : ''}` : ''} />
      <EmailsView admin embedded fixed={{ user: String(userId), campaign: String(campaignId) }} />
    </>
  );
}

function Inner() {
  const sp = useSearchParams();
  const router = useRouter();
  const user = sp.get('user'), campaign = sp.get('campaign');
  if (user && campaign) return <Mails userId={user} campaignId={campaign} />;
  if (user) return <Campaigns userId={user} router={router} />;
  return <Users router={router} />;
}

export default function AdminMails() {
  return <React.Suspense fallback={<Loading />}><Inner /></React.Suspense>;
}
