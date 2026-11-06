# Job Outreach — Email Scheduler (Next.js)

A multi-tenant web app for sending job-outreach emails to recruiters. Users sign up, an administrator approves them, and each user uploads a recruiter list, picks a message (with its own resume) and presses **Send**. Sending continues on the server in the background, paced with random delays and per-account daily limits.

Built to run on **Hostinger Node.js hosting** (Next.js + MySQL) and to stay light on the server even with ~200 active users.

---

## Features

**For users**
- Sign up → wait for admin approval → sign in (secure sessions, rate-limited login).
- Three-step Home screen: choose message → upload `.txt`/`.csv` → send.
- Upload sanity check: duplicates, blocked, personal (gmail/yahoo…) and invalid addresses are skipped and counted.
- Multiple messages (templates), each with its **own resume PDF** (up to 10 MB) — switch from the Home screen.
- Gmail sending through the user's own Gmail **App Password** (stored AES-256-GCM encrypted). Up to 3 accounts, picked at random per email.
- Random delay, sending hours, stop-after-failures, dry-run and a personal blocklist (under *More options*).
- Live progress, pause/continue, sent-email history, CSV export.

**For the superadmin**
- Approve / reject / suspend / delete users, reset passwords.
- Per-user limits — per day, per month and lifetime (each optional, e.g. day-only for one user, lifetime-only for another).
- Global settings: emails per Gmail account per day (default 100 → 1 account = 100/day, 2 = 200/day), upload limits, timezone, sign-ups on/off.
- See and export **every** user's mail (CSV with or without bodies), performance per user, audit log, pause/stop any send.
- Users can never see each other's data (every query is scoped by user).

**Mobile / app feel**
- Responsive Tailwind UI, light by default with a dark mode, installable as a home-screen app (optional), offline screen, native browser pull-to-refresh.

---

## Tech stack

Next.js 14 (App Router) · React 18 · Tailwind CSS · MySQL/MariaDB (`mysql2`) · `nodemailer` (Gmail SMTP) · `jose` (JWT sessions) · `bcryptjs` · `zod`.

## How it keeps the server load low

- Screens only poll while a send is actually running and the tab is visible; otherwise there are no background requests.
- Short per-process caches with de-duplicated in-flight requests for dashboard polling and session lookups.
- One reusable SMTP connection per Gmail account; resumes cached in memory (not re-read for every email).
- A single worker loop (guarded by a DB lock) sends at most one email per running campaign per tick; it idles at 15 s and wakes instantly when someone presses Send. A cron URL acts as a backup trigger.
- Indexed queries; duplicate checks look up only the uploaded addresses.

---

## Local development

Requirements: Node 20+ and a MySQL/MariaDB database.

```bash
git clone <repo-url> && cd Send-Email-To-recruiters/outreach-next
npm install
cp outreach.config.example.json outreach.config.json   # fill in your values (git-ignored)
npm run dev                                             # http://localhost:3000
```

On first start the app creates all tables itself (every statement is idempotent) and creates the superadmin from the `admin` section of the config. If no admin password is configured, a random one is generated and printed once in the server log.

For plain-http local testing set `COOKIE_SECURE=false`.

## Configuration

You can configure the app with `outreach.config.json` **or** environment variables (environment variables win). Neither file nor variables are ever committed.

| Setting | Config file | Environment variable |
|---|---|---|
| Database host / port / name / user / password | `db.*` | `DB_HOST` `DB_PORT` `DB_NAME` `DB_USER` `DB_PASSWORD` |
| Superadmin username / password / email | `admin.*` | `ADMIN_USERNAME` `ADMIN_PASSWORD` `ADMIN_EMAIL` |
| Optional shared demo user password | `demo.password` | `DEMO_PASSWORD` |
| Timezone offset (minutes from UTC) | `app.app_tz_offset_min` | `APP_TZ_OFFSET_MIN` |
| Background sender on/off | `app.worker_enabled` | `WORKER_ENABLED` |
| Login / encryption / cron secrets | auto-generated, stored in the DB | `AUTH_SECRET` `ENC_KEY` `CRON_SECRET` (optional overrides) |

If no database login is available, open **`/setup`** once — it tests the connection, creates the tables and saves the login outside the app folder (so redeploys keep it). `/setup` doubles as a status page (database, tables, superadmin).

The schema lives in `db/schema.sql` (also embedded in `lib/schema.js`). The app adds new columns/indexes to existing databases automatically.

## Deploy on Hostinger

1. Zip the project (without `node_modules` / `.next` / secrets) and upload it in **hPanel → Node.js Apps**. Node 20 or 22, build `npm run build`, start `npm start`.
2. Add the database variables (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) as environment variables, or open `/setup` after the first deploy.
3. Open the site and sign in with the superadmin from your config.
4. **Admin → Settings** shows the cron command. Add it in **hPanel → Cron Jobs** (every minute) as a backup trigger for the sender:
   `curl -s "https://YOUR-DOMAIN/api/cron/tick?key=YOUR_CRON_SECRET" > /dev/null`

Redeploying is safe: tables and columns are only created when missing and security keys live in the database, so nobody is signed out and no Gmail passwords need re-entering.

## Demo account (optional)

If `DEMO_PASSWORD` (or `demo.password`) is set, a shared `demo` user is created. It runs in **dry-run only** (no real email is ever sent), cannot add Gmail accounts or change its password, and its data is wiped daily — safe to hand to testers.

## Security notes

- Passwords: bcrypt (cost 12). Sessions: signed JWT in an `httpOnly`, `SameSite=Lax` cookie, re-validated against the DB (cached for 15 s).
- CSRF: state-changing API calls must come from the same origin.
- Login throttling per IP + username; sign-up throttling per IP.
- Gmail App Passwords encrypted at rest (AES-256-GCM). Sent bodies are stored for the admin's audit view.
- Security headers (HSTS, X-Frame-Options, nosniff, referrer policy).
- No credentials live in the repository — keep `outreach.config.json` and `.env*` out of git (they are git-ignored).

## Project structure

```
app/            Next.js routes: pages (app/(app)/…) and API (app/api/…)
components/     UI kit (ui.jsx), app shell, send box, tables
lib/            db, auth, config, worker (sender loop), mailer, limits, caches
db/schema.sql   Database schema (idempotent)
public/         Icons, service worker, offline page
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Production build |
| `npm start` | Start the production server (`PORT` respected) |

## Troubleshooting

- **"Server error" / blank login:** open `/setup` — it shows exactly which step fails (connection, tables, start-up).
- **`ER_ACCESS_DENIED_ERROR`:** wrong database user or password.
- **Resume upload refused:** the database's `max_allowed_packet` may be smaller than the PDF; the app reports the limit.
- **Sending doesn't start:** add a Gmail account (Gmail → App Password) and check the Home screen for the pause reason.

---

The original Express + React version of this project is kept in `backend/` and `frontend/`.
