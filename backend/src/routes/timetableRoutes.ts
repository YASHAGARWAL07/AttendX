import { Router } from 'express';
import * as timetable from '../controllers/timetableController.js';

export const timetableRoutes = Router()
  .get('/', timetable.list)
  .post('/', timetable.create)
  .patch('/:id', timetable.update)
  .delete('/:id', timetable.remove);
