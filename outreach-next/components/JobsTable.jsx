'use client';
import * as React from 'react';
import { Card, Dialog, Empty, StatusChip, Chip } from './ui';
import { api, fmtDate } from '@/lib/client';

/** Phones: tidy cards. Desktop: table. Tap a row to read the mail. */
export default function JobsTable({ rows, showUser }) {
  const [view, setView] = React.useState(null);
  const open = async (id) => { try { setView((await api(`/api/emails/${id}`)).email); } catch {} };
  if (!rows?.length) return <Empty icon="mail">No emails here yet.</Empty>;
  return (
    <>
      <div className="space-y-2 md:hidden">
        {rows.map((r) => (
          <Card key={r.id} className="cursor-pointer p-3.5 active:scale-[.99]" onClick={() => open(r.id)}>
            <div className="flex items-start justify-between gap-2"><div className="min-w-0 break-all text-sm font-bold">{r.to_email}</div><StatusChip status={r.status} /></div>
            <div className="muted mt-1 text-xs">{showUser ? `${r.username} · ` : ''}{fmtDate(r.sent_at)}</div>
            {r.error && <div className="mt-1 line-clamp-2 text-xs text-red-500">{r.error}</div>}
          </Card>
        ))}
      </div>
      <Card className="hidden overflow-hidden md:block">
        <table className="w-full text-sm">
          <thead><tr className="muted border-b hair text-left text-[11px] uppercase tracking-wider">{showUser && <th className="px-4 py-3">User</th>}<th className="px-4 py-3">To</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Sent</th><th className="px-4 py-3">From</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} onClick={() => open(r.id)} className="cursor-pointer border-b hair last:border-0 hover:soft">
                {showUser && <td className="px-4 py-3 font-semibold">{r.username}</td>}
                <td className="px-4 py-3"><div className="font-semibold">{r.to_email}</div>{r.error && <div className="max-w-sm truncate text-xs text-red-500">{r.error}</div>}</td>
                <td className="px-4 py-3"><StatusChip status={r.status} /></td><td className="muted px-4 py-3">{fmtDate(r.sent_at)}</td><td className="muted px-4 py-3">{r.sender_email || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Dialog open={!!view} onClose={() => setView(null)} title="Email">
        {view && (
          <div className="space-y-3 text-sm">
            {[['To', view.to_email], ['From', `${view.sender_email || '—'}${view.username ? ` (user: ${view.username})` : ''}`], ['Subject', view.subject || '—'], ['Sent', `${fmtDate(view.sent_at)} · ${view.status}`]].map(([k, v]) => <div key={k}><div className="label !mb-0.5">{k}</div><div className="break-words font-medium">{v}</div></div>)}
            {view.error && <div className="rounded-lg bg-red-500/10 p-3 text-red-500">{view.error}</div>}
            <div className="soft whitespace-pre-wrap rounded-xl p-4 leading-relaxed">{view.body || '(not sent yet)'}</div>
          </div>
        )}
      </Dialog>
    </>
  );
}
