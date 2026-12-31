-- Aggregated daily website view counts (privacy-friendly, IST dates, no personal data stored).

CREATE TABLE IF NOT EXISTS site_views (
  view_date DATE PRIMARY KEY,
  views INTEGER NOT NULL DEFAULT 0 CHECK (views >= 0)
);
