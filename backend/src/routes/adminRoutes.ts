import { Router } from 'express';
import { z } from 'zod';
import { formatPercentage, getStats } from '../../../shared/attendance.js';
import { query } from '../config/db.js';
import {
  ADMIN_COOKIE,
  adminCookieOptions,
  hasAdminSession,
  isAdminConfigured,
  logAdminAction,
  requireAdmin,
  startAdminSession,
  verifyAdminCredentials,
} from '../middleware/adminAuth.js';
import { adminLoginLimiter } from '../middleware/security.js';
import { HttpError, notFound } from '../utils/errors.js';
import { idParam } from '../utils/params.js';

const adminLoginSchema = z.object({
  username: z.string().trim().min(1).max(60),
  password: z.string().min(1).max(200),
});

const studentUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    department: z.string().trim().max(120).optional(),
    emailVerified: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'No changes provided' });

const csvCell = (value: string | number | boolean | null | undefined) => {
  const s = value === null || value === undefined ? '' : String(value);
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
};

export const adminRoutes = Router()
  .get('/me', (req, res) => {
    res.json({ configured: isAdminConfigured(), admin: hasAdminSession(req) });
  })
  .post('/login', adminLoginLimiter, async (req, res) => {
    if (!isAdminConfigured()) {
      throw new HttpError(503, 'Admin credentials are not configured in server environment variables.');
    }
    const { username, password } = adminLoginSchema.parse(req.body);
    if (!verifyAdminCredentials(username, password)) {
      await logAdminAction(req, 'login_failed', 'admin', null, `Attempted username: ${username}`);
      throw new HttpError(401, 'Invalid admin username or password.');
    }
    startAdminSession(res);
    await logAdminAction(req, 'login_success', 'admin');
    res.json({ admin: true });
  })
  .post('/logout', async (req, res) => {
    if (hasAdminSession(req)) await logAdminAction(req, 'logout', 'admin');
    res.clearCookie(ADMIN_COOKIE, adminCookieOptions);
    res.status(204).end();
  })
  .get('/overview', requireAdmin, async (_req, res) => {
    const [totals] = await query<{
      totalUsers: number;
      verifiedUsers: number;
      lockedUsers: number;
      totalSubjects: number;
      totalRecords: number;
      totalFeedback: number;
    }>(`
      SELECT
        (SELECT COUNT(*)::int FROM users) AS "totalUsers",
        (SELECT COUNT(*)::int FROM users WHERE email_verified) AS "verifiedUsers",
        (SELECT COUNT(*)::int FROM users WHERE locked_until IS NOT NULL AND locked_until > now()) AS "lockedUsers",
        (SELECT COUNT(*)::int FROM subjects) AS "totalSubjects",
        (SELECT COUNT(*)::int FROM attendance_records) AS "totalRecords",
        (SELECT COUNT(*)::int FROM feedback) AS "totalFeedback"
    `);

    const [atRiskRow] = await query<{ below75Students: number }>(`
      SELECT COUNT(DISTINCT user_id)::int AS "below75Students"
      FROM (
        SELECT s.user_id
        FROM subjects s
        JOIN semesters m ON m.id = s.semester_id AND m.is_active
        LEFT JOIN attendance_records a ON a.subject_id = s.id
        GROUP BY s.id, s.user_id
        HAVING (s.prior_conducted + COUNT(a.id) FILTER (WHERE a.status IN ('present', 'absent'))) > 0
           AND 100 * (s.prior_attended + COUNT(a.id) FILTER (WHERE a.status = 'present'))
               < 75 * (s.prior_conducted + COUNT(a.id) FILTER (WHERE a.status IN ('present', 'absent')))
      ) below
    `);

    const departments = await query<{ department: string; count: number }>(`
      SELECT COALESCE(NULLIF(department, ''), 'Unspecified') AS department, COUNT(*)::int AS count
      FROM users
      GROUP BY 1
      ORDER BY count DESC, department ASC
      LIMIT 30
    `);

    const students = await query(`
      SELECT
        u.id,
        u.name,
        u.enrollment,
        u.email,
        u.department,
        u.email_verified AS "emailVerified",
        (u.locked_until IS NOT NULL AND u.locked_until > now()) AS "isLocked",
        u.failed_logins AS "failedLogins",
        u.created_at AS "createdAt",
        COUNT(DISTINCT s.id)::int AS "subjectCount"
      FROM users u
      LEFT JOIN subjects s ON s.user_id = u.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
      LIMIT 200
    `);

    const feedback = await query(`
      SELECT
        f.id,
        f.category,
        f.rating,
        f.message,
        f.created_at AS "createdAt",
        u.name AS "userName",
        u.enrollment AS "userEnrollment"
      FROM feedback f
      LEFT JOIN users u ON u.id = f.user_id
      ORDER BY f.created_at DESC
      LIMIT 200
    `);

    const auditLogs = await query(`
      SELECT
        id,
        admin_user AS "adminUser",
        action,
        target_type AS "targetType",
        target_id AS "targetId",
        details,
        ip_address AS "ipAddress",
        created_at AS "createdAt"
      FROM admin_audit_logs
      ORDER BY created_at DESC
      LIMIT 100
    `);

    res.json({
      stats: {
        ...totals,
        below75Students: atRiskRow?.below75Students ?? 0,
      },
      departments,
      students,
      feedback,
      auditLogs,
    });
  })
  .get('/students/:id', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const [student] = await query(`
      SELECT
        id,
        name,
        enrollment,
        email,
        department,
        email_verified AS "emailVerified",
        (locked_until IS NOT NULL AND locked_until > now()) AS "isLocked",
        failed_logins AS "failedLogins",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM users
      WHERE id = $1
    `, [id]);
    if (!student) throw notFound('Student');

    const subjectRows = await query<{
      id: number;
      name: string;
      code: string;
      semesterName: string;
      isActiveSemester: boolean;
      attended: number;
      conducted: number;
    }>(`
      SELECT
        s.id,
        s.name,
        s.code,
        m.name AS "semesterName",
        m.is_active AS "isActiveSemester",
        s.prior_attended + COUNT(a.id) FILTER (WHERE a.status = 'present')::int AS attended,
        s.prior_conducted + COUNT(a.id) FILTER (WHERE a.status IN ('present', 'absent'))::int AS conducted
      FROM subjects s
      JOIN semesters m ON m.id = s.semester_id
      LEFT JOIN attendance_records a ON a.subject_id = s.id
      WHERE s.user_id = $1
      GROUP BY s.id, m.name, m.is_active
      ORDER BY m.is_active DESC, lower(s.name)
    `, [id]);

    const subjects = subjectRows.map((row) => ({
      ...row,
      stats: getStats(row.attended, row.conducted),
    }));

    res.json({ student, subjects });
  })
  .patch('/students/:id', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const patch = studentUpdateSchema.parse(req.body);
    const [current] = await query<{ id: number; name: string; department: string; email_verified: boolean }>(
      'SELECT id, name, department, email_verified FROM users WHERE id = $1',
      [id],
    );
    if (!current) throw notFound('Student');

    const nextName = patch.name ?? current.name;
    const nextDepartment = patch.department ?? current.department;
    const nextVerified = patch.emailVerified ?? current.email_verified;

    await query(
      'UPDATE users SET name = $2, department = $3, email_verified = $4, updated_at = now() WHERE id = $1',
      [id, nextName, nextDepartment, nextVerified],
    );
    await logAdminAction(
      req,
      'student_updated',
      'user',
      id,
      `Updated fields: ${Object.keys(patch).join(', ')}`,
    );
    res.json({ id, name: nextName, department: nextDepartment, emailVerified: nextVerified });
  })
  .post('/students/:id/unlock', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const [row] = await query(
      'UPDATE users SET failed_logins = 0, locked_until = NULL, updated_at = now() WHERE id = $1 RETURNING id',
      [id],
    );
    if (!row) throw notFound('Student');
    await logAdminAction(req, 'student_unlocked', 'user', id);
    res.status(204).end();
  })
  .post('/students/:id/revoke-sessions', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const [row] = await query(
      'UPDATE users SET token_version = token_version + 1, updated_at = now() WHERE id = $1 RETURNING id',
      [id],
    );
    if (!row) throw notFound('Student');
    await logAdminAction(req, 'student_sessions_revoked', 'user', id);
    res.status(204).end();
  })
  .delete('/students/:id', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const [row] = await query<{ id: number; enrollment: string | null; email: string }>(
      'DELETE FROM users WHERE id = $1 RETURNING id, enrollment, email',
      [id],
    );
    if (!row) throw notFound('Student');
    await logAdminAction(
      req,
      'student_deleted',
      'user',
      id,
      `Deleted ${row.enrollment || row.email}`,
    );
    res.status(204).end();
  })
  .delete('/feedback/:id', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const [row] = await query('DELETE FROM feedback WHERE id = $1 RETURNING id', [id]);
    if (!row) throw notFound('Feedback');
    await logAdminAction(req, 'feedback_deleted', 'feedback', id);
    res.status(204).end();
  })
  .get('/export/students', requireAdmin, async (req, res) => {
    const rows = await query<{
      name: string;
      enrollment: string | null;
      email: string;
      department: string;
      emailVerified: boolean;
      subjectCount: number;
      totalAttended: number;
      totalConducted: number;
      createdAt: string;
    }>(`
      SELECT
        u.name,
        u.enrollment,
        u.email,
        u.department,
        u.email_verified AS "emailVerified",
        COUNT(DISTINCT s.id)::int AS "subjectCount",
        COALESCE(SUM(s.prior_attended + COALESCE(a.present_count, 0)), 0)::int AS "totalAttended",
        COALESCE(SUM(s.prior_conducted + COALESCE(a.total_count, 0)), 0)::int AS "totalConducted",
        u.created_at AS "createdAt"
      FROM users u
      LEFT JOIN subjects s ON s.user_id = u.id
      LEFT JOIN (
        SELECT
          subject_id,
          COUNT(*) FILTER (WHERE status = 'present')::int AS present_count,
          COUNT(*) FILTER (WHERE status IN ('present', 'absent'))::int AS total_count
        FROM attendance_records
        GROUP BY subject_id
      ) a ON a.subject_id = s.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `);

    await logAdminAction(req, 'students_exported', 'export', null, `Exported ${rows.length} rows`);

    const header = ['Name', 'Enrollment', 'Email', 'Department', 'Verified', 'Subjects', 'Attended', 'Conducted', 'Overall %', 'Joined']
      .map(csvCell)
      .join(',');
    const lines = rows.map((r) =>
      [
        r.name,
        r.enrollment ?? '',
        r.email,
        r.department,
        r.emailVerified ? 'Yes' : 'No',
        r.subjectCount,
        r.totalAttended,
        r.totalConducted,
        r.totalConducted > 0 ? formatPercentage((r.totalAttended / r.totalConducted) * 100) : '—',
        new Date(r.createdAt).toISOString().slice(0, 10),
      ]
        .map(csvCell)
        .join(','),
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="attendx-students.csv"');
    res.send([header, ...lines].join('\n'));
  });
