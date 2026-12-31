-- Full current schema, for reference. `npm run db:migrate` applies db/migrations/.

CREATE TABLE users (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
  enrollment    TEXT,
  department    TEXT NOT NULL DEFAULT '',
  email_verified BOOLEAN NOT NULL DEFAULT false,
  password_hash TEXT NOT NULL,
  -- bumped on password change / reset to sign out older sessions
  token_version INTEGER NOT NULL DEFAULT 0,
  failed_logins INTEGER NOT NULL DEFAULT 0,
  locked_until  TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_enrollment_unique
  ON users (upper(enrollment))
  WHERE enrollment IS NOT NULL AND enrollment <> '';

CREATE TABLE email_otps (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      TEXT NOT NULL CHECK (email = lower(email)),
  enrollment TEXT NOT NULL CHECK (enrollment = upper(enrollment)),
  purpose    TEXT NOT NULL DEFAULT 'register' CHECK (purpose IN ('register', 'reset')),
  otp_hash   TEXT NOT NULL,
  attempts   SMALLINT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX email_otps_email_created ON email_otps (email, created_at);
CREATE INDEX email_otps_lookup ON email_otps (email, purpose, created_at);
CREATE INDEX email_otps_active ON email_otps (email) WHERE NOT used;

CREATE TABLE password_reset_tokens (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX password_reset_user ON password_reset_tokens (user_id, created_at);

CREATE TABLE semesters (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  start_date DATE,
  end_date   DATE,
  threshold  SMALLINT NOT NULL DEFAULT 75 CHECK (threshold = 75),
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
  threshold       SMALLINT CHECK (threshold IS NULL OR threshold = 75),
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
  status     TEXT NOT NULL CHECK (status IN ('present', 'absent', 'cancelled')),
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
  type       TEXT NOT NULL CHECK (type IN ('below', 'limit', 'recovered')),
  message    TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (subject_id, user_id) REFERENCES subjects (id, user_id) ON DELETE CASCADE,
  UNIQUE (subject_id, type)
);
CREATE INDEX notifications_user ON notifications (user_id);

CREATE TABLE feedback (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  category   TEXT NOT NULL CHECK (category IN ('general', 'bug', 'feature', 'curriculum')),
  rating     SMALLINT CHECK (rating BETWEEN 1 AND 5),
  message    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX feedback_created ON feedback (created_at DESC);

CREATE TABLE admin_audit_logs (
  id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  admin_user  TEXT NOT NULL,
  action      TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT '',
  target_id   INTEGER,
  details     TEXT NOT NULL DEFAULT '',
  ip_address  TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX admin_audit_created ON admin_audit_logs (created_at DESC);
