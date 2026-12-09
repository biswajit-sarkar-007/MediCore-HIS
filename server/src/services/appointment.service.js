import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { logAudit } from './audit.service.js';

const JS_DAY_TO_ENUM = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const ALLOWED_TRANSITIONS = {
  SCHEDULED: ['CONFIRMED', 'CANCELLED', 'NO_SHOW'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function getIstDayAndMinutes(date) {
  const ist = new Date(date.getTime() + 5.5 * 60 * 60 * 1000);
  const dayOfWeek = JS_DAY_TO_ENUM[ist.getUTCDay()];
  const minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  return { dayOfWeek, minutes };
}

function assertWithinSchedule(schedules, startsAt, slotMinutes) {
  const { dayOfWeek, minutes } = getIstDayAndMinutes(startsAt);
  const endMinutes = minutes + slotMinutes;

  const matchingBlock = schedules.find((s) => {
    if (!s.isActive || s.dayOfWeek !== dayOfWeek) return false;
    const blockStart = toMinutes(s.startTime);
    const blockEnd = toMinutes(s.endTime);
    if (minutes < blockStart || endMinutes > blockEnd) return false;
    return (minutes - blockStart) % slotMinutes === 0;
  });

  if (!matchingBlock) {
    throw ApiError.unprocessable(
      'Requested time is outside doctor active schedule or not aligned to slot grid',
      'OUTSIDE_DOCTOR_SCHEDULE'
    );
  }
}

async function checkConflicts(tx, { doctorId, patientId, startsAt, endsAt, excludeId = null }) {
  const baseWhere = {
    status: { notIn: ['CANCELLED', 'NO_SHOW'] },
    startsAt: { lt: endsAt },
    endsAt: { gt: startsAt },
    ...(excludeId ? { id: { not: excludeId } } : {}),
  };

  const [doctorConflict, patientConflict] = await Promise.all([
    tx.appointment.findFirst({
      where: { ...baseWhere, doctorId },
      select: { id: true, startsAt: true, endsAt: true },
    }),
    tx.appointment.findFirst({
      where: { ...baseWhere, patientId },
      select: { id: true, startsAt: true, endsAt: true },
    }),
  ]);

  if (doctorConflict) {
    throw ApiError.conflict(
      'Doctor already has an appointment during this time slot',
      'APPOINTMENT_CONFLICT'
    );
  }
  if (patientConflict) {
    throw ApiError.conflict(
      'Patient already has an overlapping appointment during this time slot',
      'APPOINTMENT_CONFLICT'
    );
  }
}

export async function listAppointments(query, user) {
  const { page, limit, skip, orderBy } = parsePagination(
    query,
    ['id', 'startsAt', 'status', 'createdAt'],
    'startsAt:asc'
  );

  const where = {};
  if (user.role === 'DOCTOR') {
    where.doctorId = user.doctorId;
  } else if (query.doctorId) {
    where.doctorId = query.doctorId;
  }

  if (query.patientId) where.patientId = query.patientId;
  if (query.status) where.status = query.status;
  if (query.from || query.to) {
    where.startsAt = {};
    if (query.from) where.startsAt.gte = new Date(query.from);
    if (query.to) {
      const toDate = new Date(query.to);
      toDate.setHours(23, 59, 59, 999);
      where.startsAt.lte = toDate;
    }
  }

  const [appointments, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: {
        patient: {
          select: { id: true, patientCode: true, fullName: true, phone: true, gender: true },
        },
        doctor: {
          select: {
            id: true,
            specialization: true,
            slotMinutes: true,
            user: { select: { fullName: true } },
            department: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.appointment.count({ where }),
  ]);

  return { data: appointments, meta: buildMeta(page, limit, total) };
}

export async function getAppointmentById(id, user) {
  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      patient: {
        select: { id: true, patientCode: true, fullName: true, phone: true, dateOfBirth: true, gender: true },
      },
      doctor: {
        select: {
          id: true,
          specialization: true,
          slotMinutes: true,
          user: { select: { fullName: true } },
          department: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!appointment) {
    throw ApiError.notFound('Appointment not found', 'APPOINTMENT_NOT_FOUND');
  }

  if (user.role === 'DOCTOR' && appointment.doctorId !== user.doctorId) {
    throw ApiError.forbidden('You can only view your own appointments', 'FORBIDDEN');
  }

  return appointment;
}

export async function createAppointment(payload, req) {
  const startsAt = new Date(payload.startsAt);
  const now = new Date();
  const isPast = startsAt <= now;

  if (isPast && !(req.user.role === 'ADMIN' && payload.allowPastOverride)) {
    throw ApiError.unprocessable('Cannot book an appointment in the past', 'INVALID_APPOINTMENT_TIME');
  }

  const patient = await prisma.patient.findUnique({ where: { id: payload.patientId } });
  if (!patient || patient.isArchived) {
    throw ApiError.notFound('Active patient not found', 'PATIENT_NOT_FOUND');
  }

  const appointment = await prisma.$transaction(async (tx) => {
    // Lock doctor row to serialize concurrent bookings for the same doctor
    const locked = await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${payload.doctorId} FOR UPDATE`;
    if (!locked || locked.length === 0) {
      throw ApiError.notFound('Doctor not found', 'DOCTOR_NOT_FOUND');
    }

    const doctor = await tx.doctor.findUnique({
      where: { id: payload.doctorId },
      include: { user: true, schedules: true },
    });
    if (!doctor || !doctor.user.isActive) {
      throw ApiError.notFound('Active doctor not found', 'DOCTOR_NOT_FOUND');
    }

    assertWithinSchedule(doctor.schedules, startsAt, doctor.slotMinutes);

    const endsAt = new Date(startsAt.getTime() + doctor.slotMinutes * 60 * 1000);
    await checkConflicts(tx, {
      doctorId: doctor.id,
      patientId: patient.id,
      startsAt,
      endsAt,
    });

    const created = await tx.appointment.create({
      data: {
        patientId: patient.id,
        doctorId: doctor.id,
        startsAt,
        endsAt,
        status: 'SCHEDULED',
        reason: payload.reason ?? null,
        createdById: req.user.id,
      },
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
        doctor: {
          select: {
            id: true,
            specialization: true,
            user: { select: { fullName: true } },
          },
        },
      },
    });

    await logAudit({
      tx,
      req,
      action: 'CREATE',
      entity: 'Appointment',
      entityId: created.id,
      metadata: {
        patientId: patient.id,
        doctorId: doctor.id,
        pastOverride: Boolean(isPast && payload.allowPastOverride),
      },
    });

    return created;
  });

  return appointment;
}

export async function updateAppointment(id, payload, req) {
  const existing = await prisma.appointment.findUnique({
    where: { id },
    include: { doctor: { include: { schedules: true } } },
  });
  if (!existing) {
    throw ApiError.notFound('Appointment not found', 'APPOINTMENT_NOT_FOUND');
  }

  const user = req.user;

  if (user.role === 'DOCTOR') {
    if (existing.doctorId !== user.doctorId) {
      throw ApiError.forbidden('You can only update your own appointments', 'FORBIDDEN');
    }
    if (payload.startsAt) {
      throw ApiError.forbidden('Doctors cannot reschedule appointments', 'FORBIDDEN');
    }
    if (payload.status && !['IN_PROGRESS', 'COMPLETED'].includes(payload.status)) {
      throw ApiError.forbidden(
        'Doctors can only transition appointments to IN_PROGRESS or COMPLETED',
        'FORBIDDEN'
      );
    }
  } else if (user.role === 'RECEPTIONIST') {
    if (
      payload.status &&
      !['CONFIRMED', 'CHECKED_IN', 'CANCELLED', 'NO_SHOW'].includes(payload.status)
    ) {
      throw ApiError.forbidden(
        'Receptionists can only set CONFIRMED, CHECKED_IN, CANCELLED, or NO_SHOW',
        'FORBIDDEN'
      );
    }
  }

  if (payload.status && payload.status !== existing.status) {
    const allowedNext = ALLOWED_TRANSITIONS[existing.status] || [];
    if (!allowedNext.includes(payload.status)) {
      throw ApiError.unprocessable(
        `Invalid status transition from ${existing.status} to ${payload.status}`,
        'INVALID_STATUS_TRANSITION'
      );
    }
    if (payload.status === 'CANCELLED' && !payload.cancelReason) {
      throw ApiError.badRequest('cancelReason is required when cancelling', 'VALIDATION_ERROR');
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const data = {};
    const changedFields = [];

    if (payload.startsAt) {
      if (['COMPLETED', 'CANCELLED', 'NO_SHOW'].includes(existing.status)) {
        throw ApiError.unprocessable('Cannot reschedule a terminal appointment', 'INVALID_STATUS_TRANSITION');
      }
      const newStart = new Date(payload.startsAt);
      if (newStart <= new Date() && !(user.role === 'ADMIN' && payload.allowPastOverride)) {
        throw ApiError.unprocessable('Cannot reschedule into the past', 'INVALID_APPOINTMENT_TIME');
      }

      await tx.$queryRaw`SELECT id FROM doctors WHERE id = ${existing.doctorId} FOR UPDATE`;
      assertWithinSchedule(existing.doctor.schedules, newStart, existing.doctor.slotMinutes);
      const newEnd = new Date(newStart.getTime() + existing.doctor.slotMinutes * 60 * 1000);

      await checkConflicts(tx, {
        doctorId: existing.doctorId,
        patientId: existing.patientId,
        startsAt: newStart,
        endsAt: newEnd,
        excludeId: existing.id,
      });

      data.startsAt = newStart;
      data.endsAt = newEnd;
      changedFields.push('startsAt', 'endsAt');
    }

    if (payload.status && payload.status !== existing.status) {
      data.status = payload.status;
      changedFields.push('status');
    }
    if (payload.reason !== undefined) {
      data.reason = payload.reason;
      changedFields.push('reason');
    }
    if (payload.cancelReason !== undefined) {
      data.cancelReason = payload.cancelReason;
      changedFields.push('cancelReason');
    }

    const result = await tx.appointment.update({
      where: { id },
      data,
      include: {
        patient: { select: { id: true, patientCode: true, fullName: true } },
        doctor: {
          select: {
            id: true,
            specialization: true,
            user: { select: { fullName: true } },
          },
        },
      },
    });

    await logAudit({
      tx,
      req,
      action: payload.status ? 'STATUS_CHANGE' : 'UPDATE',
      entity: 'Appointment',
      entityId: id,
      metadata: {
        changedFields,
        fromStatus: existing.status,
        toStatus: result.status,
      },
    });

    return result;
  });

  return updated;
}
