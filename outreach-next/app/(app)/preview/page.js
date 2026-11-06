'use client';
import * as React from 'react';
import { Btn, Card, Empty, Loading, PageHeader, Tabs } from '@/components/ui';
import { useFetch } from '@/lib/client';

export default function Preview() {
  const { data, loading } = useFetch('/api/quick?full=1');
  const [tab, setTab] = React.useState('new');
  if (loading && !data) return <Loading />;
  const st = data?.staged;
  if (!st) return (<><PageHeader title="Preview" subtitle="Emails from your last uploaded file." /><Card className="p-6"><Empty icon="upload_file">No file uploaded yet.<Btn href="/upload" className="mt-2">Go to Upload</Btn></Empty></Card></>);
  const L = st.lists || {};
  const items = [['new', `New · ${st.ready}`], ['duplicate', `Already sent · ${st.counts?.duplicate ?? 0}`], ['blocked', `Blocked · ${st.counts?.blocked ?? 0}`], ['personal', `Personal · ${st.counts?.personal ?? 0}`], ['invalid', `Invalid · ${st.counts?.invalid ?? 0}`]];
  const list = L[tab] || [];
  return (
    <>
      <PageHeader title="Preview" subtitle="Only the “New” list is sent." actions={<Btn href="/campaigns" icon="send">Go to Send</Btn>} />
      <Tabs value={tab} onChange={setTab} items={items} />
      <Card>
        {list.length === 0 ? <Empty>Nothing in this list.</Empty> : (
          <ul className="divide-y hair">{list.map((e, i) => <li key={i} className="break-all px-4 py-2.5 text-sm">{e}</li>)}</ul>
        )}
      </Card>
      {list.length >= 500 && <p className="muted mt-2 text-xs">Showing the first 500.</p>}
    </>
  );
}
