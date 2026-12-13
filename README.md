# የመዘምራን መቆጣጠሪያ — Attendance System

የደብረ ጽዮን ሰላም አርጊው ቅድስት ማርያም ሰ/ት/ቤት

A digital version of the handwritten choir attendance form (የመዘምራን መቆጣጠሪያ ቅጽ).
The interface is in Amharic and uses the Ethiopian calendar.

**Stack:** React (Vite) · Node.js / Express · PostgreSQL on [Neon](https://neon.tech)

## Features

- **ክትትል መያዝ (Take attendance):** Pick a day on an Ethiopian-calendar picker and tap a status
  for each member: ተገኝ (present), ቀሪ (absent), አርፍዷል (late) or ፈቃድ (excused). Each tap
  saves immediately. You can filter by status, search by name, and mark every remaining member
  at once.
- **ወርሃዊ ቅጽ (Monthly sheet):** The same grid as the paper form, for 1 or 3 months.
  It prints on A4 landscape with the logo and can be exported to Excel (CSV).
- **አባላት (Members):** Register new members and edit their details. Each member's
  attendance rate is shown; excused days don't count against them. A member who leaves can
  be marked inactive, which keeps their history.
- **ዋና ገጽ (Dashboard):** Today's progress, member totals, a chart of recent sessions, and a
  follow-up list of members absent 3 times in a row, with a call button.
- **ተጠቃሚዎች (User accounts):** Admins create logins for the people who take attendance.
  - *መዝጋቢ (recorder)* can take attendance and register members.
  - *አስተዳዳሪ (admin)* can also manage accounts and delete members.

On first start the app creates its tables and loads the 55 members from the paper form
(see `server/seed-members.js`).

## Setup

Requires **Node.js 22.12 or newer**.

1. Create a project at [neon.tech](https://neon.tech). From **Connection Details**, copy the
   connection string.
2. Configure and install:
   ```bash
   cp .env.example .env      # then paste your Neon string into DATABASE_URL
   npm install
   ```
3. Run:
   ```bash
   npm run dev               # development: http://localhost:5173
   ```
   or for production:
   ```bash
   npm run build && npm start   # http://localhost:3000
   ```

The first visit asks you to create the administrator account.

**Coming from the old SQLite version?** Copy `data/attendance.db` into Neon once (users keep
their passwords; everyone just signs in again):

```bash
npm run import-sqlite                 # add -- --force to overwrite existing Neon data
```

| Env var        | Purpose                                   |
|----------------|-------------------------------------------|
| `DATABASE_URL` | Neon (or any PostgreSQL) connection string |
| `PORT`         | API / production port, default `3000`     |

## Deploying

The app is one Node service: `npm run build` produces `dist/`, and `npm start` serves both the
API and the web app. Database tables are created/updated automatically on start.

**Render / Railway (no Docker needed)**

| Setting        | Value                         |
|----------------|-------------------------------|
| Build command  | `npm ci && npm run build`     |
| Start command  | `npm start`                   |
| Health check   | `/api/health`                 |
| Env vars       | `DATABASE_URL` (your Neon pooled string) |

**Vercel**

Everything is configured in `vercel.json`: the web app is served from Vercel's CDN, the API runs
as one serverless function (`api/index.js`, Frankfurt region, next to Neon's `eu-central-1`), and
database migrations run during the build. Import the repo at vercel.com/new, add the
`DATABASE_URL` environment variable, and deploy. No other settings are needed.

**Docker (Fly.io, a VPS, …)**

```bash
docker build -t attendance .
docker run -p 3000:3000 -e DATABASE_URL="postgresql://…" attendance
```

Serve it over **HTTPS** (every host above does this for you): sign-in cookies are marked
`Secure` automatically when the request arrives over HTTPS.

What's built in for production: security headers (CSP, clickjacking and MIME-sniffing
protection, HSTS on HTTPS), cross-site request blocking, sign-in rate limiting, session tokens
stored only as hashes, gzip compression, long-lived caching of built assets, a health check,
and graceful shutdown on redeploy. Neon handles backups and point-in-time restore.

## Tests

`npm test` runs the API tests against a **throwaway** PostgreSQL database, which it wipes first
(its name must contain `test`, so it can't be pointed at your real data by accident):

```bash
createdb attendance_test
TEST_DATABASE_URL=postgresql://postgres@localhost:5432/attendance_test npm test
```

## Admin commands

```bash
npm run reset-password -- <username>   # forgotten password
npm run import-sqlite                  # one-time copy from the old SQLite version
```

## Structure

```
server/
  index.js           Entry point: migrate, listen, graceful shutdown
  app.js             Express API (auth, members, attendance, dashboard) + security
  app.test.js        API tests (npm test)
  db.js              Postgres pool, schema/migrations, first-run seeding
  passwords.js       Password hashing (scrypt)
  reset-password.js  `npm run reset-password`
  import-sqlite.js   `npm run import-sqlite`
  seed-members.js    Members from the handwritten form
client/
  index.html
  public/            logo.png, icon.svg (app icon)
  src/
    App.jsx          Auth gate + routes
    pages/           Dashboard, TakeAttendance, MonthlySheet, Members, Users, Login
    components/      Layout, EthDatePicker, modals/toasts, UI primitives
    lib/ethiopian.js Ethiopian ↔ Gregorian calendar conversion
    styles.css       Design system
```

Dates are stored as Gregorian `DATE` values. The browser converts them to the Ethiopian
calendar for display.
