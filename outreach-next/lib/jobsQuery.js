import { q } from './db';

/** Shared filter builder for activity lists + CSV export. scope: userId or null (all). */
export function jobFilters(sp, scopeUserId) {
  const where = [];
  const args = [];
  if (scopeUserId) { where.push('j.user_id=?'); args.push(scopeUserId); }
  else if (sp.get('user')) { where.push('j.user_id=?'); args.push(Number(sp.get('user'))); }
  const st = sp.get('status');
  if (['queued', 'sent', 'failed', 'skipped'].includes(st)) { where.push('j.status=?'); args.push(st); }
  const kind = sp.get('kind');
  if (kind === 'followups') where.push("j.kind<>'initial'");
  else if (['initial', 'followup1', 'followup2'].includes(kind)) { where.push('j.kind=?'); args.push(kind); }
  if (sp.get('campaign')) { where.push('j.campaign_id=?'); args.push(Number(sp.get('campaign'))); }
  if (sp.get('replied') === '1') where.push('j.replied_at IS NOT NULL');
  const s = (sp.get('q') || '').trim();
  if (s) { where.push('j.to_email LIKE ?'); args.push(`%${s.replace(/[%_]/g, '')}%`); }
  if (sp.get('from')) { where.push('j.sent_at >= ?'); args.push(new Date(sp.get('from'))); }
  if (sp.get('to')) { where.push('j.sent_at < ?'); args.push(new Date(new Date(sp.get('to')).getTime() + 864e5)); }
  return { sql: where.length ? 'WHERE ' + where.join(' AND ') : '', args };
}

const esc = (v) => {
  if (v == null) return '';
  let s = v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // neutralise spreadsheet formulas
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Streams CSV in keyset batches so memory + DB load stay flat. */
export function csvResponse(filename, filter, withBody) {
  const enc = new TextEncoder();
  const cols = ['id', 'user', 'campaign', 'to_email', 'kind', 'status', 'sender_email', 'sent_at', 'replied_at', 'error', 'subject'];
  if (withBody) cols.push('body');
  const stream = new ReadableStream({
    async start(ctl) {
      ctl.enqueue(enc.encode('﻿' + cols.join(',') + '\r\n'));
      let last = 0;
      for (;;) {
        const w = filter.sql ? `${filter.sql} AND j.id > ?` : 'WHERE j.id > ?';
        const rows = await q(
          `SELECT j.id,u.username user,c.name campaign,j.to_email,j.kind,j.status,j.sender_email,j.sent_at,j.replied_at,j.error,j.subject${withBody ? ',j.body' : ''}
             FROM email_jobs j JOIN users u ON u.id=j.user_id JOIN campaigns c ON c.id=j.campaign_id
             ${w} ORDER BY j.id LIMIT 2000`, [...filter.args, last]);
        if (!rows.length) break;
        ctl.enqueue(enc.encode(rows.map((r) => cols.map((k) => esc(r[k])).join(',')).join('\r\n') + '\r\n'));
        last = rows[rows.length - 1].id;
      }
      ctl.close();
    },
  });
  return new Response(stream, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${filename}"`, 'Cache-Control': 'no-store' },
  });
}

export const LIST_SQL = `SELECT j.id,j.user_id,u.username,j.campaign_id,c.name campaign,j.to_email,j.kind,j.status,j.sender_email,j.sent_at,j.replied_at,j.error,j.subject
  FROM email_jobs j JOIN users u ON u.id=j.user_id JOIN campaigns c ON c.id=j.campaign_id`;
