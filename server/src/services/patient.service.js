import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { generateNextCode } from '../utils/codeGenerator.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { hasCareRelationship } from '../policies/careRelationship.policy.js';
import { logAudit } from './audit.service.js';

export async function listPatients(query, user) {
  const { page, limit, skip, orderBy } = parsePagination(
    query,
    ['id', 'patientCode', 'fullName', 'registeredAt'],
    'registeredAt:desc'
  );

  const where = {};
  if (!(user.role === 'ADMIN' && query.includeArchived === 'true')) {
    where.isArchived = false;
  }

  if (query.q) {
    where.OR = [
      { fullName: { contains: query.q, mode: 'insensitive' } },
      { patientCode: { contains: query.q, mode: 'insensitive' } },
      { phone: { contains: query.q, mode: 'insensitive' } },
    ];
  }
  if (query.gender) where.gender = query.gender;
  if (query.bloodGroup) where.bloodGroup = query.bloodGroup;
  if (query.from || query.to) {
    where.registeredAt = {};
    if (query.from) where.registeredAt.gte = new Date(query.from);
    if (query.to) {
      const toDate = new Date(query.to);
      toDate.setHours(23, 59, 59, 999);
      where.registeredAt.lte = toDate;
    }
  }

  // Role scoping per PRD §3.2
  if (user.role === 'DOCTOR') {
    where.OR = [
      { appointments: { some: { doctorId: user.doctorId, status: { not: 'CANCELLED' } } } },
      { medicalRecords: { some: { doctorId: user.doctorId } } },
      { labOrders: { some: { doctorId: user.doctorId } } },
    ];
    if (query.q) {
      where.AND = [
        {
          OR: [
            { fullName: { contains: query.q, mode: 'insensitive' } },
            { patientCode: { contains: query.q, mode: 'insensitive' } },
            { phone: { contains: query.q, mode: 'insensitive' } },
          ],
        },
      ];
      delete where.OR;
      where.AND.push({
        OR: [
          { appointments: { some: { doctorId: user.doctorId, status: { not: 'CANCELLED' } } } },
          { medicalRecords: { some: { doctorId: user.doctorId } } },
          { labOrders: { some: { doctorId: user.doctorId } } },
        ],
      });
    }
  } else if (user.role === 'LAB_TECH') {
    where.labOrders = { some: {} };
  }

  const select =
    user.role === 'LAB_TECH'
      ? {
          id: true,
          patientCode: true,
          fullName: true,
          dateOfBirth: true,
          gender: true,
        }
      : {
          id: true,
          patientCode: true,
          fullName: true,
          dateOfBirth: true,
          gender: true,
          phone: true,
          email: true,
          bloodGroup: true,
          isArchived: true,
          possibleDuplicateOfId: true,
          registeredAt: true,
        };

  const [patients, total] = await Promise.all([
    prisma.patient.findMany({ where, skip, take: limit, orderBy, select }),
    prisma.patient.count({ where }),
  ]);

  return { data: patients, meta: buildMeta(page, limit, total) };
}

export async function registerPatient(payload, req) {
  const dob = new Date(payload.dateOfBirth);

  if (!payload.confirmDuplicate) {
    const candidates = await prisma.patient.findMany({
      where: {
        isArchived: false,
        dateOfBirth: dob,
        OR: [{ phone: payload.phone }, { fullName: payload.fullName }],
      },
      select: {
        id: true,
        patientCode: true,
        fullName: true,
        dateOfBirth: true,
        phone: true,
        gender: true,
      },
      take: 5,
    });

    if (candidates.length > 0) {
      throw ApiError.conflict(
        'Possible duplicate patient found. Confirm to register anyway.',
        'POSSIBLE_DUPLICATE',
        candidates
      );
    }
  }

  const patient = await prisma.$transaction(async (tx) => {
    const patientCode = await generateNextCode(tx, 'patient', 'PAT', 4, 1000);

    const created = await tx.patient.create({
      data: {
        patientCode,
        fullName: payload.fullName,
        dateOfBirth: dob,
        gender: payload.gender,
        phone: payload.phone,
        email: payload.email || null,
        address: payload.address || null,
        bloodGroup: payload.bloodGroup || 'UNKNOWN',
        emergencyContact: payload.emergencyContact || null,
        possibleDuplicateOfId: payload.possibleDuplicateOfId ?? null,
      },
    });

    await logAudit({
      tx,
      req,
      action: 'CREATE',
      entity: 'Patient',
      entityId: created.id,
      metadata: {
        patientCode: created.patientCode,
        confirmDuplicate: Boolean(payload.confirmDuplicate),
      },
    });

    return created;
  });

  return patient;
}

export async function getPatientById(id, req) {
  const user = req.user;
  const patient = await prisma.patient.findUnique({
    where: { id },
    include: {
      allergies: { orderBy: { createdAt: 'desc' } },
      appointments: {
        orderBy: { startsAt: 'desc' },
        take: 20,
        include: {
          doctor: {
            select: {
              id: true,
              specialization: true,
              user: { select: { fullName: true } },
              department: { select: { name: true } },
            },
          },
        },
      },
      labOrders: {
        orderBy: { createdAt: 'desc' },
        take: 20,
        include: {
          labTest: true,
          results: { orderBy: { revision: 'desc' }, take: 1 },
        },
      },
      radiologyStudies: { orderBy: { studyDate: 'desc' }, take: 20 },
    },
  });

  if (!patient) {
    throw ApiError.notFound('Patient not found', 'PATIENT_NOT_FOUND');
  }

  if (user.role === 'DOCTOR') {
    const allowed = await hasCareRelationship(user.doctorId, id);
    if (!allowed) {
      throw ApiError.forbidden('No care relationship with this patient', 'NO_CARE_RELATIONSHIP');
    }
  } else if (user.role === 'LAB_TECH') {
    if (patient.labOrders.length === 0) {
      throw ApiError.forbidden('Patient has no laboratory orders', 'FORBIDDEN');
    }
    await logAudit({
      req,
      action: 'READ',
      entity: 'Patient',
      entityId: id,
      metadata: { scope: 'lab_tech_minimal' },
    });
    return {
      id: patient.id,
      patientCode: patient.patientCode,
      fullName: patient.fullName,
      dateOfBirth: patient.dateOfBirth,
      gender: patient.gender,
      labOrders: patient.labOrders,
    };
  }

  let medicalRecords = [];
  if (user.role === 'DOCTOR') {
    medicalRecords = await prisma.medicalRecord.findMany({
      where: { patientId: id },
      orderBy: { createdAt: 'desc' },
      include: {
        doctor: { select: { id: true, user: { select: { fullName: true } } } },
        diagnoses: true,
        prescriptions: true,
        vitals: { orderBy: { recordedAt: 'desc' }, take: 1 },
      },
    });
  }

  await logAudit({
    req,
    action: 'READ',
    entity: 'Patient',
    entityId: id,
  });

  return {
    ...patient,
    medicalRecords,
  };
}

export async function updatePatient(id, payload, req) {
  const existing = await prisma.patient.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound('Patient not found', 'PATIENT_NOT_FOUND');
  }

  const data = {};
  const changedFields = [];

  for (const field of [
    'fullName',
    'gender',
    'phone',
    'email',
    'address',
    'bloodGroup',
    'emergencyContact',
  ]) {
    if (payload[field] !== undefined) {
      const normalized = payload[field] === '' ? null : payload[field];
      if (normalized !== existing[field]) {
        data[field] = normalized;
        changedFields.push(field);
      }
    }
  }

  if (payload.dateOfBirth !== undefined) {
    const dob = new Date(payload.dateOfBirth);
    if (dob.toISOString().slice(0, 10) !== existing.dateOfBirth.toISOString().slice(0, 10)) {
      data.dateOfBirth = dob;
      changedFields.push('dateOfBirth');
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const patient = await tx.patient.update({
      where: { id },
      data,
    });
    await logAudit({
      tx,
      req,
      action: 'UPDATE',
      entity: 'Patient',
      entityId: id,
      metadata: { changedFields },
    });
    return patient;
  });

  return updated;
}

export async function archivePatient(id, req) {
  const existing = await prisma.patient.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound('Patient not found', 'PATIENT_NOT_FOUND');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const patient = await tx.patient.update({
      where: { id },
      data: { isArchived: !existing.isArchived },
    });
    await logAudit({
      tx,
      req,
      action: 'UPDATE',
      entity: 'Patient',
      entityId: id,
      metadata: { changedFields: ['isArchived'], isArchived: patient.isArchived },
    });
    return patient;
  });

  return updated;
}

export async function listAllergies(patientId, req) {
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) throw ApiError.notFound('Patient not found', 'PATIENT_NOT_FOUND');

  if (req.user.role === 'DOCTOR') {
    const allowed = await hasCareRelationship(req.user.doctorId, patientId);
    if (!allowed) throw ApiError.forbidden('No care relationship', 'NO_CARE_RELATIONSHIP');
  }

  return prisma.allergy.findMany({
    where: { patientId },
    orderBy: { createdAt: 'desc' },
  });
}

export async function addAllergy(patientId, payload, req) {
  const patient = await prisma.patient.findUnique({ where: { id: patientId } });
  if (!patient) throw ApiError.notFound('Patient not found', 'PATIENT_NOT_FOUND');

  if (req.user.role === 'DOCTOR') {
    const allowed = await hasCareRelationship(req.user.doctorId, patientId);
    if (!allowed) throw ApiError.forbidden('No care relationship', 'NO_CARE_RELATIONSHIP');
  }

  return prisma.$transaction(async (tx) => {
    const allergy = await tx.allergy.create({
      data: {
        patientId,
        substance: payload.substance,
        reaction: payload.reaction ?? null,
        severity: payload.severity,
      },
    });
    await logAudit({
      tx,
      req,
      action: 'CREATE',
      entity: 'Allergy',
      entityId: allergy.id,
      metadata: { patientId },
    });
    return allergy;
  });
}

export async function deleteAllergy(patientId, allergyId, req) {
  const allergy = await prisma.allergy.findFirst({
    where: { id: allergyId, patientId },
  });
  if (!allergy) throw ApiError.notFound('Allergy record not found', 'ALLERGY_NOT_FOUND');

  if (req.user.role === 'DOCTOR') {
    const allowed = await hasCareRelationship(req.user.doctorId, patientId);
    if (!allowed) throw ApiError.forbidden('No care relationship', 'NO_CARE_RELATIONSHIP');
  }

  await prisma.$transaction(async (tx) => {
    await tx.allergy.delete({ where: { id: allergyId } });
    await logAudit({
      tx,
      req,
      action: 'DELETE',
      entity: 'Allergy',
      entityId: allergyId,
      metadata: { patientId },
    });
  });
}
