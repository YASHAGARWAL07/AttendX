import type { RequestHandler } from 'express';
import * as subjects from '../services/subjectService.js';
import { idParam } from '../utils/params.js';
import * as schemas from '../validators/schemas.js';

export const list: RequestHandler = async (_req, res) => {
  res.json(await subjects.listSubjects(res.locals.userId));
};

export const get: RequestHandler = async (req, res) => {
  res.json(await subjects.getSubject(res.locals.userId, idParam(req)));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await subjects.createSubject(res.locals.userId, schemas.subject.parse(req.body)));
};

export const update: RequestHandler = async (req, res) => {
  const patch = schemas.subject.partial().parse(req.body);
  res.json(await subjects.updateSubject(res.locals.userId, idParam(req), patch));
};

export const remove: RequestHandler = async (req, res) => {
  await subjects.deleteSubject(res.locals.userId, idParam(req));
  res.status(204).end();
};
