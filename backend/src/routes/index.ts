import { Router } from 'express';
import { query } from '../config/db.js';
import { requireAuth } from '../middleware/auth.js';
import { notFound } from '../utils/errors.js';
import { adminRoutes } from './adminRoutes.js';
import { attendanceRoutes } from './attendanceRoutes.js';
import { authRoutes, profileRoutes } from './authRoutes.js';
import { catalogRoutes } from './catalogRoutes.js';
import { feedbackRoutes } from './feedbackRoutes.js';
import { notificationRoutes } from './notificationRoutes.js';
import { publicInfoRoutes } from './publicInfoRoutes.js';
import { semesterRoutes } from './semesterRoutes.js';
import { subjectRoutes } from './subjectRoutes.js';
import { timetableRoutes } from './timetableRoutes.js';

export const api = Router();

api.get('/health', async (_req, res) => {
  await query('SELECT 1');
  res.json({ status: 'ok' });
});

api.use('/auth', authRoutes);
api.use('/catalog', catalogRoutes);
api.use('/info', publicInfoRoutes);
api.use('/admin', adminRoutes);
api.use('/feedback', feedbackRoutes);
api.use('/profile', requireAuth, profileRoutes);
api.use('/semesters', requireAuth, semesterRoutes);
api.use('/subjects', requireAuth, subjectRoutes);
api.use('/attendance', requireAuth, attendanceRoutes);
api.use('/timetable', requireAuth, timetableRoutes);
api.use('/notifications', requireAuth, notificationRoutes);

api.use(() => {
  throw notFound('Endpoint');
});
