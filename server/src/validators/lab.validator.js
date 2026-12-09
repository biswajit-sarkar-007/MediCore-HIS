import { z } from 'zod';

const statusEnum = z.enum([
  'REQUESTED',
  'SAMPLE_COLLECTED',
  'PROCESSING',
  'COMPLETED',
  'VERIFIED',
  'CANCELLED',
]);

const priorityEnum = z.enum(['ROUTINE', 'URGENT', 'STAT']);

export const createLabOrderSchema = {
  body: z
    .object({
      patientId: z.coerce.number().int().positive(),
      labTestId: z.coerce.number().int().positive(),
      appointmentId: z.coerce.number().int().positive().optional(),
      priority: priorityEnum.default('ROUTINE'),
      clinicalInfo: z.string().trim().max(500).optional(),
    })
    .strict(),
};

export const listLabOrdersSchema = {
  query: z.object({
    status: statusEnum.optional(),
    priority: priorityEnum.optional(),
    patientId: z.coerce.number().int().positive().optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sort: z.string().optional(),
  }),
};

export const labIdParamSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
};

export const updateLabOrderSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      status: statusEnum,
      cancelReason: z.string().trim().max(255).optional(),
    })
    .strict(),
};

export const submitLabResultSchema = {
  params: z.object({}),
  body: z
    .object({
      labOrderId: z.coerce.number().int().positive(),
      value: z.string().trim().min(1).max(200),
      unit: z.string().trim().max(50).optional(),
      referenceRange: z.string().trim().max(100).optional(),
      flag: z.enum(['NORMAL', 'HIGH', 'LOW', 'CRITICAL']).default('NORMAL'),
      remarks: z.string().trim().max(500).optional(),
    })
    .strict(),
};
