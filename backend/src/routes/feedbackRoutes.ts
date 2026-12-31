import { Router } from 'express';
import { query } from '../config/db.js';
import { sessionUserId } from '../middleware/auth.js';
import { passwordLimiter } from '../middleware/security.js';
import * as schemas from '../validators/schemas.js';

export const feedbackRoutes = Router().post('/', passwordLimiter, async (req, res) => {
  const { category, rating, message } = schemas.feedback.parse(req.body);
  const userId = await sessionUserId(req);
  await query(
    'INSERT INTO feedback (user_id, category, rating, message) VALUES ($1, $2, $3, $4)',
    [userId, category, rating ?? null, message],
  );
  res.status(201).json({ message: 'Thank you for your feedback! It helps improve AttendX for CURAJ.' });
});
