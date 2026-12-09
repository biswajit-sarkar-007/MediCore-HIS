import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();
router.use(authenticate);

router.get(
  '/studies',
  authorize('ADMIN', 'DOCTOR'),
  validate({
    query: z.object({
      patientId: z.coerce.number().int().positive().optional(),
      modality: z.string().trim().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const where = {};
    if (req.query.patientId) where.patientId = req.query.patientId;
    if (req.query.modality) where.modality = req.query.modality;

    const studies = await prisma.radiologyStudy.findMany({
      where,
      orderBy: { studyDate: 'desc' },
      take: 50,
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
      },
    });
    return sendSuccess(res, studies);
  })
);

router.post(
  '/studies',
  authorize('ADMIN', 'DOCTOR'),
  validate({
    body: z
      .object({
        patientId: z.coerce.number().int().positive(),
        studyUid: z.string().trim().min(4).max(100),
        modality: z.enum(['CT', 'MR', 'XR', 'US']),
        description: z.string().trim().max(255).optional(),
        studyDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid studyDate'),
        pacsReference: z.string().trim().max(255).optional(),
      })
      .strict(),
  }),
  asyncHandler(async (req, res) => {
    const patient = await prisma.patient.findUnique({ where: { id: req.body.patientId } });
    if (!patient) throw ApiError.notFound('Patient not found', 'PATIENT_NOT_FOUND');

    const study = await prisma.radiologyStudy.create({
      data: {
        patientId: req.body.patientId,
        studyUid: req.body.studyUid,
        modality: req.body.modality,
        description: req.body.description ?? null,
        studyDate: new Date(req.body.studyDate),
        pacsReference: req.body.pacsReference ?? null,
      },
    });

    await logAudit({
      req,
      action: 'CREATE',
      entity: 'RadiologyStudy',
      entityId: study.id,
      metadata: { modality: study.modality, patientId: study.patientId },
    });

    return sendSuccess(res, study, 'Radiology metadata recorded', 201);
  })
);

export default router;
