import { z } from 'zod';

const dayOfWeekEnum = z.enum(['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']);
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const listDoctorsSchema = {
  query: z.object({
    departmentId: z.coerce.number().int().positive().optional(),
    specialization: z.string().trim().optional(),
    q: z.string().trim().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sort: z.string().optional(),
  }),
};

export const createDoctorSchema = {
  body: z
    .object({
      userId: z.coerce.number().int().positive(),
      departmentId: z.coerce.number().int().positive(),
      specialization: z.string().trim().min(2).max(100),
      licenseNumber: z.string().trim().min(3).max(50),
      phone: z.string().trim().max(20).optional(),
      slotMinutes: z.coerce.number().int().min(5).max(120).default(15),
    })
    .strict(),
};

export const updateDoctorSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      departmentId: z.coerce.number().int().positive().optional(),
      specialization: z.string().trim().min(2).max(100).optional(),
      licenseNumber: z.string().trim().min(3).max(50).optional(),
      phone: z.string().trim().max(20).optional(),
      slotMinutes: z.coerce.number().int().min(5).max(120).optional(),
    })
    .strict(),
};

export const doctorIdParamSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
};

export const updateScheduleSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      schedules: z.array(
        z
          .object({
            dayOfWeek: dayOfWeekEnum,
            startTime: z.string().regex(timeRegex, 'startTime must be HH:mm'),
            endTime: z.string().regex(timeRegex, 'endTime must be HH:mm'),
            isActive: z.boolean().default(true),
          })
          .strict()
          .refine((s) => s.endTime > s.startTime, 'endTime must be after startTime')
      ),
    })
    .strict(),
};

export const availabilitySchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  query: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be YYYY-MM-DD'),
  }),
};
