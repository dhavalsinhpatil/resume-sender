import { z } from 'zod';

export const tplSchema = z.object({
  name: z.string().trim().min(1, 'Template name required').max(120),
  subject: z.string().trim().min(1, 'Subject required').max(300),
  body: z.string().min(1, 'Body required').max(20000),
  followup1_body: z.string().max(20000).nullish().transform((v) => v ?? ''),
  followup2_body: z.string().max(20000).nullish().transform((v) => v ?? ''),
  min_delay_sec: z.coerce.number().int().min(5).max(3600).default(5),
  max_delay_sec: z.coerce.number().int().min(5).max(7200).default(15),
  daily_cap: z.coerce.number().int().min(1).max(5000).default(150),
  followup1_days: z.coerce.number().int().min(1).max(60).default(4),
  followup2_days: z.coerce.number().int().min(1).max(90).default(8),
  window_start: z.coerce.number().int().min(0).max(23).default(0),
  window_end: z.coerce.number().int().min(1).max(24).default(24),
  attach_resume: z.boolean().default(true),
  skip_personal: z.boolean().default(true),
  dry_run: z.boolean().default(false),
  stop_after_failures: z.coerce.number().int().min(1).max(100).default(5),
});

export const TPL_COLS = ['name', 'subject', 'body', 'followup1_body', 'followup2_body', 'min_delay_sec', 'max_delay_sec', 'daily_cap', 'followup1_days', 'followup2_days', 'window_start', 'window_end', 'attach_resume', 'skip_personal', 'dry_run', 'stop_after_failures'];

export function tplValues(d) {
  return TPL_COLS.map((k) => (typeof d[k] === 'boolean' ? (d[k] ? 1 : 0) : (k.startsWith('followup') && k.endsWith('_body') ? d[k] || null : d[k])));
}
