-- Broadcast announcements, central university holidays, and feedback workflow status.

CREATE TABLE IF NOT EXISTS announcements (
  id SERIAL PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  message VARCHAR(500) NOT NULL,
  tone VARCHAR(16) NOT NULL DEFAULT 'info' CHECK (tone IN ('info', 'warning', 'success')),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_announcements_active ON announcements(is_active, expires_at);

CREATE TABLE IF NOT EXISTS university_holidays (
  id SERIAL PRIMARY KEY,
  holiday_date DATE NOT NULL,
  title VARCHAR(140) NOT NULL,
  category VARCHAR(16) NOT NULL DEFAULT 'holiday' CHECK (category IN ('holiday', 'exam', 'academic')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (holiday_date, title)
);

CREATE INDEX IF NOT EXISTS idx_university_holidays_date ON university_holidays(holiday_date);

ALTER TABLE feedback
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'open'
  CHECK (status IN ('open', 'reviewed', 'resolved'));
