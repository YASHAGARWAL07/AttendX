# REST API

All paths start with `/api`. Bodies and responses are JSON. Errors look like `{ "error": "message" }`.

Every `POST`, `PUT`, `PATCH` and `DELETE` needs an `X-CSRF-Token` header taken from `GET /auth/csrf`.
Request a new token after registering, logging in, logging out or changing the password.

Everything except `/health`, `/auth/*`, `/catalog`, `/info/*`, and `/feedback` (optional auth) requires the session cookie. Admin endpoints under `/admin/*` require the separate `attendx_admin_session` cookie.

| Method and path | Body / query |
| --- | --- |
| `GET /health` | |
| `GET /catalog` | returns nested `{ schools: [{ id, name, departments: [{ id, name, programs: [{ id, name, semesters }] }] }] }` |
| `GET /info/announcements` | returns active, non-expired broadcast announcements |
| `GET /info/holidays` | returns university holidays/exams ordered by date |
| `GET /auth/csrf` | returns `{ csrfToken }` |
| `POST /auth/send-otp` | `name, enrollment` — derives `<enrollment>@curaj.ac.in`, rejects duplicates (`409`), sends 6-digit OTP |
| `POST /auth/register` | `name, password`, plus `enrollment` (requires `department` + 6-digit `otp`, derives `<enrollment>@curaj.ac.in`), optional `semesterName` and/or `email` |
| `POST /auth/login` | `identifier` (enrollment or email) or `email`, `password` |
| `POST /auth/forgot-password` | `identifier` (enrollment or email) — sends 6-digit reset OTP if `BREVO_API_KEY` is configured |
| `POST /auth/reset-password` | `identifier, otp, newPassword` |
| `POST /auth/logout` | |
| `GET /auth/me` | returns `{ user }`, which is `null` when signed out |
| `PATCH /profile` | locked for verified students (`403` on edits to `name`, `department`, or `email`) |
| `PUT /profile/password` | `currentPassword, newPassword` |
| `GET /semesters`, `POST /semesters` | `name, startDate, endDate` |
| `PATCH /semesters/:id`, `DELETE /semesters/:id` | the active semester can't be deleted |
| `POST /semesters/:id/activate` | |
| `GET /subjects`, `POST /subjects` | `name, code, teacher, priorAttended, priorConducted` |
| `GET`, `PATCH`, `DELETE /subjects/:id` | |
| `GET /attendance` | optional `subjectId, from, to` |
| `POST /attendance` | `subjectId, date, slot, status` (`date` cannot be in the future in IST) |
| `PATCH /attendance/:id` | any of `date, slot, status` |
| `DELETE /attendance/:id` | |
| `GET /timetable`, `POST /timetable` | `subjectId, weekday (1 = Monday), startTime, endTime, room` |
| `PATCH`, `DELETE /timetable/:id` | |
| `GET /notifications` | |
| `PATCH /notifications/:id/read`, `POST /notifications/read-all` | |
| `POST /feedback` | `category ('general' \| 'bug' \| 'feature' \| 'curriculum'), rating (1–5 or null), message` — works signed in or anonymous |

## Admin Endpoints (`/admin/*`)

| Method and path | Purpose |
| --- | --- |
| `GET /admin/me`, `POST /admin/login`, `POST /admin/logout` | Admin auth status, login (`adminLoginLimiter`), and logout |
| `GET /admin/overview`, `GET /admin/analytics` | KPIs, students, feedback, audit logs, 30-day activity series, and system health |
| `GET`, `PATCH`, `DELETE /admin/students/:id` | View full student detail (semesters + subjects), edit profile/enrollment/email/verification, or delete |
| `POST /admin/students/:id/unlock` | Clear failed-login lockout |
| `POST /admin/students/:id/revoke-sessions` | Bump `token_version` to sign out all devices |
| `POST /admin/students/:id/send-reset` | Send a password-reset OTP email to the student |
| `POST /admin/students/:id/semesters`, `PATCH/DELETE /admin/semesters/:id` | Manage a student's semesters |
| `POST /admin/students/:id/subjects`, `PATCH/DELETE /admin/subjects/:id` | Manage a student's subjects |
| `GET /admin/catalog`, `POST /admin/catalog/seed` | Read or seed schools, departments, and programs |
| `POST/PATCH/DELETE /admin/catalog/schools\|departments\|programs` | Full CRUD for CURAJ catalog |
| `GET/POST /admin/announcements`, `PATCH/DELETE /admin/announcements/:id` | Broadcast banner management |
| `GET/POST /admin/holidays`, `POST /admin/holidays/seed`, `PATCH/DELETE /admin/holidays/:id` | Central university holidays management |
| `PATCH/DELETE /admin/feedback/:id` | Update status (`open` / `reviewed` / `resolved`) or delete |
| `GET /admin/export/students`, `GET /admin/export/below-75`, `GET /admin/export/audit` | Formula-safe CSV exports (`below-75` accepts optional `?department=...`) |

Subjects, attendance, timetable and notifications lists cover the active semester.
Another student's item always answers `404`.
