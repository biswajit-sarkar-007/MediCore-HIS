import { z } from 'zod';

export const createMedicalRecordSchema = {
  body: z
    .object({
      patientId: z.coerce.number().int().positive(),
      appointmentId: z.coerce.number().int().positive().optional(),
      symptoms: z.string().trim().max(5000).optional(),
      clinicalNotes: z.string().trim().max(10000).optional(),
      treatmentPlan: z.string().trim().max(5000).optional(),
    })
    .strict(),
};

export const recordIdParamSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
};

export const patientRecordsParamSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
};

export const updateMedicalRecordSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      symptoms: z.string().trim().max(5000).optional(),
      clinicalNotes: z.string().trim().max(10000).optional(),
      treatmentPlan: z.string().trim().max(5000).optional(),
    })
    .strict(),
};

export const addDiagnosisSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      description: z.string().trim().min(2).max(500),
      icd10Code: z.string().trim().max(20).optional(),
      isPrimary: z.boolean().default(false),
    })
    .strict(),
};

export const addPrescriptionSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      medication: z.string().trim().min(2).max(150),
      dosage: z.string().trim().min(1).max(100),
      frequency: z.string().trim().min(1).max(100),
      durationDays: z.coerce.number().int().min(1).max(365),
      instructions: z.string().trim().max(300).optional(),
    })
    .strict(),
};

export const addVitalsSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      temperatureC: z.coerce.number().min(30).max(45).optional(),
      pulseBpm: z.coerce.number().int().min(20).max(250).optional(),
      systolicBp: z.coerce.number().int().min(40).max(300).optional(),
      diastolicBp: z.coerce.number().int().min(20).max(200).optional(),
      spo2Percent: z.coerce.number().int().min(40).max(100).optional(),
      weightKg: z.coerce.number().min(0.5).max(400).optional(),
      heightCm: z.coerce.number().min(20).max(260).optional(),
    })
    .strict(),
};

export const amendMedicalRecordSchema = {
  params: z.object({ id: z.coerce.number().int().positive() }),
  body: z
    .object({
      reason: z.string().trim().min(3).max(255),
      amendment: z.string().trim().min(3).max(5000),
    })
    .strict(),
};
