import type { Request } from 'express';
import { z } from 'zod';
import { notFound } from './errors.js';

const id = z.coerce.number().int().positive().max(2147483647);

export function idParam(req: Request): number {
  const result = id.safeParse(req.params.id);
  if (!result.success) throw notFound('Item');
  return result.data;
}
