'use client';
import { Alert, Card, Loading, PageHeader } from '@/components/ui';
import { fmtDate, useFetch } from '@/lib/client';

export default function Audit() {
  const { data, error } = useFetch('/api/admin/audit');
  return (
    <div className="space-y-5">
      <PageHeader title="Audit" subtitle="Logins, approvals, limit changes and exports (last 300)" />
      {!data && (error ? <Alert tone="red">{error}</Alert> : <Loading />)}
      {data && (
        <Card className="divide-y hair">
          {data.rows.map((r) => (
            <div key={r.id} className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="muted w-44 shrink-0 text-xs">{fmtDate(r.created_at)}</div>
              <div className="min-w-0 flex-1 text-sm"><b>{r.action}</b> {r.target && <span>· {r.target}</span>} {r.detail && <span className="muted break-all">· {r.detail}</span>}</div>
              <div className="muted text-xs">{r.actor || '—'} · {r.ip || ''}</div>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
