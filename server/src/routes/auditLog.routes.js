import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { sendPaginated } from '../utils/response.js';

const router = Router();
router.use(authenticate, authorize('ADMIN'));

router.get(
  '/',
  validate({
    query: z.object({
      userId: z.coerce.number().int().positive().optional(),
      action: z.string().trim().optional(),
      entity: z.string().trim().optional(),
      from: z.string().optional(),
      to: z.string().optional(),
      page: z.coerce.number().int().positive().optional(),
      limit: z.coerce.number().int().positive().max(100).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query, ['createdAt'], 'createdAt:desc');
    const where = {};
    if (req.query.userId) where.userId = req.query.userId;
    if (req.query.action) where.action = req.query.action;
    if (req.query.entity) where.entity = req.query.entity;
    if (req.query.from || req.query.to) {
      where.createdAt = {};
      if (req.query.from) where.createdAt.gte = new Date(req.query.from);
      if (req.query.to) {
        const end = new Date(req.query.to);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, fullName: true, email: true, role: { select: { name: true } } } },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    const serialized = logs.map((l) => ({
      ...l,
      id: l.id.toString(),
    }));

    return sendPaginated(res, serialized, buildMeta(page, limit, total));
  })
);

export default router;
