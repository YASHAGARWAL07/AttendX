import type { RequestHandler } from 'express';
import * as attendance from '../services/attendanceService.js';
import { idParam } from '../utils/params.js';
import * as schemas from '../validators/schemas.js';

export const list: RequestHandler = async (req, res) => {
  const filter = schemas.attendanceFilter.parse(req.query);
  res.json(await attendance.listAttendance(res.locals.userId, filter));
};

export const create: RequestHandler = async (req, res) => {
  res.status(201).json(await attendance.createRecord(res.locals.userId, schemas.attendance.parse(req.body)));
};

export const update: RequestHandler = async (req, res) => {
  const patch = schemas.attendanceUpdate.parse(req.body);
  res.json(await attendance.updateRecord(res.locals.userId, idParam(req), patch));
};

export const remove: RequestHandler = async (req, res) => {
  await attendance.deleteRecord(res.locals.userId, idParam(req));
  res.status(204).end();
};
