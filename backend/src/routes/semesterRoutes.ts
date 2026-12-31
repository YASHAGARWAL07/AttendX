import { Router } from 'express';
import * as semesters from '../controllers/semesterController.js';

export const semesterRoutes = Router()
  .get('/', semesters.list)
  .post('/', semesters.create)
  .patch('/:id', semesters.update)
  .post('/:id/activate', semesters.activate)
  .delete('/:id', semesters.remove);
