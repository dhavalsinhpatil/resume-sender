'use client';
import QuickSend from '@/components/QuickSend';
import { Btn, Card, PageHeader } from '@/components/ui';
import { useFetch } from '@/lib/client';

export default function Upload() {
  const q = useFetch('/api/quick', { poll: (x) => (x?.scheduler?.state === 'RUNNING' ? 20000 : 0) });
  return (
    <div className="space-y-6">
      <PageHeader title="Upload" subtitle="Drop your extracted emails (.txt or .csv). We find the email in every line — headers and quotes are fine." />
      <QuickSend q={q} />
      <Card className="p-4 sm:p-6">
        <h2 className="mb-3 text-[16px] font-bold tracking-tight sm:text-[18px]">How it works</h2>
        <ol className="muted space-y-2 text-sm">
          <li><b className="text-[color:var(--text)]">1.</b> Drop the file. New, already-sent, blocked and invalid emails are counted instantly.</li>
          <li><b className="text-[color:var(--text)]">2.</b> Check the Preview if you want to see the list.</li>
          <li><b className="text-[color:var(--text)]">3.</b> Press Send now. It keeps running on our server — you can close this page.</li>
        </ol>
        <Btn variant="ghost" href="/preview" className="mt-4">Open Preview</Btn>
      </Card>
    </div>
  );
}
