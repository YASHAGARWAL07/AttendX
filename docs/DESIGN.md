# Design notes

## Attendance rules (`shared/attendance.ts`)

With A attended, C conducted and the mandatory requirement fixed at 75% (T = 75):

| Figure | Formula |
| --- | --- |
| Percentage | `A / C × 100` (none when C = 0) |
| Can still miss | `max(0, floor((100A − 75C) / 75))` |
| Needed to recover | `max(0, ceil((75C − 100A) / 25))` |

These equal `floor(A/0.75 − C)` and `ceil((0.75C − A)/0.25)`, written with integers so that exact
boundaries (such as 15/20 = 75%) aren't lost to floating point.
Percentages are rounded down, so 74.99% never reads as 75%. Eligibility is strictly per subject.

## Database

`users → semesters → subjects → attendance_records / timetable / notifications`

Two tables from the original brief were merged away:

- **enrollments**: each subject belongs to exactly one student and semester, so there is nothing to join.
- **class_sessions**: a session and its attendance mark are one-to-one, so `attendance_records` holds both.

A class is identified by subject, date and `slot` (1st, 2nd... class of that subject that day).
That is unique in the database, which is what stops double marking. The timetable derives the slot
from the order of a subject's classes on that weekday.

`priorAttended` / `priorConducted` let a student start mid-semester. They count towards percentages
but have no dates, so calendar, streak and monthly trend leave them out.

## Security

| Concern | Handling |
| --- | --- |
| Passwords | bcrypt, cost 12 |
| Sessions | 30-day JWT in an HttpOnly, SameSite cookie; Secure in production |
| CSRF | Signed double-submit token bound to the session |
| Isolation | User id comes only from the cookie; every query filters on it; composite foreign keys back this up |
| Input | Zod on every body and query; SQL is always parameterized |
| Abuse | Rate limits on login, registration and password checks |
| Headers and origins | Helmet, explicit CORS allow list |

Known limits:

- Logging out clears the cookie on that device. A copied token stays valid until it expires or the
  password is changed.
- Registration says when an email is already taken.
- Rate limit counters are in memory, so they reset on restart and aren't shared between servers.
