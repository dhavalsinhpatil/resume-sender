// Sample data for the shared demo account, so testers see a filled-in app.
// Everything here is fictional (".example" addresses). Re-created automatically after the daily wipe.
import { q, qx, one } from './db';
import { personalize } from './emails';

const FIRST = ['priya', 'arjun', 'neha', 'rohan', 'sara', 'vikram', 'anita', 'karan', 'meera', 'dev', 'isha', 'sameer', 'tara', 'nikhil', 'pooja'];
const LAST = ['sharma', 'patel', 'nair', 'iyer', 'khan', 'reddy', 'mehta', 'singh', 'das', 'joshi', 'rao', 'verma'];
const COMP = ['northwind', 'contoso', 'globex', 'initech', 'umbrella', 'hooli', 'stark', 'wayne', 'acme', 'soylent'];

export function sampleEmails(n, offset = 0) {
  const out = []; const seen = new Set();
  for (let i = offset; out.length < n && i < offset + n * 6; i++) {
    const e = `${FIRST[i % FIRST.length]}.${LAST[(i * 7) % LAST.length]}@${COMP[(i * 3) % COMP.length]}.example`;
    if (!seen.has(e)) { seen.add(e); out.push(e); }
  }
  return out;
}

/** Addresses for the downloadable sample file: never overlap the pre-loaded history, so testers always get "ready" emails. */
export function sampleFileEmails(n = 24) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(`${FIRST[i % FIRST.length]}.${LAST[(i * 5) % LAST.length]}${i + 1}@trial-${COMP[i % COMP.length]}.example`);
  return out;
}

function samplePdf() {
  const text = 'BT /F1 24 Tf 72 700 Td (Sample Resume - Alex Morgan) Tj 0 -32 Td /F1 12 Tf (Software Engineer - 5 years experience) Tj 0 -20 Td (This is a demo file.) Tj ET';
  const objs = [
    '<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${text.length}>>\nstream\n${text}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ];
  let pdf = '%PDF-1.4\n'; const off = [];
  objs.forEach((o, i) => { off.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${objs.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

const TEMPLATES = [
  { name: 'Software Engineer – Application', subject: 'Application for Software Engineer roles – Alex Morgan',
    body: 'Hi,\n\nI am a software engineer with 5 years of experience building web platforms, and I am looking for my next role.\n\nQuick snapshot:\n• Node.js, React and cloud (AWS)\n• Led a team of 4 on a payments product\n• Available to join in 30 days\n\nMy resume is attached. If there is a fit, I would be glad to talk.\n\nBest regards,\nAlex Morgan' },
  { name: 'Product Manager – Application', subject: 'Product Manager with 6 years experience – Alex Morgan',
    body: 'Hi,\n\nI am a product manager who has shipped B2B tools used by 50,000+ people. I am exploring new opportunities.\n\nMy resume is attached — happy to share more about my work.\n\nThank you for your time,\nAlex Morgan' },
];

export async function ensureDemoData() {
  const u = await one("SELECT id FROM users WHERE username='demo' AND role='user' LIMIT 1");
  if (!u) return;
  const has = await one("SELECT COUNT(*) n FROM campaigns WHERE user_id=? AND name<>'__staged__'", [u.id]);
  if (has.n > 0) return;

  // messages + a sample resume each
  let tpls = await q('SELECT id,name,subject,body FROM templates WHERE user_id=? ORDER BY id', [u.id]);
  if (!tpls.length) {
    const pdf = samplePdf();
    for (let i = 0; i < TEMPLATES.length; i++) {
      const t = TEMPLATES[i];
      const r = await q('INSERT INTO templates (user_id,name,subject,body,is_active,min_delay_sec,max_delay_sec) VALUES (?,?,?,?,?,5,15)', [u.id, t.name, t.subject, t.body, i === 0 ? 1 : 0]);
      await qx('INSERT IGNORE INTO resumes (user_id,template_id,filename,size_bytes,data) VALUES (?,?,?,?,?)', [u.id, r.insertId, 'Sample_Resume.pdf', pdf.length, pdf]);
    }
    tpls = await q('SELECT id,name,subject,body FROM templates WHERE user_id=? ORDER BY id', [u.id]);
  }

  // two finished sends spread over the last week (today + earlier days)
  const now = Date.now();
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const plan = [
    { tpl: tpls[0], name: 'Software Engineer · last week', perDay: [0, 14, 22, 9, 17, 12, 6], failed: 2, off: 0 },
    { tpl: tpls[1] || tpls[0], name: 'Product Manager · today', perDay: [12, 0, 0, 0, 0, 0, 0], failed: 1, off: 40 },
  ];
  for (const p of plan) {
    const total = p.perDay.reduce((a, b) => a + b, 0) + p.failed;
    const emails = sampleEmails(total, p.off);
    const c = await q(
      "INSERT INTO campaigns (user_id,name,status,subject,body,total_count,dry_run,template_id,attach_resume,completed_at) VALUES (?,?, 'completed', ?, ?, ?, 1, ?, 1, NOW())",
      [u.id, p.name, p.tpl.subject, p.tpl.body, total, p.tpl.id]
    );
    const rows = []; let k = 0;
    p.perDay.forEach((n, day) => {
      for (let i = 0; i < n; i++) {
        const to = emails[k++];
        const t = day === 0 ? now - rnd(5 * 60e3, 8 * 3600e3) : now - day * 864e5 - rnd(0, 9 * 3600e3);
        rows.push([u.id, c.insertId, to, 'initial', 'sent', p.tpl.subject, personalize(p.tpl.body, to), 'demo@example.com', new Date(t), null]);
      }
    });
    for (let i = 0; i < p.failed; i++) rows.push([u.id, c.insertId, emails[k++], 'initial', 'failed', null, null, 'demo@example.com', null, 'Mailbox unavailable (sample failure)']);
    await q('INSERT IGNORE INTO email_jobs (user_id,campaign_id,to_email,kind,status,subject,body,sender_email,sent_at,error) VALUES ?', [rows]);
  }
}
