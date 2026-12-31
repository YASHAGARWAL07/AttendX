-- Email OTP verification for CURAJ enrollment-based registration.
-- Strict uniqueness on enrollment and email is already enforced by users_enrollment_unique and users_email_key.
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS email_otps (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      TEXT NOT NULL CHECK (email = lower(email)),
  enrollment TEXT NOT NULL CHECK (enrollment = upper(enrollment)),
  otp_hash   TEXT NOT NULL,
  attempts   SMALLINT NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_otps_email_created ON email_otps (email, created_at);
CREATE INDEX IF NOT EXISTS email_otps_active ON email_otps (email) WHERE NOT used;
