-- Enforce the mandatory fixed 75% minimum attendance rule for every subject.
-- Also allow 'recovered' notifications when a subject climbs back to >= 75%.

UPDATE semesters SET threshold = 75 WHERE threshold <> 75;
UPDATE subjects SET threshold = NULL WHERE threshold IS NOT NULL;

ALTER TABLE semesters DROP CONSTRAINT IF EXISTS semesters_threshold_check;
ALTER TABLE semesters ADD CONSTRAINT semesters_threshold_check CHECK (threshold = 75);

ALTER TABLE subjects DROP CONSTRAINT IF EXISTS subjects_threshold_check;
ALTER TABLE subjects ADD CONSTRAINT subjects_threshold_check CHECK (threshold IS NULL OR threshold = 75);

ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications ADD CONSTRAINT notifications_type_check CHECK (type IN ('below', 'limit', 'recovered'));
