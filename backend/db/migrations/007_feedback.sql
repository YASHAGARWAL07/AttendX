-- Student feedback table (linked to user when signed in; supports anonymous feedback too).
CREATE TABLE IF NOT EXISTS feedback (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  category   TEXT NOT NULL CHECK (category IN ('general', 'bug', 'feature', 'curriculum')),
  rating     SMALLINT CHECK (rating BETWEEN 1 AND 5),
  message    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS feedback_created ON feedback (created_at DESC);
