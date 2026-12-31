# AttendX

**Stay aware. Stay eligible.**  
A student-focused attendance management and planning platform built for **Central University of Rajasthan (CURAJ)**.

AttendX enforces one strict, non-negotiable academic rule across every page, calculation, API, and database constraint:

> **Every subject must independently maintain at least 75% attendance.**  
> Overall semester attendance is displayed only as supplementary information and can never compensate for a subject below 75%.

---

## Features

- **CURAJ Student Onboarding**
  - Sign up with your CURAJ enrollment number (e.g. `2024BTCSE000`).
  - Email is automatically derived as `<enrollment>@curaj.ac.in`.
  - One-time 6-digit **email OTP verification** on signup (after that, log in with enrollment/email + password).
  - Persistent **30-day HTTP-only session** so students don't have to re-enter their password on every visit.
  - **OTP-based Forgot / Reset Password** flow (isolated from signup OTPs).
  - Cascading **School → Department → Program → Semester** selection covering all **14 official CURAJ schools and 37 departments**.
  - Strict uniqueness constraints prevent duplicate enrollment numbers or emails in the database.
- **Subject-Wise Attendance Tracking**
  - Independent 75% eligibility tracking per subject (`Eligible`, `Eligible · Limit`, `Below 75%`, `No data`).
  - One-click **Import CURAJ subjects** picker from verified curriculum data (skip duplicates, uncheck electives).
  - Support for mid-semester starting counts (`priorAttended` / `priorConducted`).
  - **Cancelled / Holiday** class marking — excluded from attended/conducted totals, streaks, and monthly trends.
- **Dashboard & Planning**
  - Subject-wise overview leading the page, with supplementary overall attendance.
  - **Upcoming class reminder** banner with quick one-tap marking.
  - **Bunk Calculator** to simulate missing or attending future classes per subject at the fixed 75% rule.
  - **Timetable**, **Attendance Calendar**, and **Academic & Holidays Calendar** (with custom exam/holiday dates and one-click "Mark cancelled").
  - **Analytics** with Recharts comparisons, monthly trends, and **CSV / Print-PDF report export**.
  - **Notifications** page and bell popover for `Below 75%`, `At 75% limit`, and `Recovered` alerts.
- **UX & Polish**
  - **Light & Dark Mode** toggle right next to the profile menu (remembers preference).
  - **About** and **Feedback** pages (feedback persists in PostgreSQL).
  - **PWA support** (`manifest.webmanifest` + minimal service worker that never caches `/api/*`).
  - Responsive desktop and mobile layout with the warm cream / deep navy / saffron palette.

---

## Attendance Calculation Rules (`shared/attendance.ts`)

With **A** classes attended, **C** classes conducted (excluding cancelled classes), and fixed threshold **R = 75%**:

| Metric | Formula |
| --- | --- |
| Percentage | `A / C × 100` (floored to 1 decimal so `74.99%` never displays as `75%`) |
| Eligibility | `100 × A ≥ 75 × C` (exact integer check; `75%` is eligible) |
| Safe absences allowed | `max(0, floor((100A − 75C) / 75))` |
| Classes needed to recover | `max(0, ceil((75C − 100A) / 25))` |

---

## Tech Stack

- **Frontend:** React 19, Vite 8, TypeScript, React Router v7, Recharts, Lucide React, `@fontsource` (Playfair Display & Inter), custom CSS design tokens
- **Backend:** Node.js (`>=22.12`), Express 5, TypeScript, Zod v4, `bcryptjs`, `jsonwebtoken`
- **Database:** **Neon PostgreSQL** (`pg` pool with verified TLS)
- **Email (optional):** Brevo API for registration & password-reset OTPs

---

## Project Structure

```text
AttendX/
├── backend/
│   ├── db/
│   │   ├── migrations/       # Sequential SQL migrations (001 through 007)
│   │   └── schema.sql        # Full reference schema
│   ├── src/
│   │   ├── config/           # Env validation (Zod), Neon pg.Pool, migration runner
│   │   ├── controllers/      # Route handlers
│   │   ├── middleware/       # Auth, CSRF, Helmet/CORS/rate limits, error handler
│   │   ├── routes/           # REST API routes
│   │   ├── services/         # Business logic & parameterized SQL queries
│   │   ├── utils/            # Cookies, errors, params, Brevo OTP email sender
│   │   └── validators/       # Zod schemas
│   └── tests/api.test.ts     # End-to-end API tests (wipes TEST_DATABASE_URL)
├── frontend/
│   ├── public/               # Favicon, PWA manifest, service worker
│   └── src/
│       ├── components/       # UI components, modals, ThemeToggle, settings forms
│       ├── context/          # Auth, Data, Toast contexts
│       ├── data/             # CURAJ schools/departments, curriculum, holidays
│       ├── layouts/          # AppLayout (sidebar + top bar)
│       ├── pages/            # All application pages (Analytics lazy-loaded)
│       ├── services/api.ts   # Fetch wrapper with CSRF & session expiry handling
│       ├── styles/           # Light/dark tokens, layout, page & print styles
│       └── utils/            # Date helpers, insights, CSV/PDF export
├── shared/                   # Fixed-75% math & shared TypeScript types
├── tests/                    # Unit tests for calculations & dashboard logic
├── docs/                     # API.md & DESIGN.md
└── render.yaml               # One-click Render deployment blueprint
```

---

## Local Setup

1. **Install dependencies** (requires Node.js `>=22.12`):
   ```bash
   npm install
   ```
2. **Create `backend/.env`**:
   ```bash
   npm run setup
   ```
   Edit `backend/.env` and set your **dedicated Neon PostgreSQL** connection string:
   ```env
   DATABASE_URL=postgresql://USER:PASSWORD@HOST/DATABASE?sslmode=require
   ```
   *(Optionally add `BREVO_API_KEY` and `SENDER_EMAIL` for live OTP emails. In local dev without Brevo, OTPs are logged to the backend console.)*
3. **Apply database migrations**:
   ```bash
   npm run db:migrate
   ```
4. **Start development servers** (API on `:4000`, web app on `:5173`):
   ```bash
   npm run dev
   ```

---

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Run backend and frontend concurrently with hot reload |
| `npm run typecheck` | Type-check both workspaces |
| `npm run test:unit` | Run unit tests for attendance math & insights |
| `npm run test:api` | Run API integration tests (**erases `TEST_DATABASE_URL`**) |
| `npm run build` | Build backend and frontend for production |
| `npm start` | Start production server (serves API + built frontend) |
| `npm run db:migrate` | Apply pending SQL migrations from `backend/db/migrations/` |

---

## Deployment (Render + Neon)

Use the included [`render.yaml`](render.yaml) blueprint and configure these environment variables:

- `DATABASE_URL` — AttendX's **own** Neon PostgreSQL pooled URL (`?sslmode=require`)
- `JWT_SECRET` — auto-generated by Render (32+ chars, unique to AttendX)
- `ALLOWED_ORIGINS` — your deployed HTTPS origin (e.g. `https://attendx-curaj.onrender.com`)
- `NODE_ENV=production`, `TRUST_PROXY=1`
- `BREVO_API_KEY`, `SENDER_EMAIL` *(optional, separate key from other projects)*

The start command (`npm run db:migrate && npm start`) applies all pending migrations automatically before serving traffic.

---

## Security

- Passwords hashed with `bcryptjs` (cost 12) + constant-time dummy compare.
- Account lockout after 5 consecutive failed logins (atomic DB update, 30 min).
- 30-day `HS256` JWT in `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies with DB `token_version` revocation on logout/password change/reset.
- Session-bound HMAC double-submit CSRF protection on all mutations.
- Registration & reset OTPs stored strictly as HMAC-SHA256 hashes with 10-min expiry, 60s cooldown, and 5-attempt cap.
- Parameterized SQL queries, composite foreign keys for tenant isolation, Zod validation, Helmet CSP, `no-referrer` policy, explicit CORS allowlist, and rate limiting.
- CSV exports neutralize formula-injection prefixes.
- Keep all AttendX credentials and databases strictly separate from any other project.
