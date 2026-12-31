import type { RequestHandler } from 'express';
import * as notifications from '../services/notificationService.js';
import { idParam } from '../utils/params.js';

export const list: RequestHandler = async (_req, res) => {
  res.json(await notifications.listNotifications(res.locals.userId));
};

export const read: RequestHandler = async (req, res) => {
  await notifications.markRead(res.locals.userId, idParam(req));
  res.status(204).end();
};

export const readAll: RequestHandler = async (_req, res) => {
  await notifications.markAllRead(res.locals.userId);
  res.status(204).end();
};
