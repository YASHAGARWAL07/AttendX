import { Router } from 'express';
import { z } from 'zod';
import { formatPercentage, getStats } from '../../../shared/attendance.js';
import { query, transaction } from '../config/db.js';
import { env } from '../config/env.js';
import { logAdminAction, requireAdmin } from '../middleware/adminAuth.js';
import { requestPasswordReset } from '../services/authService.js';
import { HttpError, notFound } from '../utils/errors.js';
import { idParam } from '../utils/params.js';

const csvCell = (value: string | number | boolean | null | undefined) => {
  const s = value === null || value === undefined ? '' : String(value);
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
};

const announcementSchema = z.object({
  title: z.string().trim().min(2).max(120),
  message: z.string().trim().min(2).max(500),
  tone: z.enum(['info', 'warning', 'success']).default('info'),
  expiresAt: z.string().nullable().optional(),
  isActive: z.boolean().default(true),
});

const announcementUpdateSchema = announcementSchema.partial().refine((d) => Object.keys(d).length > 0, {
  message: 'No changes provided',
});

const holidaySchema = z.object({
  date: z.iso.date(),
  title: z.string().trim().min(2).max(140),
  category: z.enum(['holiday', 'exam', 'academic']).default('holiday'),
});

const holidayUpdateSchema = holidaySchema.partial().refine((d) => Object.keys(d).length > 0, {
  message: 'No changes provided',
});

const holidaySeedSchema = z.object({
  holidays: z.array(holidaySchema).min(1).max(200),
});

const feedbackStatusSchema = z.object({
  status: z.enum(['open', 'reviewed', 'resolved']),
});

function parseExpiry(raw?: string | null): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) throw new HttpError(400, 'Invalid expiry date.');
  return d;
}

export const adminSuiteRoutes = Router()
  .use(requireAdmin)
  // --- Announcements ---
  .get('/announcements', async (_req, res) => {
    const announcements = await query(`
      SELECT
        id,
        title,
        message,
        tone,
        expires_at AS "expiresAt",
        is_active AS "isActive",
        created_at AS "createdAt"
      FROM announcements
      ORDER BY created_at DESC
    `);
    res.json({ announcements });
  })
  .post('/announcements', async (req, res) => {
    const data = announcementSchema.parse(req.body);
    const expiresAt = parseExpiry(data.expiresAt);
    const [row] = await query<{ id: number }>(
      `INSERT INTO announcements (title, message, tone, expires_at, is_active)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, title, message, tone, expires_at AS "expiresAt", is_active AS "isActive", created_at AS "createdAt"`,
      [data.title, data.message, data.tone, expiresAt, data.isActive],
    );
    await logAdminAction(req, 'announcement_created', 'announcement', row.id, data.title);
    res.status(201).json(row);
  })
  .patch('/announcements/:id', async (req, res) => {
    const id = idParam(req);
    const patch = announcementUpdateSchema.parse(req.body);
    const [current] = await query<{
      title: string;
      message: string;
      tone: string;
      expires_at: Date | null;
      is_active: boolean;
    }>('SELECT title, message, tone, expires_at, is_active FROM announcements WHERE id = $1', [id]);
    if (!current) throw notFound('Announcement');
    const nextExpiry = patch.expiresAt !== undefined ? parseExpiry(patch.expiresAt) : current.expires_at;
    const [row] = await query(
      `UPDATE announcements
       SET title = $2, message = $3, tone = $4, expires_at = $5, is_active = $6
       WHERE id = $1
       RETURNING id, title, message, tone, expires_at AS "expiresAt", is_active AS "isActive", created_at AS "createdAt"`,
      [
        id,
        patch.title ?? current.title,
        patch.message ?? current.message,
        patch.tone ?? current.tone,
        nextExpiry,
        patch.isActive ?? current.is_active,
      ],
    );
    await logAdminAction(req, 'announcement_updated', 'announcement', id, patch.title ?? current.title);
    res.json(row);
  })
  .delete('/announcements/:id', async (req, res) => {
    const id = idParam(req);
    const [row] = await query<{ title: string }>('DELETE FROM announcements WHERE id = $1 RETURNING title', [id]);
    if (!row) throw notFound('Announcement');
    await logAdminAction(req, 'announcement_deleted', 'announcement', id, row.title);
    res.status(204).end();
  })
  // --- University Holidays ---
  .get('/holidays', async (_req, res) => {
    const holidays = await query(`
      SELECT
        id,
        to_char(holiday_date, 'YYYY-MM-DD') AS date,
        title,
        category,
        created_at AS "createdAt"
      FROM university_holidays
      ORDER BY holiday_date ASC, lower(title) ASC
    `);
    res.json({ holidays });
  })
  .post('/holidays', async (req, res) => {
    const data = holidaySchema.parse(req.body);
    const [row] = await query<{ id: number }>(
      `INSERT INTO university_holidays (holiday_date, title, category)
       VALUES ($1, $2, $3)
       RETURNING id, to_char(holiday_date, 'YYYY-MM-DD') AS date, title, category, created_at AS "createdAt"`,
      [data.date, data.title, data.category],
    ).catch((err: { code?: string }) => {
      if (err.code === '23505') throw new HttpError(409, 'That holiday already exists on this date.');
      throw err;
    });
    await logAdminAction(req, 'holiday_created', 'holiday', row.id, `${data.date} · ${data.title}`);
    res.status(201).json(row);
  })
  .post('/holidays/seed', async (req, res) => {
    const { holidays } = holidaySeedSchema.parse(req.body);
    await transaction(async (client) => {
      for (const h of holidays) {
        await client.query(
          `INSERT INTO university_holidays (holiday_date, title, category)
           VALUES ($1, $2, $3)
           ON CONFLICT (holiday_date, title) DO NOTHING`,
          [h.date, h.title, h.category],
        );
      }
    });
    await logAdminAction(req, 'holidays_seeded', 'holiday', null, `Seeded ${holidays.length} holidays`);
    const rows = await query(`
      SELECT
        id,
        to_char(holiday_date, 'YYYY-MM-DD') AS date,
        title,
        category,
        created_at AS "createdAt"
      FROM university_holidays
      ORDER BY holiday_date ASC, lower(title) ASC
    `);
    res.status(201).json({ holidays: rows });
  })
  .patch('/holidays/:id', async (req, res) => {
    const id = idParam(req);
    const patch = holidayUpdateSchema.parse(req.body);
    const [current] = await query<{ holiday_date: string; title: string; category: string }>(
      `SELECT to_char(holiday_date, 'YYYY-MM-DD') AS holiday_date, title, category
       FROM university_holidays WHERE id = $1`,
      [id],
    );
    if (!current) throw notFound('Holiday');
    const [row] = await query(
      `UPDATE university_holidays SET holiday_date = $2, title = $3, category = $4
       WHERE id = $1
       RETURNING id, to_char(holiday_date, 'YYYY-MM-DD') AS date, title, category, created_at AS "createdAt"`,
      [id, patch.date ?? current.holiday_date, patch.title ?? current.title, patch.category ?? current.category],
    ).catch((err: { code?: string }) => {
      if (err.code === '23505') throw new HttpError(409, 'That holiday already exists on this date.');
      throw err;
    });
    await logAdminAction(req, 'holiday_updated', 'holiday', id, patch.title ?? current.title);
    res.json(row);
  })
  .delete('/holidays/:id', async (req, res) => {
    const id = idParam(req);
    const [row] = await query<{ title: string }>('DELETE FROM university_holidays WHERE id = $1 RETURNING title', [id]);
    if (!row) throw notFound('Holiday');
    await logAdminAction(req, 'holiday_deleted', 'holiday', id, row.title);
    res.status(204).end();
  })
  // --- Send Password-Reset OTP from Admin ---
  .post('/students/:id/send-reset', async (req, res) => {
    const id = idParam(req);
    const [user] = await query<{ id: number; email: string; enrollment: string | null }>(
      'SELECT id, email, enrollment FROM users WHERE id = $1',
      [id],
    );
    if (!user) throw notFound('Student');
    await requestPasswordReset(user.enrollment || user.email);
    await logAdminAction(req, 'student_reset_sent', 'user', id, `Reset OTP requested for ${user.enrollment || user.email}`);
    res.json({ message: 'Password-reset OTP sent if rate limits allow.' });
  })
  // --- Feedback Status ---
  .patch('/feedback/:id', async (req, res) => {
    const id = idParam(req);
    const { status } = feedbackStatusSchema.parse(req.body);
    const [row] = await query(
      'UPDATE feedback SET status = $2 WHERE id = $1 RETURNING id, status',
      [id, status],
    );
    if (!row) throw notFound('Feedback');
    await logAdminAction(req, 'feedback_status_updated', 'feedback', id, `Status → ${status}`);
    res.json(row);
  })
  // --- Activity Charts & System Health ---
  .get('/analytics', async (_req, res) => {
    const started = Date.now();
    await query('SELECT 1');
    const dbLatencyMs = Date.now() - started;

    const [signups, marks, dailyViews, viewTotals, health] = await Promise.all([
      query<{ day: string; count: number }>(`
        SELECT to_char(d::date, 'YYYY-MM-DD') AS day,
               COUNT(u.id)::int AS count
        FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - interval '29 days', (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') AS d
        LEFT JOIN users u ON (u.created_at AT TIME ZONE 'Asia/Kolkata')::date = d::date
        GROUP BY d
        ORDER BY d ASC
      `),
      query<{ day: string; count: number }>(`
        SELECT to_char(d::date, 'YYYY-MM-DD') AS day,
               COUNT(a.id)::int AS count
        FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - interval '29 days', (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') AS d
        LEFT JOIN attendance_records a ON (a.created_at AT TIME ZONE 'Asia/Kolkata')::date = d::date
        GROUP BY d
        ORDER BY d ASC
      `),
      query<{ day: string; count: number }>(`
        SELECT to_char(d::date, 'YYYY-MM-DD') AS day,
               COALESCE(v.views, 0)::int AS count
        FROM generate_series((now() AT TIME ZONE 'Asia/Kolkata')::date - interval '29 days', (now() AT TIME ZONE 'Asia/Kolkata')::date, interval '1 day') AS d
        LEFT JOIN site_views v ON v.view_date = d::date
        ORDER BY d ASC
      `),
      query<{ totalViews: number; viewsToday: number; viewsLast7Days: number }>(`
        SELECT
          COALESCE(SUM(views), 0)::int AS "totalViews",
          COALESCE(SUM(views) FILTER (WHERE view_date = (now() AT TIME ZONE 'Asia/Kolkata')::date), 0)::int AS "viewsToday",
          COALESCE(SUM(views) FILTER (WHERE view_date > (now() AT TIME ZONE 'Asia/Kolkata')::date - interval '7 days'), 0)::int AS "viewsLast7Days"
        FROM site_views
      `),
      query<{ otpsLast24h: number; failedAdminLogins24h: number; activeLocked: number }>(`
        SELECT
          (SELECT COUNT(*)::int FROM email_otps WHERE created_at > now() - interval '24 hours') AS "otpsLast24h",
          (SELECT COUNT(*)::int FROM admin_audit_logs WHERE action = 'login_failed' AND created_at > now() - interval '24 hours') AS "failedAdminLogins24h",
          (SELECT COUNT(*)::int FROM users WHERE locked_until IS NOT NULL AND locked_until > now()) AS "activeLocked"
      `),
    ]);

    const marksMap = new Map(marks.map((m) => [m.day, m.count]));
    const viewsMap = new Map(dailyViews.map((v) => [v.day, v.count]));
    const activity = signups.map((s) => ({
      day: s.day,
      signups: s.count,
      marks: marksMap.get(s.day) ?? 0,
      views: viewsMap.get(s.day) ?? 0,
    }));

    res.json({
      activity,
      views: viewTotals[0] ?? { totalViews: 0, viewsToday: 0, viewsLast7Days: 0 },
      health: {
        dbOk: true,
        dbLatencyMs,
        brevoConfigured: Boolean(env.BREVO_API_KEY),
        senderEmail: env.SENDER_EMAIL ? true : false,
        ...health[0],
      },
    });
  })
  // --- Below-75% Students Report CSV Export ---
  .get('/export/below-75', async (req, res) => {
    const department = typeof req.query.department === 'string' ? req.query.department.trim() : '';
    const rows = await query<{
      name: string;
      enrollment: string | null;
      email: string;
      department: string;
      semesterName: string;
      subjectName: string;
      subjectCode: string;
      attended: number;
      conducted: number;
    }>(`
      SELECT
        u.name,
        u.enrollment,
        u.email,
        u.department,
        m.name AS "semesterName",
        s.name AS "subjectName",
        s.code AS "subjectCode",
        s.prior_attended + COUNT(a.id) FILTER (WHERE a.status = 'present')::int AS attended,
        s.prior_conducted + COUNT(a.id) FILTER (WHERE a.status IN ('present', 'absent'))::int AS conducted
      FROM subjects s
      JOIN users u ON u.id = s.user_id
      JOIN semesters m ON m.id = s.semester_id AND m.is_active
      LEFT JOIN attendance_records a ON a.subject_id = s.id
      WHERE ($1 = '' OR u.department = $1)
      GROUP BY u.id, m.name, s.id
      HAVING (s.prior_conducted + COUNT(a.id) FILTER (WHERE a.status IN ('present', 'absent'))) > 0
         AND 100 * (s.prior_attended + COUNT(a.id) FILTER (WHERE a.status = 'present'))
             < 75 * (s.prior_conducted + COUNT(a.id) FILTER (WHERE a.status IN ('present', 'absent')))
      ORDER BY u.department, u.name, s.name
    `, [department]);

    await logAdminAction(
      req,
      'below75_exported',
      'export',
      null,
      `Exported ${rows.length} rows${department ? ` (${department})` : ''}`,
    );

    const header = [
      'Name',
      'Enrollment',
      'Email',
      'Department',
      'Semester',
      'Subject',
      'Code',
      'Attended',
      'Conducted',
      'Attendance %',
      'Classes Needed for 75%',
    ]
      .map(csvCell)
      .join(',');

    const lines = rows.map((r) => {
      const stats = getStats(r.attended, r.conducted);
      return [
        r.name,
        r.enrollment ?? '',
        r.email,
        r.department,
        r.semesterName,
        r.subjectName,
        r.subjectCode,
        r.attended,
        r.conducted,
        formatPercentage(stats.percentage),
        stats.mustAttend,
      ]
        .map(csvCell)
        .join(',');
    });

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendx-below-75.csv"');
    res.send([header, ...lines].join('\n'));
  })
  // --- Audit Log CSV Export ---
  .get('/export/audit', async (req, res) => {
    const rows = await query<{
      createdAt: string;
      adminUser: string;
      action: string;
      targetType: string;
      targetId: number | null;
      details: string;
      ipAddress: string;
    }>(`
      SELECT
        created_at AS "createdAt",
        admin_user AS "adminUser",
        action,
        target_type AS "targetType",
        target_id AS "targetId",
        details,
        ip_address AS "ipAddress"
      FROM admin_audit_logs
      ORDER BY created_at DESC
      LIMIT 1000
    `);

    await logAdminAction(req, 'audit_exported', 'export', null, `Exported ${rows.length} rows`);

    const header = ['Time', 'Admin', 'Action', 'Target Type', 'Target ID', 'Details', 'IP']
      .map(csvCell)
      .join(',');
    const lines = rows.map((r) =>
      [
        new Date(r.createdAt).toISOString(),
        r.adminUser,
        r.action,
        r.targetType,
        r.targetId ?? '',
        r.details,
        r.ipAddress,
      ]
        .map(csvCell)
        .join(','),
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendx-audit-log.csv"');
    res.send([header, ...lines].join('\n'));
  });
