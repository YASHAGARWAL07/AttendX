-- Distinguish registration OTPs from password-reset OTPs so they can never be reused across flows.
ALTER TABLE email_otps ADD COLUMN IF NOT EXISTS purpose TEXT NOT NULL DEFAULT 'register'
  CHECK (purpose IN ('register', 'reset'));
CREATE INDEX IF NOT EXISTS email_otps_lookup ON email_otps (email, purpose, created_at);
