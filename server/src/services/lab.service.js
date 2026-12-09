import fs from 'node:fs';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { generateNextCode } from '../utils/codeGenerator.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { hasCareRelationship } from '../policies/careRelationship.policy.js';
import { logAudit } from './audit.service.js';
import { verifyMagicBytes } from '../middleware/upload.js';

const LAB_TRANSITIONS = {
  REQUESTED: ['SAMPLE_COLLECTED', 'CANCELLED'],
  SAMPLE_COLLECTED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['COMPLETED'],
  COMPLETED: ['VERIFIED'],
  VERIFIED: [],
  CANCELLED: [],
};

export async function listLabTests() {
  return prisma.labTest.findMany({ orderBy: { name: 'asc' } });
}

export async function createLabOrder(payload, req) {
  const doctorId = req.user.doctorId;
  if (!doctorId) throw ApiError.forbidden('Doctor profile required', 'FORBIDDEN');

  const [patient, labTest] = await Promise.all([
    prisma.patient.findUnique({ where: { id: payload.patientId } }),
    prisma.labTest.findUnique({ where: { id: payload.labTestId } }),
  ]);

  if (!patient || patient.isArchived) {
    throw ApiError.notFound('Patient not found', 'PATIENT_NOT_FOUND');
  }
  if (!labTest) {
    throw ApiError.notFound('Lab test not found', 'LAB_TEST_NOT_FOUND');
  }

  return prisma.$transaction(async (tx) => {
    const orderCode = await generateNextCode(tx, 'lab_order', 'LAB', 4, 0);
    const order = await tx.labOrder.create({
      data: {
        orderCode,
        patientId: payload.patientId,
        doctorId,
        labTestId: payload.labTestId,
        appointmentId: payload.appointmentId ?? null,
        priority: payload.priority,
        clinicalInfo: payload.clinicalInfo ?? null,
        status: 'REQUESTED',
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
        labTest: true,
        doctor: { select: { id: true, user: { select: { fullName: true } } } },
      },
    });

    await logAudit({
      tx,
      req,
      action: 'CREATE',
      entity: 'LabOrder',
      entityId: order.id,
      metadata: { orderCode, patientId: payload.patientId, labTestCode: labTest.code },
    });

    return order;
  });
}

export async function listLabOrders(query, user) {
  const { page, limit, skip, orderBy } = parsePagination(
    query,
    ['id', 'createdAt', 'priority', 'status'],
    'createdAt:desc'
  );

  const where = {};
  if (query.status) where.status = query.status;
  if (query.priority) where.priority = query.priority;
  if (query.patientId) where.patientId = query.patientId;
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt.gte = new Date(query.from);
    if (query.to) {
      const toDate = new Date(query.to);
      toDate.setHours(23, 59, 59, 999);
      where.createdAt.lte = toDate;
    }
  }

  if (user.role === 'DOCTOR') {
    where.OR = [
      { doctorId: user.doctorId },
      { patient: { appointments: { some: { doctorId: user.doctorId, status: { not: 'CANCELLED' } } } } },
      { patient: { medicalRecords: { some: { doctorId: user.doctorId } } } },
    ];
  }

  const [orders, total] = await Promise.all([
    prisma.labOrder.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true, gender: true, dateOfBirth: true } },
        labTest: true,
        doctor: { select: { id: true, user: { select: { fullName: true } } } },
        results: { orderBy: { revision: 'desc' } },
      },
    }),
    prisma.labOrder.count({ where }),
  ]);

  return { data: orders, meta: buildMeta(page, limit, total) };
}

export async function getLabOrderById(id, req) {
  const order = await prisma.labOrder.findUnique({
    where: { id },
    include: {
      patient: { select: { id: true, patientCode: true, fullName: true, gender: true, dateOfBirth: true } },
      labTest: true,
      doctor: { select: { id: true, user: { select: { fullName: true } } } },
      results: { orderBy: { revision: 'desc' } },
    },
  });
  if (!order) throw ApiError.notFound('Lab order not found', 'LAB_ORDER_NOT_FOUND');

  if (req.user.role === 'DOCTOR') {
    const allowed = await hasCareRelationship(req.user.doctorId, order.patientId);
    if (!allowed) throw ApiError.forbidden('No care relationship with this patient', 'NO_CARE_RELATIONSHIP');
  }

  return order;
}

export async function updateLabOrderStatus(id, payload, req) {
  const order = await prisma.labOrder.findUnique({
    where: { id },
    include: { results: true },
  });
  if (!order) throw ApiError.notFound('Lab order not found', 'LAB_ORDER_NOT_FOUND');

  const { status, cancelReason } = payload;
  const user = req.user;

  if (user.role === 'LAB_TECH' && !['SAMPLE_COLLECTED', 'PROCESSING'].includes(status)) {
    throw ApiError.forbidden(
      'Lab technicians can only transition orders to SAMPLE_COLLECTED or PROCESSING',
      'FORBIDDEN'
    );
  }
  if (user.role === 'DOCTOR') {
    if (!['CANCELLED', 'VERIFIED'].includes(status)) {
      throw ApiError.forbidden('Doctors can only cancel or verify lab orders', 'FORBIDDEN');
    }
    const allowed = await hasCareRelationship(user.doctorId, order.patientId);
    if (!allowed) {
      throw ApiError.forbidden('No care relationship with this patient', 'NO_CARE_RELATIONSHIP');
    }
  }

  const allowedNext = LAB_TRANSITIONS[order.status] || [];
  if (!allowedNext.includes(status)) {
    throw ApiError.unprocessable(
      `Invalid lab order status transition from ${order.status} to ${status}`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  if (status === 'CANCELLED') {
    if (order.sampleCollectedAt) {
      throw ApiError.unprocessable('Cannot cancel order after sample collection', 'INVALID_STATUS_TRANSITION');
    }
    if (!cancelReason) {
      throw ApiError.badRequest('cancelReason is required when cancelling', 'VALIDATION_ERROR');
    }
  }

  if (status === 'VERIFIED' && order.results.length === 0) {
    throw ApiError.unprocessable('Cannot verify lab order without at least one result', 'RESULT_REQUIRED');
  }

  const data = { status };
  if (status === 'SAMPLE_COLLECTED') data.sampleCollectedAt = new Date();
  if (status === 'CANCELLED') data.cancelReason = cancelReason;
  if (status === 'VERIFIED') {
    data.verifiedById = user.id;
    data.verifiedAt = new Date();
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.labOrder.update({
      where: { id },
      data,
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
        labTest: true,
        results: { orderBy: { revision: 'desc' } },
      },
    });
    await logAudit({
      tx,
      req,
      action: status === 'VERIFIED' ? 'VERIFY' : 'STATUS_CHANGE',
      entity: 'LabOrder',
      entityId: id,
      metadata: { fromStatus: order.status, toStatus: status },
    });
    return updated;
  });
}

export async function submitLabResult(payload, req) {
  const order = await prisma.labOrder.findUnique({
    where: { id: payload.labOrderId },
    include: { labTest: true, results: { orderBy: { revision: 'desc' }, take: 1 } },
  });
  if (!order) throw ApiError.notFound('Lab order not found', 'LAB_ORDER_NOT_FOUND');

  if (!['PROCESSING', 'COMPLETED'].includes(order.status)) {
    throw ApiError.unprocessable(
      `Cannot submit results when order status is ${order.status}`,
      'INVALID_STATUS_TRANSITION'
    );
  }

  const nextRevision = (order.results[0]?.revision ?? 0) + 1;

  return prisma.$transaction(async (tx) => {
    const result = await tx.labResult.create({
      data: {
        labOrderId: order.id,
        revision: nextRevision,
        value: payload.value,
        unit: payload.unit ?? order.labTest.unit ?? null,
        referenceRange: payload.referenceRange ?? order.labTest.referenceRange ?? null,
        flag: payload.flag,
        remarks: payload.remarks ?? null,
        enteredById: req.user.id,
      },
    });

    if (order.status === 'PROCESSING') {
      await tx.labOrder.update({
        where: { id: order.id },
        data: { status: 'COMPLETED' },
      });
    }

    await logAudit({
      tx,
      req,
      action: 'CREATE',
      entity: 'LabResult',
      entityId: result.id,
      metadata: { labOrderId: order.id, revision: nextRevision, flag: payload.flag },
    });

    return result;
  });
}

export async function attachResultFile(resultId, file, req) {
  if (!file) {
    throw ApiError.badRequest('File is required', 'VALIDATION_ERROR');
  }

  const validMagic = verifyMagicBytes(file.path, file.mimetype);
  if (!validMagic) {
    fs.unlinkSync(file.path);
    throw new ApiError(415, 'UNSUPPORTED_FILE_TYPE', 'File signature does not match declared content type');
  }

  const result = await prisma.labResult.findUnique({ where: { id: resultId } });
  if (!result) {
    fs.unlinkSync(file.path);
    throw ApiError.notFound('Lab result not found', 'LAB_RESULT_NOT_FOUND');
  }

  const updated = await prisma.labResult.update({
    where: { id: resultId },
    data: { attachmentPath: file.filename },
  });

  await logAudit({
    req,
    action: 'UPDATE',
    entity: 'LabResult',
    entityId: resultId,
    metadata: { attachmentUploaded: true },
  });

  return updated;
}
