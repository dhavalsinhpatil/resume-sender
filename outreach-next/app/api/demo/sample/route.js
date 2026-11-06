import { route } from '@/lib/http';
import { sampleFileEmails } from '@/lib/demoData';

// A ready-made file testers can upload on the Home screen (fictional addresses only).
export const GET = route(async () => {
  const body = 'email,company\n' + sampleFileEmails(24).map((e) => `${e},${e.split('@')[1].split('.')[0]}`).join('\n') + '\n';
  return new Response(body, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="sample-emails.csv"' } });
});
