'use client';
import * as React from 'react';
import { Icon, cn } from './ui';

export default function FileDropzone({ onFile, busy, title = 'Tap to choose your emails file', hint = '.txt or .csv · one email per line', accept = '.txt,.csv,text/plain,text/csv' }) {
  const ref = React.useRef(null);
  const [over, setOver] = React.useState(false);
  const pick = (f) => { if (f && !busy) onFile(f); };
  return (
    <div role="button" tabIndex={0} onClick={() => ref.current?.click()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && ref.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
      className={cn('cursor-pointer rounded-2xl border-2 border-dashed px-4 py-7 text-center transition sm:py-10', over ? 'border-accent bg-accent/10' : 'hair hover:border-accent/60 hover:soft', busy && 'opacity-60')}>
      <div className="mx-auto mb-2.5 grid h-10 w-10 place-items-center rounded-full bg-accent/15 text-accent dark:text-accent-light"><Icon n={busy ? 'hourglass_top' : 'upload_file'} className="!text-[20px]" /></div>
      <div className="text-[15px] font-semibold">{busy ? 'Reading file…' : title}</div>
      <div className="muted mt-1 text-xs font-medium">{hint}</div>
      <input ref={ref} hidden type="file" accept={accept} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
    </div>
  );
}
