CREATE TABLE users (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash TEXT NOT NULL,
  -- bumped on password change to sign out older sessions
  token_version INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE semesters (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  start_date DATE,
  end_date   DATE,
  threshold  SMALLINT NOT NULL DEFAULT 75 CHECK (threshold BETWEEN 1 AND 100),
  is_active  BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  UNIQUE (id, user_id)
);
CREATE UNIQUE INDEX one_active_semester ON semesters (user_id) WHERE is_active;
CREATE INDEX semesters_user ON semesters (user_id);

CREATE TABLE subjects (
  id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id         INTEGER NOT NULL,
  semester_id     INTEGER NOT NULL,
  name            TEXT NOT NULL,
  code            TEXT NOT NULL DEFAULT '',
  teacher         TEXT NOT NULL DEFAULT '',
  threshold       SMALLINT CHECK (threshold BETWEEN 1 AND 100),
  -- classes held before the student started using AttendX
  prior_attended  INTEGER NOT NULL DEFAULT 0,
  prior_conducted INTEGER NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (prior_attended >= 0 AND prior_attended <= prior_conducted),
  -- the composite key stops a subject pointing at someone else's semester
  FOREIGN KEY (semester_id, user_id) REFERENCES semesters (id, user_id) ON DELETE CASCADE,
  UNIQUE (id, user_id)
);
CREATE UNIQUE INDEX subject_name_per_semester ON subjects (semester_id, lower(name));
CREATE INDEX subjects_user ON subjects (user_id);

CREATE TABLE attendance_records (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  subject_id INTEGER NOT NULL,
  class_date DATE NOT NULL,
  slot       SMALLINT NOT NULL DEFAULT 1 CHECK (slot BETWEEN 1 AND 12),
  status     TEXT NOT NULL CHECK (status IN ('present', 'absent')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (subject_id, user_id) REFERENCES subjects (id, user_id) ON DELETE CASCADE,
  -- one record per class: prevents accidental double marking
  UNIQUE (subject_id, class_date, slot)
);
CREATE INDEX attendance_user_date ON attendance_records (user_id, class_date);

CREATE TABLE timetable (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  subject_id INTEGER NOT NULL,
  weekday    SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time TIME NOT NULL,
  end_time   TIME NOT NULL,
  room       TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_time > start_time),
  FOREIGN KEY (subject_id, user_id) REFERENCES subjects (id, user_id) ON DELETE CASCADE,
  UNIQUE (subject_id, weekday, start_time)
);
CREATE INDEX timetable_user ON timetable (user_id, weekday);

CREATE TABLE notifications (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER NOT NULL,
  subject_id INTEGER NOT NULL,
  type       TEXT NOT NULL CHECK (type IN ('below', 'limit')),
  message    TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (subject_id, user_id) REFERENCES subjects (id, user_id) ON DELETE CASCADE,
  UNIQUE (subject_id, type)
);
CREATE INDEX notifications_user ON notifications (user_id);
