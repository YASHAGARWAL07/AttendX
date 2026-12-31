import { Router } from 'express';
import * as subjects from '../controllers/subjectController.js';

export const subjectRoutes = Router()
  .get('/', subjects.list)
  .post('/', subjects.create)
  .get('/:id', subjects.get)
  .patch('/:id', subjects.update)
  .delete('/:id', subjects.remove);
