import { Router } from 'express';
import { query } from '../config/db.js';

export interface CatalogProgram {
  id: number;
  departmentId: number;
  name: string;
  semesters: number;
}

export interface CatalogDepartment {
  id: number;
  schoolId: number;
  name: string;
  programs: CatalogProgram[];
}

export interface CatalogSchool {
  id: number;
  name: string;
  departments: CatalogDepartment[];
}

export async function fetchCatalog(): Promise<CatalogSchool[]> {
  const [schools, departments, programs] = await Promise.all([
    query<{ id: number; name: string }>('SELECT id, name FROM curaj_schools ORDER BY lower(name)'),
    query<{ id: number; schoolId: number; name: string }>(
      'SELECT id, school_id AS "schoolId", name FROM curaj_departments ORDER BY lower(name)',
    ),
    query<{ id: number; departmentId: number; name: string; semesters: number }>(
      'SELECT id, department_id AS "departmentId", name, semesters FROM curaj_programs ORDER BY lower(name)',
    ),
  ]);

  const progsByDept = new Map<number, CatalogProgram[]>();
  for (const p of programs) {
    const list = progsByDept.get(p.departmentId) ?? [];
    list.push(p);
    progsByDept.set(p.departmentId, list);
  }

  const deptsBySchool = new Map<number, CatalogDepartment[]>();
  for (const d of departments) {
    const list = deptsBySchool.get(d.schoolId) ?? [];
    list.push({ ...d, programs: progsByDept.get(d.id) ?? [] });
    deptsBySchool.set(d.schoolId, list);
  }

  return schools.map((s) => ({
    ...s,
    departments: deptsBySchool.get(s.id) ?? [],
  }));
}

export const catalogRoutes = Router().get('/', async (_req, res) => {
  res.json({ schools: await fetchCatalog() });
});
