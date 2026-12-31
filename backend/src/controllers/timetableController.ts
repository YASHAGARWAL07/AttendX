import type { RequestHandler } from 'express';
import * as timetable from '../services/timetableService.js';
import { idParam } from '../utils/params.js';
import * as schemas from '../validators/schemas.js';

export const list: RequestHandler = async (_req, res) => {
  res.json(await timetable.listTimetable(res.locals.userId));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await timetable.createEntry(res.locals.userId, schemas.timetableEntry.parse(req.body)));
};

export const update: RequestHandler = async (req, res) => {
  const patch = schemas.timetableEntry.partial().parse(req.body);
  res.json(await timetable.updateEntry(res.locals.userId, idParam(req), patch));
};

export const remove: RequestHandler = async (req, res) => {
  await timetable.deleteEntry(res.locals.userId, idParam(req));
  res.status(204).end();
};
