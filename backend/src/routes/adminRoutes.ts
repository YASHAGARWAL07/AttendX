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
import { adminCatalogRoutes } from './adminCatalogRoutes.js';
import { adminSuiteRoutes } from './adminSuiteRoutes.js';

const adminLoginSchema = z.object({
  username: z.string().trim().min(1).max(60),
  password: z.string().min(1).max(200),
});

const studentUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    enrollment: z.string().trim().max(30).nullable().optional(),
    email: z.string().trim().toLowerCase().pipe(z.email().max(254)).optional(),
    department: z.string().trim().max(120).optional(),
    emailVerified: z.boolean().optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'No changes provided' });

const adminSemesterSchema = z.object({
  name: z.string().trim().min(1).max(60),
  startDate: z.iso.date().nullable().optional(),
  endDate: z.iso.date().nullable().optional(),
});

const adminSubjectCreateSchema = z.object({
  semesterId: z.number().int().positive(),
  name: z.string().trim().min(1).max(80),
  code: z.string().trim().max(20).optional(),
  teacher: z.string().trim().max(60).optional(),
  priorAttended: z.number().int().min(0).max(1000).optional(),
  priorConducted: z.number().int().min(0).max(1000).optional(),
});

const adminSubjectUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    code: z.string().trim().max(20).optional(),
    teacher: z.string().trim().max(60).optional(),
    priorAttended: z.number().int().min(0).max(1000).optional(),
    priorConducted: z.number().int().min(0).max(1000).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'No changes provided' });

const csvCell = (value: string | number | boolean | null | undefined) => {
  const s = value === null || value === undefined ? '' : String(value);
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replaceAll('"', '""')}"`;
};

export const adminRoutes = Router()
  .use('/catalog', adminCatalogRoutes)
  .use(adminSuiteRoutes)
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
        COUNT(DISTINCT s.id)::int AS "subjectCount",
        EXISTS (
          SELECT 1
          FROM subjects s2
          JOIN semesters m2 ON m2.id = s2.semester_id AND m2.is_active
          LEFT JOIN attendance_records a2 ON a2.subject_id = s2.id
          WHERE s2.user_id = u.id
          GROUP BY s2.id
          HAVING (s2.prior_conducted + COUNT(a2.id) FILTER (WHERE a2.status IN ('present', 'absent'))) > 0
             AND 100 * (s2.prior_attended + COUNT(a2.id) FILTER (WHERE a2.status = 'present'))
                 < 75 * (s2.prior_conducted + COUNT(a2.id) FILTER (WHERE a2.status IN ('present', 'absent')))
        ) AS "below75"
      FROM users u
      LEFT JOIN subjects s ON s.user_id = u.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
      LIMIT 1000
    `);

    const feedback = await query(`
      SELECT
        f.id,
        f.category,
        f.rating,
        f.message,
        f.status,
        f.created_at AS "createdAt",
        u.name AS "userName",
        u.enrollment AS "userEnrollment"
      FROM feedback f
      LEFT JOIN users u ON u.id = f.user_id
      ORDER BY f.created_at DESC
      LIMIT 500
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

    const semesters = await query<{
      id: number;
      name: string;
      startDate: string | null;
      endDate: string | null;
      isActive: boolean;
    }>(`
      SELECT
        id,
        name,
        start_date AS "startDate",
        end_date AS "endDate",
        is_active AS "isActive"
      FROM semesters
      WHERE user_id = $1
      ORDER BY is_active DESC, id DESC
    `, [id]);

    const subjectRows = await query<{
      id: number;
      semesterId: number;
      name: string;
      code: string;
      teacher: string;
      priorAttended: number;
      priorConducted: number;
      semesterName: string;
      isActiveSemester: boolean;
      attended: number;
      conducted: number;
    }>(`
      SELECT
        s.id,
        s.semester_id AS "semesterId",
        s.name,
        s.code,
        s.teacher,
        s.prior_attended AS "priorAttended",
        s.prior_conducted AS "priorConducted",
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

    res.json({ student, semesters, subjects });
  })
  .patch('/students/:id', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const patch = studentUpdateSchema.parse(req.body);
    const [current] = await query<{
      id: number;
      name: string;
      enrollment: string | null;
      email: string;
      department: string;
      email_verified: boolean;
    }>('SELECT id, name, enrollment, email, department, email_verified FROM users WHERE id = $1', [id]);
    if (!current) throw notFound('Student');

    const nextName = patch.name ?? current.name;
    const nextEnrollment = patch.enrollment !== undefined
      ? (patch.enrollment ? patch.enrollment.toUpperCase().replace(/\s+/g, '') : null)
      : current.enrollment;
    const nextEmail = patch.email ?? current.email;
    const nextDepartment = patch.department ?? current.department;
    const nextVerified = patch.emailVerified ?? current.email_verified;

    await query(
      `UPDATE users
       SET name = $2, enrollment = $3, email = $4, department = $5, email_verified = $6, updated_at = now()
       WHERE id = $1`,
      [id, nextName, nextEnrollment, nextEmail, nextDepartment, nextVerified],
    ).catch((err: { code?: string }) => {
      if (err.code === '23505') throw new HttpError(409, 'Another account already uses that enrollment number or email.');
      throw err;
    });
    await logAdminAction(
      req,
      'student_updated',
      'user',
      id,
      `Updated fields: ${Object.keys(patch).join(', ')}`,
    );
    res.json({
      id,
      name: nextName,
      enrollment: nextEnrollment,
      email: nextEmail,
      department: nextDepartment,
      emailVerified: nextVerified,
    });
  })
  // Admin management of a student's semesters
  .post('/students/:id/semesters', requireAdmin, async (req, res) => {
    const userId = idParam(req);
    const [user] = await query('SELECT id FROM users WHERE id = $1', [userId]);
    if (!user) throw notFound('Student');
    const data = adminSemesterSchema.parse(req.body);
    const [row] = await query<{ id: number; name: string }>(
      `INSERT INTO semesters (user_id, name, start_date, end_date, is_active)
       VALUES ($1, $2, $3, $4, false)
       RETURNING id, name`,
      [userId, data.name, data.startDate ?? null, data.endDate ?? null],
    );
    await logAdminAction(req, 'student_semester_created', 'semester', row.id, `User #${userId}: ${data.name}`);
    res.status(201).json(row);
  })
  .patch('/semesters/:id', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const data = adminSemesterSchema.partial().parse(req.body);
    const [current] = await query<{ id: number; name: string; start_date: string | null; end_date: string | null }>(
      'SELECT id, name, start_date, end_date FROM semesters WHERE id = $1',
      [id],
    );
    if (!current) throw notFound('Semester');
    const nextName = data.name ?? current.name;
    const nextStart = data.startDate !== undefined ? data.startDate : current.start_date;
    const nextEnd = data.endDate !== undefined ? data.endDate : current.end_date;
    const [row] = await query(
      `UPDATE semesters SET name = $2, start_date = $3, end_date = $4 WHERE id = $1
       RETURNING id, name, start_date AS "startDate", end_date AS "endDate", is_active AS "isActive"`,
      [id, nextName, nextStart, nextEnd],
    );
    await logAdminAction(req, 'student_semester_updated', 'semester', id, nextName);
    res.json(row);
  })
  .delete('/semesters/:id', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const [current] = await query<{ id: number; user_id: number; name: string; is_active: boolean }>(
      'SELECT id, user_id, name, is_active FROM semesters WHERE id = $1',
      [id],
    );
    if (!current) throw notFound('Semester');
    const [{ count }] = await query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM semesters WHERE user_id = $1',
      [current.user_id],
    );
    if (count <= 1) throw new HttpError(400, "Cannot delete a student's only semester.");
    await query('DELETE FROM semesters WHERE id = $1', [id]);
    if (current.is_active) {
      await query(
        `UPDATE semesters SET is_active = true
         WHERE id = (SELECT id FROM semesters WHERE user_id = $1 ORDER BY id DESC LIMIT 1)`,
        [current.user_id],
      );
    }
    await logAdminAction(req, 'student_semester_deleted', 'semester', id, current.name);
    res.status(204).end();
  })
  // Admin management of a student's subjects
  .post('/students/:id/subjects', requireAdmin, async (req, res) => {
    const userId = idParam(req);
    const data = adminSubjectCreateSchema.parse(req.body);
    const [sem] = await query('SELECT id FROM semesters WHERE id = $1 AND user_id = $2', [data.semesterId, userId]);
    if (!sem) throw notFound('Semester');
    const priorAttended = data.priorAttended ?? 0;
    const priorConducted = data.priorConducted ?? 0;
    if (priorAttended > priorConducted) {
      throw new HttpError(400, 'Prior attended cannot exceed prior conducted.');
    }
    const [row] = await query<{ id: number; name: string }>(
      `INSERT INTO subjects (user_id, semester_id, name, code, teacher, prior_attended, prior_conducted)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name`,
      [userId, data.semesterId, data.name, data.code ?? '', data.teacher ?? '', priorAttended, priorConducted],
    );
    await logAdminAction(req, 'student_subject_created', 'subject', row.id, `User #${userId}: ${data.name}`);
    res.status(201).json(row);
  })
  .patch('/subjects/:id', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const patch = adminSubjectUpdateSchema.parse(req.body);
    const [current] = await query<{
      id: number;
      name: string;
      code: string;
      teacher: string;
      prior_attended: number;
      prior_conducted: number;
    }>('SELECT id, name, code, teacher, prior_attended, prior_conducted FROM subjects WHERE id = $1', [id]);
    if (!current) throw notFound('Subject');
    const nextName = patch.name ?? current.name;
    const nextCode = patch.code ?? current.code;
    const nextTeacher = patch.teacher ?? current.teacher;
    const nextPriorA = patch.priorAttended ?? current.prior_attended;
    const nextPriorC = patch.priorConducted ?? current.prior_conducted;
    if (nextPriorA > nextPriorC) {
      throw new HttpError(400, 'Prior attended cannot exceed prior conducted.');
    }
    const [row] = await query(
      `UPDATE subjects
       SET name = $2, code = $3, teacher = $4, prior_attended = $5, prior_conducted = $6
       WHERE id = $1
       RETURNING id, name, code, teacher, prior_attended AS "priorAttended", prior_conducted AS "priorConducted"`,
      [id, nextName, nextCode, nextTeacher, nextPriorA, nextPriorC],
    );
    await logAdminAction(req, 'student_subject_updated', 'subject', id, nextName);
    res.json(row);
  })
  .delete('/subjects/:id', requireAdmin, async (req, res) => {
    const id = idParam(req);
    const [row] = await query<{ id: number; name: string }>(
      'DELETE FROM subjects WHERE id = $1 RETURNING id, name',
      [id],
    );
    if (!row) throw notFound('Subject');
    await logAdminAction(req, 'student_subject_deleted', 'subject', id, row.name);
    res.status(204).end();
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
