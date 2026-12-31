import { Router } from 'express';
import { query } from '../config/db.js';

export const publicInfoRoutes = Router()
  .get('/announcements', async (_req, res) => {
    const announcements = await query(`
      SELECT
        id,
        title,
        message,
        tone,
        expires_at AS "expiresAt",
        created_at AS "createdAt"
      FROM announcements
      WHERE is_active
        AND (expires_at IS NULL OR expires_at > now())
      ORDER BY created_at DESC
      LIMIT 5
    `);
    res.json({ announcements });
  })
  .get('/holidays', async (_req, res) => {
    const holidays = await query(`
      SELECT
        id,
        to_char(holiday_date, 'YYYY-MM-DD') AS date,
        title,
        category
      FROM university_holidays
      ORDER BY holiday_date ASC, lower(title) ASC
    `);
    res.json({ holidays });
  })
  .post('/view', async (_req, res) => {
    await query(`
      INSERT INTO site_views (view_date, views)
      VALUES ((now() AT TIME ZONE 'Asia/Kolkata')::date, 1)
      ON CONFLICT (view_date) DO UPDATE SET views = site_views.views + 1
    `);
    res.status(204).end();
  });
