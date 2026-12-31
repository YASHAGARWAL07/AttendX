<p align="center">
  <img src="frontend/public/attendx-icon.png" alt="AttendX Logo" width="88" />
</p>

# AttendX

**Stay aware. Stay eligible.**  
A full-stack, subject-wise attendance tracker and planner built for students of **Central University of Rajasthan (CURAJ)**.

### Live Links
| Resource | URL |
| --- | --- |
| **Web App** | [https://attendx-curaj.onrender.com](https://attendx-curaj.onrender.com/) |
| **Admin Panel** | [https://attendx-curaj.onrender.com/admin](https://attendx-curaj.onrender.com/admin) |
| **API Health Check** | [https://attendx-curaj.onrender.com/api/health](https://attendx-curaj.onrender.com/api/health) |
| **Project Docs** | [https://attendx-curaj.onrender.com/docs](https://attendx-curaj.onrender.com/docs) |

AttendX is designed around one strict rule enforced everywhere — in the UI, calculations, REST API, and PostgreSQL schema:

> **Every subject must independently maintain at least 75% attendance.**  
> Overall semester attendance is displayed only as supplementary information and never compensates for a subject below 75%.

---

## Table of Contents

- [Features](#features)
- [Attendance Calculation Rules](#attendance-calculation-rules)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Database Schema & Migrations](#database-schema--migrations)
- [API Overview](#api-overview)
- [Local Setup](#local-setup)
- [Environment Variables](#environment-variables)
- [Commands](#commands)
- [Admin Panel (`/admin`)](#admin-panel-admin)
- [Deployment (Render + Neon)](#deployment-render--neon)
- [Security](#security)
- [Documentation & Links](#documentation--links)

---

## Features

### For Students
- **CURAJ Student Onboarding & Authentication**
  - Sign up with your CURAJ enrollment number (e.g. `2024BTCSE000`). Your email is derived automatically as `<enrollment>@curaj.ac.in`.
  - **One-time 6-digit email OTP verification** on registration to confirm university student identity.
  - Subsequent logins use only your enrollment number (or email) and password, with a **persistent 30-day session**.
  - **OTP-based Forgot / Reset Password** flow (isolated from registration OTPs).
  - Cascading **School → Department → Program → Semester** dropdowns covering all **14 official CURAJ schools and 37 departments**.
  - Strict database uniqueness prevents duplicate enrollment numbers or emails.
- **Subject-Wise Attendance Tracking**
  - Independent 75% tracking per subject with clear statuses: `Eligible`, `Eligible · Limit`, `Below 75%`, and `No data`.
  - **Prefilled & editable CURAJ subjects** — import a semester syllabus, rename/edit rows inline, remove electives, or add custom courses.
  - Mid-semester starting counts (`priorAttended` / `priorConducted`).
  - Live **search, filter chips** (`All`, `Eligible`, `At limit`, `Below 75%`), **sorting**, and **card / compact table** view toggle.
  - **Cancelled / Holiday** class marking — excluded from attended/conducted totals, streaks, and monthly trends.
- **Daily Tracking & Planning**
  - **Dashboard** with live date and time clock, subject-wise eligibility cards (with subtle status colors and progress bars), supplementary overall attendance, streak counter, upcoming class reminder banner, and quick **Present / Absent / Cancelled** marking right on each card.
  - **Timetable** with weekly schedule, clash detection, one-tap **Present / Absent / Cancelled** marking, and **"Mark all present / Mark holiday"** bulk day actions.
  - **Attendance Calendar** + **Academic & Holidays Calendar** — tap any past or current date to mark or update any subject directly (even without a timetable), view 2026–2027 reference holidays, semester milestones, and custom exam dates.
  - **Strict attendance safeguards** — future dates cannot be marked in advance (blocked in both UI and IST backend check), editing previous attendance asks for confirmation before saving, every invalid action shows a clear message, and a one-tap **Undo** button appears in toasts after marking, changing, or deleting a record.
  - **Bunk Calculator** — written in plain, everyday student language to simulate skipping or attending classes per subject against the fixed 75% rule.
  - **Plan Remaining Classes** — enter how many more classes are left (or estimated) on any subject's detail page to see exactly how many you can safely miss and how many you must attend (also previewed on each dashboard card).
  - **Analytics & Reports** — dark-mode-aware Recharts bar & monthly trend charts, subject performance table, **CSV export**, and **print-ready PDF** report.
  - **Notifications** — dedicated `/notifications` page and top-bar popover for `Below 75%`, `Eligible · Limit`, and `Recovered` alerts.
- **Account & UX**
  - **Locked verified profile** — Enrollment Number, Name, Department, and Email are read-only on both frontend and backend once registered; contact admin for corrections.
  - **Auto-prefilled semester** — initial semester name is automatically prefilled from signup program/semester details (and shown in the top bar).
  - **Light & Dark Mode** toggle next to the notification bell and profile avatar.
  - Responsive layout with a **mobile bottom navigation bar** (`Home`, `Subjects`, `Schedule`, `Calc`, `Calendar`).
  - **Skeleton loaders**, styled confirmation modals (no browser `confirm()` popups), password strength indicator, and subtle hover/entrance animations.
  - **Installable PWA** (`manifest.webmanifest` + `attendx-icon.png` + service worker that never caches `/api/*`).
  - **About** (`/about`, also linked above Log out in the sidebar), detailed student-friendly **Documentation** (`/docs`), and **Feedback** (`/feedback`) pages.

### For Administrators (`/admin`)
- Separate cookie-authenticated admin dashboard (`ADMIN_USERNAME` + `ADMIN_PASSWORD`), accessible via `/admin` or the subtle **Admin login** link under the login form.
- Platform KPIs (**Students**, **Verified**, **Below 75%**, **Subjects**, **Marks recorded**, **Feedback**), department distribution bars, **14/30-day activity chart** (daily signups & marks recorded), and **System Health** card (Neon DB latency, Brevo status, OTPs sent in 24h, failed admin logins, locked accounts).
- **Students & Data Management**: search, filter (`All` / `Verified` / `Below 75%` / `Locked`), department filter, pagination (20/page), edit enrollment/email/name/department/verification, **add or delete a student's semesters and subjects**, unlock accounts, revoke active sessions, **send password-reset OTP email**, delete accounts, and export **All Students CSV** or **Below-75% Report CSV** (by department).
- **Schools & Programs Catalog**: add, edit, and delete CURAJ schools, departments, programs, and semester counts (`1–12`) stored in PostgreSQL, synced automatically to signup dropdowns. Includes one-click seed for all **14 schools, 37 departments, and 63 programs**.
- **Broadcast Announcements**: publish notice banners (`info` / `warning` / `success`) with optional expiry dates and live/hidden toggles shown at the top of every student's dashboard with a dismiss button.
- **Central University Holidays**: manage official CURAJ holidays/exams in PostgreSQL (with one-click 2026–2027 seed), synced automatically to every student's Attendance Calendar.
- **Feedback Workflow**: filter by category and status, mark submissions as `Open` / `Reviewed` / `Resolved`, or delete entries.
- **Persistent Audit Log**: paginated log (25/page) with **CSV export** recording every admin login (success & failure), edit, unlock, reset request, revocation, deletion, and export with timestamp and IP.

---

## Attendance Calculation Rules

Implemented once in [`shared/attendance.ts`](shared/attendance.ts) using exact integer arithmetic so both frontend and backend always agree and rounding never produces false eligibility.

With **A** = classes attended and **C** = classes conducted (cancelled classes excluded), fixed threshold **R = 75%**:

| Metric | Formula | Notes |
| --- | --- | --- |
| Percentage | `(A / C) × 100` | Floored to 1 decimal (`74.99%` → `74.9%`, never `75%`) |
| Eligibility | `100 × A ≥ 75 × C` | Exact integer check; `75%` counts as eligible |
| Safe absences allowed | `max(0, floor((100A − 75C) / 75))` | Never negative |
| Classes needed to recover | `max(0, ceil((75C − 100A) / 25))` | Consecutive classes needed to reach `75%` |

Verified boundary cases:

| Attended | Total | Percentage | Status |
| ---: | ---: | ---: | --- |
| 15 | 20 | 75% | Eligible · Limit (0 spares) |
| 14 | 20 | 70% | Below 75% (attend next 4) |
| 16 | 20 | 80% | Eligible (can miss 1) |
| 0 | 0 | — | No data |
| 30 | 40 | 75% | Eligible · Limit (0 spares) |
| 29 | 40 | 72.5% | Below 75% (attend next 4) |

---

## Tech Stack

- **Frontend:** React 19, Vite 8, TypeScript, React Router v7, Recharts, Lucide React, `@fontsource/playfair-display`, `@fontsource/inter`, custom CSS design tokens
- **Backend:** Node.js (`>=22.12`), Express 5, TypeScript, Zod v4, `bcryptjs`, `jsonwebtoken`, Helmet, CORS, `express-rate-limit`
- **Database:** **Neon PostgreSQL** (`pg` connection pool with verified TLS and sequential SQL migrations)
- **Email:** Brevo REST API v3 (for registration & password-reset OTPs)
- **Deployment:** Render blueprint (`render.yaml`) — single Node service serving both `/api` and the built React SPA

---

## Project Structure

```text
AttendX/
├── backend/
│   ├── db/
│   │   ├── migrations/           # Sequential SQL migrations (001 through 010)
│   │   └── schema.sql            # Full reference PostgreSQL schema
│   ├── src/
│   │   ├── config/               # Zod env validation, Neon pg.Pool, migration runner
│   │   ├── controllers/          # HTTP handlers for each resource
│   │   ├── middleware/           # Auth, admin auth, CSRF, Helmet/CORS/rate limits, errors
│   │   ├── routes/               # Express routers (/auth, /subjects, /admin, ...)
│   │   ├── services/             # Business logic & parameterized SQL queries
│   │   ├── utils/                # Cookies, errors, params, Brevo OTP email sender
│   │   ├── validators/           # Zod request schemas
│   │   ├── app.ts                # Express app assembly & production SPA serving
│   │   └── server.ts             # Startup DB check, listener & graceful shutdown
│   └── tests/api.test.ts         # End-to-end API tests (wipes TEST_DATABASE_URL)
├── frontend/
│   ├── public/                   # attendx-icon.png, attendx-logo.jpg, manifest.webmanifest, sw.js, yash-photo.jpeg
│   └── src/
│       ├── components/           # Cards, modals, forms, calendar, ThemeToggle, settings/*
│       ├── context/              # AuthContext, DataContext, ToastContext
│       ├── data/                 # 14 CURAJ schools, 37 depts, programs, curriculum, holidays
│       ├── hooks/                # useAction (busy/error/toast helper)
│       ├── layouts/              # AppLayout (sidebar, top bar, mobile bottom nav)
│       ├── pages/                # Dashboard, Subjects, Tracker, Calculator, Timetable,
│       │                         # Calendar, Analytics (lazy), Notifications, Settings,
│       │                         # About, Docs, Feedback, Admin, Auth, ResetPassword, Landing
│       ├── services/api.ts       # Fetch wrapper with CSRF refresh & 401 expiry handling
│       ├── styles/               # base.css (tokens + dark mode + print), layout.css, pages.css
│       └── utils/                # Date helpers, insights, CSV/PDF report export
├── shared/
│   ├── attendance.ts             # Fixed 75% integer math & formatting
│   └── types.ts                  # Shared API response TypeScript types
├── tests/
│   ├── attendance.test.ts        # Unit tests for fixed-75% calculations
│   └── insights.test.ts          # Unit tests for streaks, trends, cancelled & upcoming classes
├── docs/                         # API.md & DESIGN.md
├── scripts/setup-env.js          # Creates backend/.env with random JWT_SECRET
├── render.yaml                   # Render blueprint for one-click deployment
└── package.json                  # npm workspaces root scripts
```

---

## Database Schema & Migrations

Applied in order automatically via `npm run db:migrate`:

| Migration | Description |
| --- | --- |
| `001_init.sql` | `users`, `semesters`, `subjects`, `attendance_records`, `timetable`, `notifications` with composite ownership foreign keys |
| `002_fixed_75_threshold.sql` | Enforces `CHECK (threshold = 75)` on `semesters` and adds `'recovered'` notification type |
| `003_curaj_auth.sql` | Adds unique `enrollment`, `department`, `failed_logins`, `locked_until`, and `password_reset_tokens` |
| `004_cancelled_classes.sql` | Adds `'cancelled'` status to `attendance_records` |
| `005_email_otp.sql` | Adds `email_verified` and `email_otps` (HMAC-hashed 6-digit OTPs) |
| `006_reset_otp.sql` | Adds `purpose` (`'register' \| 'reset'`) to isolate signup and reset OTPs |
| `007_feedback.sql` | Adds `feedback` table (supports signed-in and anonymous submissions) |
| `008_admin_audit_logs.sql` | Adds `admin_audit_logs` table for `/admin` accountability |
| `009_curaj_catalog.sql` | Adds `curaj_schools`, `curaj_departments`, and `curaj_programs` (dynamic signup catalog) |
| `010_admin_suite.sql` | Adds `announcements`, `university_holidays`, and `feedback.status` workflow column |

---

## API Overview

All paths are prefixed with `/api`. State-changing requests require the `X-CSRF-Token` header from `GET /api/auth/csrf`. See [`docs/API.md`](docs/API.md) for full details.

- **Health:** `GET /health`
- **Auth:** `GET /auth/csrf`, `POST /auth/send-otp`, `POST /auth/register`, `POST /auth/login`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/logout`, `GET /auth/me`
- **Profile:** `PATCH /profile`, `PUT /profile/password`
- **Semesters:** `GET/POST /semesters`, `PATCH/DELETE /semesters/:id`, `POST /semesters/:id/activate`
- **Subjects:** `GET/POST /subjects`, `GET/PATCH/DELETE /subjects/:id`
- **Attendance:** `GET/POST /attendance`, `PATCH/DELETE /attendance/:id`
- **Timetable:** `GET/POST /timetable`, `PATCH/DELETE /timetable/:id`
- **Notifications:** `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`
- **Public Catalog & Info:** `GET /catalog`, `GET /info/announcements`, `GET /info/holidays`
- **Feedback:** `POST /feedback`
- **Admin:** `GET /admin/me`, `POST /admin/login`, `POST /admin/logout`, `GET /admin/overview`, `GET /admin/analytics`, `GET/PATCH/DELETE /admin/students/:id`, `POST /admin/students/:id/unlock`, `POST /admin/students/:id/revoke-sessions`, `POST /admin/students/:id/send-reset`, `POST /admin/students/:id/semesters`, `PATCH/DELETE /admin/semesters/:id`, `POST /admin/students/:id/subjects`, `PATCH/DELETE /admin/subjects/:id`, `/admin/catalog/*` (schools, departments, programs, seed), `/admin/announcements/*`, `/admin/holidays/*`, `PATCH/DELETE /admin/feedback/:id`, `GET /admin/export/students`, `GET /admin/export/below-75`, `GET /admin/export/audit`

---

## Local Setup

Requires **Node.js `>=22.12`** and a **Neon PostgreSQL** database.

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Generate `backend/.env`:**
   ```bash
   npm run setup
   ```
   Open `backend/.env` and set your **dedicated Neon PostgreSQL** connection string (`?sslmode=require`), and optionally `BREVO_API_KEY`, `SENDER_EMAIL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD`.
   *(In local dev without `BREVO_API_KEY`, OTPs are printed to the backend terminal.)*
3. **Run database migrations:**
   ```bash
   npm run db:migrate
   ```
4. **Start dev servers** (API on `http://localhost:4000`, web app on `http://localhost:5173`):
   ```bash
   npm run dev
   ```

---

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Neon PostgreSQL pooled URL (`postgresql://...?sslmode=require`) |
| `JWT_SECRET` | Yes | Random secret (32+ chars; auto-generated by `npm run setup` or Render) |
| `NODE_ENV` | Yes | `development`, `production`, or `test` |
| `PORT` | No | Server port (default `4000`) |
| `ALLOWED_ORIGINS` | Yes (prod) | Comma-separated allowed HTTPS origins (no trailing slash) |
| `COOKIE_SAMESITE` | No | `lax` (default) or `strict` |
| `AUTH_RATE_LIMIT` | No | Auth requests per IP per 15 min (default `10`) |
| `TRUST_PROXY` | Yes (prod) | Set to `1` behind Render / reverse proxy (`0` locally) |
| `BREVO_API_KEY` | For live OTPs | Brevo REST API v3 key (`xkeysib-...`) |
| `SENDER_EMAIL` | For live OTPs | Verified sender address in Brevo |
| `ADMIN_USERNAME` | For `/admin` | Admin dashboard username |
| `ADMIN_PASSWORD` | For `/admin` | Admin dashboard password (8+ chars) |
| `TEST_DATABASE_URL` | Tests only | Separate PostgreSQL DB for `npm run test:api` (**erased every run**) |

---

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Run backend and frontend concurrently with hot reload |
| `npm run typecheck` | TypeScript check across both `backend` and `frontend` |
| `npm run test:unit` | Run unit tests for calculations & dashboard insights |
| `npm run test:api` | Run end-to-end API tests (**erases `TEST_DATABASE_URL`**) |
| `npm run build` | Build backend (`tsc`) and frontend (`vite build`) |
| `npm start` | Start production server (serves `/api` + built frontend) |
| `npm run db:migrate` | Apply pending SQL migrations from `backend/db/migrations/` |

---

## Admin Panel (`/admin`)

Admin access is disabled (`503`) by default until both `ADMIN_USERNAME` and `ADMIN_PASSWORD` are set. When enabled:
- Uses a separate `HttpOnly`, `SameSite=Strict`, `Secure` (prod) cookie (`attendx_admin_session`, 8-hour expiry).
- Protected by a stricter rate limit (5 attempts / 15 min per IP).
- Logs every action (sign-ins, failed attempts, edits, unlocks, revocations, deletions, CSV exports) in `admin_audit_logs`.
- Never exposes password hashes, OTP hashes, or reset tokens.

---

## Deployment (Render + Neon)

1. Push the repository to GitHub (confirm `backend/.env` is not committed).
2. Create a **dedicated Neon PostgreSQL** project and copy the **pooled** connection string (`?sslmode=require`).
3. In Render, choose **New → Blueprint** and select this repo — Render reads [`render.yaml`](render.yaml).
4. Set `DATABASE_URL`, `ALLOWED_ORIGINS`, `BREVO_API_KEY`, `SENDER_EMAIL`, `ADMIN_USERNAME`, and `ADMIN_PASSWORD` in Render's **Environment** tab (`JWT_SECRET` is auto-generated).
5. In Brevo (**Security → Authorised IPs**), deactivate IP blocking for Render's dynamic outbound IPs.
6. Deploy — Render runs `npm install --include=dev && npm run build`, then `npm run db:migrate && npm start` automatically.
   *(Note: `--include=dev` is required when `NODE_ENV=production` so TypeScript, Vite, and `tsx` are available for building and migrations.)*

---

## Security

- Passwords hashed with `bcryptjs` (cost 12) + constant-time dummy compare.
- Atomic account lockout after 5 consecutive failed logins (30 min).
- 30-day `HS256` JWT in `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies with immediate DB `token_version` revocation on logout, password change, or reset.
- Session-bound HMAC double-submit CSRF protection on all mutations.
- Registration and reset OTPs stored solely as HMAC-SHA256 hashes (10-min expiry, 60s resend cooldown, 5-attempt cap, isolated by `purpose`).
- Parameterized SQL queries, composite foreign keys for tenant isolation, Zod validation, Helmet CSP, `no-referrer` policy, explicit CORS allowlist, and rate limiting.
- Profile details (Enrollment, Name, Department, Email) are locked server-side (`403 Forbidden`) after verification.
- Future attendance dates are rejected server-side using `Asia/Kolkata` (IST) time.
- CSV exports neutralize formula-injection prefixes (`=`, `+`, `-`, `@`, tab, CR).
- Service worker never caches `/api/*` or cross-origin requests.

---

## Documentation & Links

- **Live App:** [attendx-curaj.onrender.com](https://attendx-curaj.onrender.com/)
- **Admin Panel:** [attendx-curaj.onrender.com/admin](https://attendx-curaj.onrender.com/admin)
- **In-app walkthrough:** [attendx-curaj.onrender.com/docs](https://attendx-curaj.onrender.com/docs) (also linked from `/about`)
- **API reference:** [`docs/API.md`](docs/API.md)
- **Contact:** [yashagarwal.connect@gmail.com](mailto:yashagarwal.connect@gmail.com)
- **Design notes:** [`docs/DESIGN.md`](docs/DESIGN.md)

Made with ❤️ for CURAJ students by [Yash Agarwal](https://yashagarwalportfolio-roan.vercel.app/).
