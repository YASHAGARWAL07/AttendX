import { Router } from 'express';
import * as attendance from '../controllers/attendanceController.js';

export const attendanceRoutes = Router()
  .get('/', attendance.list)
  .post('/', attendance.create)
  .patch('/:id', attendance.update)
  .delete('/:id', attendance.remove);
