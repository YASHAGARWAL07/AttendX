import { Router } from 'express';
import { z } from 'zod';
import { query, transaction } from '../config/db.js';
import { logAdminAction, requireAdmin } from '../middleware/adminAuth.js';
import { HttpError, notFound } from '../utils/errors.js';
import { idParam } from '../utils/params.js';
import { fetchCatalog } from './catalogRoutes.js';

const nameSchema = z.object({
  name: z.string().trim().min(2, 'must be at least 2 characters').max(150),
});

const departmentCreateSchema = z.object({
  schoolId: z.number().int().positive(),
  name: z.string().trim().min(2, 'must be at least 2 characters').max(150),
});

const departmentUpdateSchema = z
  .object({
    schoolId: z.number().int().positive().optional(),
    name: z.string().trim().min(2).max(150).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'No changes provided' });

const programCreateSchema = z.object({
  departmentId: z.number().int().positive(),
  name: z.string().trim().min(2, 'must be at least 2 characters').max(150),
  semesters: z.number().int().min(1).max(12),
});

const programUpdateSchema = z
  .object({
    departmentId: z.number().int().positive().optional(),
    name: z.string().trim().min(2).max(150).optional(),
    semesters: z.number().int().min(1).max(12).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, { message: 'No changes provided' });

const seedSchema = z.object({
  schools: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(150),
        departments: z.array(
          z.object({
            name: z.string().trim().min(2).max(150),
            programs: z.array(
              z.object({
                name: z.string().trim().min(2).max(150),
                semesters: z.number().int().min(1).max(12),
              }),
            ),
          }),
        ),
      }),
    )
    .min(1)
    .max(50),
});

const conflict = (err: { code?: string }, message: string) => {
  if (err.code === '23505') throw new HttpError(409, message);
  throw err;
};

export const adminCatalogRoutes = Router()
  .use(requireAdmin)
  .get('/', async (_req, res) => {
    res.json({ schools: await fetchCatalog() });
  })
  // Seed default CURAJ schools, departments, and programs (idempotent).
  .post('/seed', async (req, res) => {
    const { schools } = seedSchema.parse(req.body);
    await transaction(async (client) => {
      for (const s of schools) {
        const sRes = await client.query<{ id: number }>(
          `INSERT INTO curaj_schools (name) VALUES ($1)
           ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name
           RETURNING id`,
          [s.name],
        );
        const schoolId = sRes.rows[0].id;
        for (const d of s.departments) {
          const dRes = await client.query<{ id: number }>(
            `INSERT INTO curaj_departments (school_id, name) VALUES ($1, $2)
             ON CONFLICT (school_id, name) DO UPDATE SET name = EXCLUDED.name
             RETURNING id`,
            [schoolId, d.name],
          );
          const deptId = dRes.rows[0].id;
          for (const p of d.programs) {
            await client.query(
              `INSERT INTO curaj_programs (department_id, name, semesters) VALUES ($1, $2, $3)
               ON CONFLICT (department_id, name) DO NOTHING`,
              [deptId, p.name, p.semesters],
            );
          }
        }
      }
    });
    await logAdminAction(req, 'catalog_seeded', 'catalog', null, `Seeded ${schools.length} schools`);
    res.status(201).json({ schools: await fetchCatalog() });
  })
  // Schools
  .post('/schools', async (req, res) => {
    const { name } = nameSchema.parse(req.body);
    const [row] = await query<{ id: number; name: string }>(
      'INSERT INTO curaj_schools (name) VALUES ($1) RETURNING id, name',
      [name],
    ).catch((e) => conflict(e, 'A school with that name already exists.'));
    await logAdminAction(req, 'school_created', 'school', row.id, name);
    res.status(201).json(row);
  })
  .patch('/schools/:id', async (req, res) => {
    const id = idParam(req);
    const { name } = nameSchema.parse(req.body);
    const [row] = await query<{ id: number; name: string }>(
      'UPDATE curaj_schools SET name = $2 WHERE id = $1 RETURNING id, name',
      [id, name],
    ).catch((e) => conflict(e, 'A school with that name already exists.'));
    if (!row) throw notFound('School');
    await logAdminAction(req, 'school_updated', 'school', id, name);
    res.json(row);
  })
  .delete('/schools/:id', async (req, res) => {
    const id = idParam(req);
    const [row] = await query<{ id: number; name: string }>(
      'DELETE FROM curaj_schools WHERE id = $1 RETURNING id, name',
      [id],
    );
    if (!row) throw notFound('School');
    await logAdminAction(req, 'school_deleted', 'school', id, row.name);
    res.status(204).end();
  })
  // Departments
  .post('/departments', async (req, res) => {
    const { schoolId, name } = departmentCreateSchema.parse(req.body);
    const [school] = await query('SELECT id FROM curaj_schools WHERE id = $1', [schoolId]);
    if (!school) throw notFound('School');
    const [row] = await query<{ id: number; schoolId: number; name: string }>(
      'INSERT INTO curaj_departments (school_id, name) VALUES ($1, $2) RETURNING id, school_id AS "schoolId", name',
      [schoolId, name],
    ).catch((e) => conflict(e, 'That department already exists in this school.'));
    await logAdminAction(req, 'department_created', 'department', row.id, name);
    res.status(201).json(row);
  })
  .patch('/departments/:id', async (req, res) => {
    const id = idParam(req);
    const patch = departmentUpdateSchema.parse(req.body);
    const [current] = await query<{ id: number; school_id: number; name: string }>(
      'SELECT id, school_id, name FROM curaj_departments WHERE id = $1',
      [id],
    );
    if (!current) throw notFound('Department');
    const nextSchoolId = patch.schoolId ?? current.school_id;
    const nextName = patch.name ?? current.name;
    const [row] = await query<{ id: number; schoolId: number; name: string }>(
      'UPDATE curaj_departments SET school_id = $2, name = $3 WHERE id = $1 RETURNING id, school_id AS "schoolId", name',
      [id, nextSchoolId, nextName],
    ).catch((e) => conflict(e, 'That department already exists in the selected school.'));
    await logAdminAction(req, 'department_updated', 'department', id, nextName);
    res.json(row);
  })
  .delete('/departments/:id', async (req, res) => {
    const id = idParam(req);
    const [row] = await query<{ id: number; name: string }>(
      'DELETE FROM curaj_departments WHERE id = $1 RETURNING id, name',
      [id],
    );
    if (!row) throw notFound('Department');
    await logAdminAction(req, 'department_deleted', 'department', id, row.name);
    res.status(204).end();
  })
  // Programs
  .post('/programs', async (req, res) => {
    const { departmentId, name, semesters } = programCreateSchema.parse(req.body);
    const [dept] = await query('SELECT id FROM curaj_departments WHERE id = $1', [departmentId]);
    if (!dept) throw notFound('Department');
    const [row] = await query<{ id: number; departmentId: number; name: string; semesters: number }>(
      `INSERT INTO curaj_programs (department_id, name, semesters)
       VALUES ($1, $2, $3)
       RETURNING id, department_id AS "departmentId", name, semesters`,
      [departmentId, name, semesters],
    ).catch((e) => conflict(e, 'That program already exists in this department.'));
    await logAdminAction(req, 'program_created', 'program', row.id, `${name} (${semesters} sems)`);
    res.status(201).json(row);
  })
  .patch('/programs/:id', async (req, res) => {
    const id = idParam(req);
    const patch = programUpdateSchema.parse(req.body);
    const [current] = await query<{ id: number; department_id: number; name: string; semesters: number }>(
      'SELECT id, department_id, name, semesters FROM curaj_programs WHERE id = $1',
      [id],
    );
    if (!current) throw notFound('Program');
    const nextDeptId = patch.departmentId ?? current.department_id;
    const nextName = patch.name ?? current.name;
    const nextSems = patch.semesters ?? current.semesters;
    const [row] = await query<{ id: number; departmentId: number; name: string; semesters: number }>(
      `UPDATE curaj_programs SET department_id = $2, name = $3, semesters = $4
       WHERE id = $1
       RETURNING id, department_id AS "departmentId", name, semesters`,
      [id, nextDeptId, nextName, nextSems],
    ).catch((e) => conflict(e, 'That program already exists in the selected department.'));
    await logAdminAction(req, 'program_updated', 'program', id, `${nextName} (${nextSems} sems)`);
    res.json(row);
  })
  .delete('/programs/:id', async (req, res) => {
    const id = idParam(req);
    const [row] = await query<{ id: number; name: string }>(
      'DELETE FROM curaj_programs WHERE id = $1 RETURNING id, name',
      [id],
    );
    if (!row) throw notFound('Program');
    await logAdminAction(req, 'program_deleted', 'program', id, row.name);
    res.status(204).end();
  });
