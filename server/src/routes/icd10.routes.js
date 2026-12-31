import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

const router = Router();
router.use(authenticate, authorize('DOCTOR'));

router.get(
  '/',
  validate({ query: z.object({ q: z.string().trim().optional() }) }),
  asyncHandler(async (req, res) => {
    const q = req.query.q || '';
    const codes = await prisma.icd10Code.findMany({
      where: q
        ? {
            OR: [{ code: { startsWith: q.toUpperCase() } }, { description: { contains: q, mode: 'insensitive' } }],
          }
        : undefined,
      take: 20,
      orderBy: { code: 'asc' },
    });
    return sendSuccess(res, codes);
  })
);

export default router;
