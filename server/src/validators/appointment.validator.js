import { z } from 'zod';

const statusEnum = z.enum([
  'SCHEDULED',
  'CONFIRMED',
  'CHECKED_IN',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
]);

export const listAppointmentsSchema = {
  query: z.object({
    doctorId: z.coerce.number().int().positive().optional(),
    patientId: z.coerce.number().int().positive().optional(),
    status: statusEnum.optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sort: z.string().optional(),
  }),
};

export const createAppointmentSchema = {
  body: z
    .object({
      patientId: z.coerce.number().int().positive(),
      doctorId: z.coerce.number().int().positive(),
      startsAt: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid startsAt ISO date'),
      reason: z.string().trim().max(255).optional(),
      allowPastOverride: z.boolean().optional(),
    })
    .strict(),
};

export const appointmentIdParamSchema = {
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
};

export const updateAppointmentSchema = {
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z
    .object({
      status: statusEnum.optional(),
      startsAt: z
        .string()
        .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid startsAt ISO date')
        .optional(),
      reason: z.string().trim().max(255).optional(),
      cancelReason: z.string().trim().max(255).optional(),
      allowPastOverride: z.boolean().optional(),
    })
    .strict(),
};
