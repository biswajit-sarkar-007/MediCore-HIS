import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const listUsersSchema = {
  query: z.object({
    q: z.string().trim().optional(),
    role: z.enum(['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'LAB_TECH']).optional(),
    isActive: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sort: z.string().optional(),
  }),
};

export const createUserSchema = {
  body: z
    .object({
      email: z.string().trim().email('Valid email is required'),
      password: passwordSchema,
      fullName: z.string().trim().min(2).max(100),
      role: z.enum(['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'LAB_TECH']),
      doctorProfile: z
        .object({
          departmentId: z.coerce.number().int().positive(),
          specialization: z.string().trim().min(2).max(100),
          licenseNumber: z.string().trim().min(3).max(50),
          phone: z.string().trim().max(20).optional(),
          slotMinutes: z.coerce.number().int().min(5).max(120).default(15),
        })
        .optional(),
    })
    .strict()
    .superRefine((data, ctx) => {
      if (data.role === 'DOCTOR' && !data.doctorProfile) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['doctorProfile'],
          message: 'doctorProfile is required when role is DOCTOR',
        });
      }
    }),
};

export const updateUserSchema = {
  params: z.object({
    id: z.coerce.number().int().positive(),
  }),
  body: z
    .object({
      fullName: z.string().trim().min(2).max(100).optional(),
      role: z.enum(['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'LAB_TECH']).optional(),
      isActive: z.boolean().optional(),
    })
    .strict(),
};
