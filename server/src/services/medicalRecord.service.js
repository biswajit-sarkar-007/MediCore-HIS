import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { generateNextCode } from '../utils/codeGenerator.js';
import { hasCareRelationship } from '../policies/careRelationship.policy.js';
import { logAudit } from './audit.service.js';

const recordInclude = {
  patient: {
    select: {
      id: true,
      patientCode: true,
      fullName: true,
      dateOfBirth: true,
      gender: true,
      bloodGroup: true,
    },
  },
  doctor: {
    select: {
      id: true,
      specialization: true,
      user: { select: { fullName: true } },
      department: { select: { name: true } },
    },
  },
  diagnoses: { include: { icd10: true }, orderBy: { createdAt: 'asc' } },
  prescriptions: { orderBy: { createdAt: 'asc' } },
  vitals: { orderBy: { recordedAt: 'desc' } },
  amendments: { orderBy: { createdAt: 'asc' } },
};

export async function createMedicalRecord(payload, req) {
  const doctorId = req.user.doctorId;
  if (!doctorId) {
    throw ApiError.forbidden('Doctor profile required', 'FORBIDDEN');
  }

  const patient = await prisma.patient.findUnique({ where: { id: payload.patientId } });
  if (!patient || patient.isArchived) {
    throw ApiError.notFound('Patient not found', 'PATIENT_NOT_FOUND');
  }

  if (payload.appointmentId) {
    const apt = await prisma.appointment.findUnique({ where: { id: payload.appointmentId } });
    if (!apt || apt.patientId !== payload.patientId) {
      throw ApiError.badRequest('Appointment does not belong to this patient', 'VALIDATION_ERROR');
    }
  }

  return prisma.$transaction(async (tx) => {
    const recordCode = await generateNextCode(tx, 'medical_record', 'REC', 4, 0);
    const record = await tx.medicalRecord.create({
      data: {
        recordCode,
        patientId: payload.patientId,
        doctorId,
        appointmentId: payload.appointmentId ?? null,
        symptoms: payload.symptoms ?? null,
        clinicalNotes: payload.clinicalNotes ?? null,
        treatmentPlan: payload.treatmentPlan ?? null,
        status: 'DRAFT',
      },
      include: recordInclude,
    });

    await logAudit({
      tx,
      req,
      action: 'CREATE',
      entity: 'MedicalRecord',
      entityId: record.id,
      metadata: { recordCode: record.recordCode, patientId: payload.patientId },
    });

    return record;
  });
}

export async function getMedicalRecordById(id, req) {
  const record = await prisma.medicalRecord.findUnique({
    where: { id },
    include: recordInclude,
  });
  if (!record) {
    throw ApiError.notFound('Medical record not found', 'RECORD_NOT_FOUND');
  }

  const allowed = await hasCareRelationship(req.user.doctorId, record.patientId);
  if (!allowed) {
    throw ApiError.forbidden('No care relationship with this patient', 'NO_CARE_RELATIONSHIP');
  }

  await logAudit({
    req,
    action: 'READ',
    entity: 'MedicalRecord',
    entityId: record.id,
    metadata: { patientId: record.patientId },
  });

  return record;
}

export async function listPatientMedicalRecords(patientId, req) {
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) {
    throw ApiError.notFound('Patient not found', 'PATIENT_NOT_FOUND');
  }

  const allowed = await hasCareRelationship(req.user.doctorId, patientId);
  if (!allowed) {
    throw ApiError.forbidden('No care relationship with this patient', 'NO_CARE_RELATIONSHIP');
  }

  const records = await prisma.medicalRecord.findMany({
    where: { patientId },
    orderBy: { createdAt: 'desc' },
    include: recordInclude,
  });

  await logAudit({
    req,
    action: 'READ',
    entity: 'MedicalRecord',
    entityId: `patient:${patientId}`,
    metadata: { patientId, count: records.length },
  });

  return records;
}

async function getEditableDraft(recordId, doctorId) {
  const record = await prisma.medicalRecord.findUnique({ where: { id: recordId } });
  if (!record) {
    throw ApiError.notFound('Medical record not found', 'RECORD_NOT_FOUND');
  }
  if (record.doctorId !== doctorId) {
    throw ApiError.forbidden('Only the authoring doctor can modify this record', 'FORBIDDEN');
  }
  if (record.status === 'SIGNED') {
    throw ApiError.conflict('Signed medical records cannot be edited; use an amendment', 'RECORD_ALREADY_SIGNED');
  }
  return record;
}

export async function updateMedicalRecord(id, payload, req) {
  await getEditableDraft(id, req.user.doctorId);

  const changedFields = Object.keys(payload).filter((k) => payload[k] !== undefined);
  return prisma.$transaction(async (tx) => {
    const updated = await tx.medicalRecord.update({
      where: { id },
      data: payload,
      include: recordInclude,
    });
    await logAudit({
      tx,
      req,
      action: 'UPDATE',
      entity: 'MedicalRecord',
      entityId: id,
      metadata: { changedFields },
    });
    return updated;
  });
}

export async function addDiagnosis(recordId, payload, req) {
  await getEditableDraft(recordId, req.user.doctorId);

  if (payload.icd10Code) {
    const code = await prisma.icd10Code.findUnique({ where: { code: payload.icd10Code } });
    if (!code) {
      throw ApiError.badRequest('Invalid ICD-10 code', 'INVALID_ICD10_CODE');
    }
  }

  return prisma.$transaction(async (tx) => {
    const diagnosis = await tx.diagnosis.create({
      data: {
        recordId,
        description: payload.description,
        icd10Code: payload.icd10Code ?? null,
        isPrimary: payload.isPrimary ?? false,
      },
      include: { icd10: true },
    });
    await logAudit({
      tx,
      req,
      action: 'UPDATE',
      entity: 'MedicalRecord',
      entityId: recordId,
      metadata: { added: 'diagnosis', icd10Code: payload.icd10Code ?? null },
    });
    return diagnosis;
  });
}

export async function addPrescription(recordId, payload, req) {
  await getEditableDraft(recordId, req.user.doctorId);

  return prisma.$transaction(async (tx) => {
    const rx = await tx.prescription.create({
      data: {
        recordId,
        medication: payload.medication,
        dosage: payload.dosage,
        frequency: payload.frequency,
        durationDays: payload.durationDays,
        instructions: payload.instructions ?? null,
      },
    });
    await logAudit({
      tx,
      req,
      action: 'UPDATE',
      entity: 'MedicalRecord',
      entityId: recordId,
      metadata: { added: 'prescription' },
    });
    return rx;
  });
}

export async function addVitals(recordId, payload, req) {
  await getEditableDraft(recordId, req.user.doctorId);

  return prisma.$transaction(async (tx) => {
    const vitals = await tx.vitalSign.create({
      data: {
        recordId,
        ...payload,
      },
    });
    await logAudit({
      tx,
      req,
      action: 'UPDATE',
      entity: 'MedicalRecord',
      entityId: recordId,
      metadata: { added: 'vitals' },
    });
    return vitals;
  });
}

export async function signMedicalRecord(id, req) {
  await getEditableDraft(id, req.user.doctorId);

  return prisma.$transaction(async (tx) => {
    const signed = await tx.medicalRecord.update({
      where: { id },
      data: {
        status: 'SIGNED',
        signedAt: new Date(),
      },
      include: recordInclude,
    });
    await logAudit({
      tx,
      req,
      action: 'SIGN',
      entity: 'MedicalRecord',
      entityId: id,
      metadata: { recordCode: signed.recordCode },
    });
    return signed;
  });
}

export async function amendMedicalRecord(id, payload, req) {
  const record = await prisma.medicalRecord.findUnique({ where: { id } });
  if (!record) {
    throw ApiError.notFound('Medical record not found', 'RECORD_NOT_FOUND');
  }
  if (record.doctorId !== req.user.doctorId) {
    throw ApiError.forbidden('Only the authoring doctor can amend this record', 'FORBIDDEN');
  }
  if (record.status !== 'SIGNED') {
    throw ApiError.unprocessable('Only SIGNED records can be amended; edit the DRAFT directly', 'RECORD_NOT_SIGNED');
  }

  return prisma.$transaction(async (tx) => {
    const amendment = await tx.medicalRecordAmendment.create({
      data: {
        recordId: id,
        amendedById: req.user.id,
        reason: payload.reason,
        amendment: payload.amendment,
      },
    });
    await logAudit({
      tx,
      req,
      action: 'AMEND',
      entity: 'MedicalRecord',
      entityId: id,
      metadata: { amendmentId: amendment.id },
    });
    return amendment;
  });
}
