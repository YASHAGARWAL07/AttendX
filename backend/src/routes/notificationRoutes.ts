import { Router } from 'express';
import * as notifications from '../controllers/notificationController.js';

export const notificationRoutes = Router()
  .get('/', notifications.list)
  .post('/read-all', notifications.readAll)
  .patch('/:id/read', notifications.read);
