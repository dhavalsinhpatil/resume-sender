'use client';
import { Alert, Btn, Card, Icon, useToast } from './ui';
import { api, useFetch, fmtDate } from '@/lib/client';

export default function ResumeCard({ templateId, name }) {
  const toast = useToast();
  const resume = useFetch(`/api/resume?template=${templateId}`);
  const r = resume.data?.resume;
  const upload = async (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    if (file.size > 10 * 1024 * 1024) { toast('This PDF is too big. The limit is 10 MB.', 'error'); e.target.value = ''; return; }
    const form = new FormData(); form.append('file', file); form.append('template_id', templateId);
    try { await api('/api/resume', { method: 'POST', form }); resume.reload(); toast('Resume saved'); } catch (x) { toast(x.message, 'error'); }
    e.target.value = '';
  };
  return (
    <Card className="p-4 sm:p-6">
      <h2 className="text-[16px] font-bold tracking-tight sm:text-[18px]">Your resume</h2>
      <p className="muted mb-4 text-sm">PDF, up to 10 MB. Attached to every email sent with “{name}”.</p>
      {r ? (
        <div className="soft mb-4 flex items-center gap-3 rounded-xl px-4 py-3"><Icon n="picture_as_pdf" className="text-red-500" /><div className="min-w-0 flex-1"><div className="truncate font-bold">{r.filename}</div><div className="muted text-xs">{(r.size_bytes / 1024).toFixed(0)} KB · {fmtDate(r.created_at)}</div></div></div>
      ) : <Alert tone="amber" className="mb-4">No resume uploaded yet.</Alert>}
      <div className="flex flex-wrap gap-2">
        <label className="btn-primary cursor-pointer"><Icon n="upload" />{r ? 'Replace' : 'Upload PDF'}<input hidden type="file" accept="application/pdf" onChange={upload} /></label>
        {r && <Btn variant="ghost" href={`/api/resume?download=1&template=${templateId}`} icon="download">Download</Btn>}
        {r && <Btn variant="ghost" className="!text-red-500" onClick={async () => { await api(`/api/resume?template=${templateId}`, { method: 'DELETE' }); resume.reload(); }}>Remove</Btn>}
      </div>
    </Card>
  );
}
