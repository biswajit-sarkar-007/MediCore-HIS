import { z } from 'zod';

const genderEnum = z.enum(['MALE', 'FEMALE', 'OTHER', 'UNKNOWN']);
const bloodGroupEnum = z.enum([
  'A_POS',
  'A_NEG',
  'B_POS',
  'B_NEG',
  'AB_POS',
  'AB_NEG',
  'O_POS',
  'O_NEG',
  'UNKNOWN',
]);

function normalizePhone(val) {
  const digits = val.replace(/\D/g, '');
  if (/^[6-9]\d{9}$/.test(digits)) return digits;
  if (/^91[6-9]\d{9}$/.test(digits)) return digits.slice(2);
  if (/^\+?[1-9]\d{7,14}$/.test(val.replace(/[\s-]/g, ''))) {
    return val.replace(/[\s-]/g, '');
  }
  return val.trim();
}

const phoneSchema = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine(
    (val) => /^[6-9]\d{9}$/.test(val) || /^\+[1-9]\d{7,14}$/.test(val),
    'Phone must be a valid 10-digit Indian mobile or E.164 number'
  );

const dobSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid dateOfBirth')
  .refine((val) => new Date(val) <= new Date(), 'dateOfBirth cannot be in the future');

export const listPatientsSchema = {
  query: z.object({
    q: z.string().trim().optional(),
    gender: genderEnum.optional(),
    bloodGroup: bloodGroupEnum.optional(),
    from: z.string().optional(),
    to: z.string().optional(),
    includeArchived: z.enum(['true', 'false']).optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    sort: z.string().optional(),
  }),
};

export const createPatientSchema = {
  body: z
    .object({
      fullName: z.string().trim().min(2).max(100),
      dateOfBirth: dobSchema,
      gender: genderEnum,
      phone: phoneSchema,
      email: z.string().trim().email().optional().or(z.literal('')),
      address: z.string().trim().max(255).optional().or(z.literal('')),
      bloodGroup: bloodGroupEnum.default('UNKNOWN'),
      emergencyContact: z.string().trim().max(120).optional().or(z.literal('')),
      confirmDuplicate: z.boolean().optional(),
      possibleDuplicateOfId: z.coerce.number().int().positive().optional(),
    })
    .strict(),
};

export const updatePatientSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      fullName: z.string().trim().min(2).max(100).optional(),
      dateOfBirth: dobSchema.optional(),
      gender: genderEnum.optional(),
      phone: phoneSchema.optional(),
      email: z.string().trim().email().optional().or(z.literal('')),
      address: z.string().trim().max(255).optional().or(z.literal('')),
      bloodGroup: bloodGroupEnum.optional(),
      emergencyContact: z.string().trim().max(120).optional().or(z.literal('')),
    })
    .strict(),
};

export const patientIdParamSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
};

export const createAllergySchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      substance: z.string().trim().min(2).max(100),
      reaction: z.string().trim().max(200).optional(),
      severity: z.enum(['MILD', 'MODERATE', 'SEVERE']).default('MILD'),
    })
    .strict(),
};

export const deleteAllergySchema = {
  params: z.object({
    id: z.coerce.number().int().positive(),
    allergyId: z.coerce.number().int().positive(),
  }),
};
