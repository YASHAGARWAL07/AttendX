import type { RequestHandler } from 'express';
import * as semesters from '../services/semesterService.js';
import { idParam } from '../utils/params.js';
import * as schemas from '../validators/schemas.js';

export const list: RequestHandler = async (_req, res) => {
  res.json(await semesters.listSemesters(res.locals.userId));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await semesters.createSemester(res.locals.userId, schemas.semester.parse(req.body)));
};

export const update: RequestHandler = async (req, res) => {
  const patch = schemas.semester.partial().parse(req.body);
  res.json(await semesters.updateSemester(res.locals.userId, idParam(req), patch));
};

export const activate: RequestHandler = async (req, res) => {
  await semesters.activateSemester(res.locals.userId, idParam(req));
  res.status(204).end();
};

export const remove: RequestHandler = async (req, res) => {
  await semesters.deleteSemester(res.locals.userId, idParam(req));
  res.status(204).end();
};
