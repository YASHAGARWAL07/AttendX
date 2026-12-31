# REST API

All paths start with `/api`. Bodies and responses are JSON. Errors look like `{ "error": "message" }`.

Every `POST`, `PUT`, `PATCH` and `DELETE` needs an `X-CSRF-Token` header taken from `GET /auth/csrf`.
Request a new token after registering, logging in, logging out or changing the password.

Everything except `/health` and `/auth/*` requires the session cookie.

| Method and path | Body / query |
| --- | --- |
| `GET /health` | |
| `GET /auth/csrf` | returns `{ csrfToken }` |
| `POST /auth/send-otp` | `name, enrollment` — derives `<enrollment>@curaj.ac.in`, rejects duplicates (`409`), sends 6-digit OTP |
| `POST /auth/register` | `name, password`, plus `enrollment` (requires `department` + 6-digit `otp`, derives `<enrollment>@curaj.ac.in`) and/or `email` |
| `POST /auth/login` | `identifier` (enrollment or email) or `email`, `password` |
| `POST /auth/forgot-password` | `identifier` (enrollment or email) — sends 6-digit reset OTP if `BREVO_API_KEY` is configured |
| `POST /auth/reset-password` | `identifier, otp, newPassword` |
| `POST /auth/logout` | |
| `GET /auth/me` | returns `{ user }`, which is `null` when signed out |
| `PATCH /profile` | `name, email, department, currentPassword` (password only to change email) |
| `PUT /profile/password` | `currentPassword, newPassword` |
| `GET /semesters`, `POST /semesters` | `name, startDate, endDate` |
| `PATCH /semesters/:id`, `DELETE /semesters/:id` | the active semester can't be deleted |
| `POST /semesters/:id/activate` | |
| `GET /subjects`, `POST /subjects` | `name, code, teacher, priorAttended, priorConducted` |
| `GET`, `PATCH`, `DELETE /subjects/:id` | |
| `GET /attendance` | optional `subjectId, from, to` |
| `POST /attendance` | `subjectId, date, slot, status` |
| `PATCH /attendance/:id` | any of `date, slot, status` |
| `DELETE /attendance/:id` | |
| `GET /timetable`, `POST /timetable` | `subjectId, weekday (1 = Monday), startTime, endTime, room` |
| `PATCH`, `DELETE /timetable/:id` | |
| `GET /notifications` | |
| `PATCH /notifications/:id/read`, `POST /notifications/read-all` | |
| `POST /feedback` | `category ('general' | 'bug' | 'feature' | 'curriculum'), rating (1–5 or null), message` — works signed in or anonymous |

Subjects, attendance, timetable and notifications lists cover the active semester.
Another student's item always answers `404`.
