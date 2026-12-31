-- Dynamic university catalog managed from /admin (schools, departments, programs & semester counts).

CREATE TABLE IF NOT EXISTS curaj_schools (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS curaj_departments (
  id SERIAL PRIMARY KEY,
  school_id INTEGER NOT NULL REFERENCES curaj_schools(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (school_id, name)
);

CREATE TABLE IF NOT EXISTS curaj_programs (
  id SERIAL PRIMARY KEY,
  department_id INTEGER NOT NULL REFERENCES curaj_departments(id) ON DELETE CASCADE,
  name VARCHAR(150) NOT NULL,
  semesters SMALLINT NOT NULL CHECK (semesters BETWEEN 1 AND 12),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (department_id, name)
);

CREATE INDEX IF NOT EXISTS idx_curaj_departments_school ON curaj_departments(school_id);
CREATE INDEX IF NOT EXISTS idx_curaj_programs_department ON curaj_programs(department_id);
