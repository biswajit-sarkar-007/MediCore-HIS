import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { logAudit } from './audit.service.js';

const JS_DAY_TO_ENUM = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function toMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

export async function listDepartments() {
  return prisma.department.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { doctors: true } } },
  });
}

export async function createDepartment(name, req) {
  const existing = await prisma.department.findUnique({ where: { name } });
  if (existing) {
    throw ApiError.conflict('Department already exists', 'DEPARTMENT_EXISTS');
  }
  const dept = await prisma.department.create({ data: { name } });
  await logAudit({
    req,
    action: 'CREATE',
    entity: 'Department',
    entityId: dept.id,
    metadata: { name },
  });
  return dept;
}

export async function listDoctors(query) {
  const { page, limit, skip, orderBy } = parsePagination(
    query,
    ['id', 'specialization', 'createdAt'],
    'id:asc'
  );

  const where = {
    user: { isActive: true },
  };

  if (query.departmentId) where.departmentId = query.departmentId;
  if (query.specialization) where.specialization = { contains: query.specialization, mode: 'insensitive' };
  if (query.q) {
    where.OR = [
      { specialization: { contains: query.q, mode: 'insensitive' } },
      { licenseNumber: { contains: query.q, mode: 'insensitive' } },
      { user: { fullName: { contains: query.q, mode: 'insensitive' } } },
    ];
  }

  const [doctors, total] = await Promise.all([
    prisma.doctor.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      include: {
        user: { select: { id: true, fullName: true, email: true, isActive: true } },
        department: { select: { id: true, name: true } },
        schedules: { where: { isActive: true }, orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }] },
      },
    }),
    prisma.doctor.count({ where }),
  ]);

  return { data: doctors, meta: buildMeta(page, limit, total) };
}

export async function createDoctor(payload, req) {
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: { role: true, doctor: true },
  });
  if (!user) throw ApiError.notFound('User not found', 'USER_NOT_FOUND');
  if (user.role.name !== 'DOCTOR') {
    throw ApiError.badRequest('User must have DOCTOR role', 'INVALID_ROLE');
  }
  if (user.doctor) {
    throw ApiError.conflict('Doctor profile already exists for this user', 'DOCTOR_EXISTS');
  }

  const dept = await prisma.department.findUnique({ where: { id: payload.departmentId } });
  if (!dept) throw ApiError.notFound('Department not found', 'DEPARTMENT_NOT_FOUND');

  const doctor = await prisma.doctor.create({
    data: {
      userId: payload.userId,
      departmentId: payload.departmentId,
      specialization: payload.specialization,
      licenseNumber: payload.licenseNumber,
      phone: payload.phone ?? null,
      slotMinutes: payload.slotMinutes ?? 15,
    },
    include: {
      user: { select: { id: true, fullName: true, email: true } },
      department: true,
    },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'Doctor',
    entityId: doctor.id,
  });

  return doctor;
}

export async function updateDoctor(id, payload, req) {
  const existing = await prisma.doctor.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Doctor not found', 'DOCTOR_NOT_FOUND');

  if (payload.departmentId) {
    const dept = await prisma.department.findUnique({ where: { id: payload.departmentId } });
    if (!dept) throw ApiError.notFound('Department not found', 'DEPARTMENT_NOT_FOUND');
  }

  const doctor = await prisma.doctor.update({
    where: { id },
    data: payload,
    include: {
      user: { select: { id: true, fullName: true, email: true } },
      department: true,
    },
  });

  await logAudit({
    req,
    action: 'UPDATE',
    entity: 'Doctor',
    entityId: id,
    metadata: { changedFields: Object.keys(payload) },
  });

  return doctor;
}

export async function getDoctorSchedule(doctorId) {
  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) throw ApiError.notFound('Doctor not found', 'DOCTOR_NOT_FOUND');

  return prisma.doctorSchedule.findMany({
    where: { doctorId },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
  });
}

export async function replaceDoctorSchedule(doctorId, schedules, req) {
  const doctor = await prisma.doctor.findUnique({ where: { id: doctorId } });
  if (!doctor) throw ApiError.notFound('Doctor not found', 'DOCTOR_NOT_FOUND');

  if (req.user.role === 'DOCTOR' && req.user.doctorId !== doctorId) {
    throw ApiError.forbidden('Doctors can only update their own schedule', 'FORBIDDEN');
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.doctorSchedule.deleteMany({ where: { doctorId } });
    if (schedules.length > 0) {
      await tx.doctorSchedule.createMany({
        data: schedules.map((s) => ({
          doctorId,
          dayOfWeek: s.dayOfWeek,
          startTime: s.startTime,
          endTime: s.endTime,
          isActive: s.isActive ?? true,
        })),
      });
    }
    await logAudit({
      tx,
      req,
      action: 'UPDATE',
      entity: 'DoctorSchedule',
      entityId: doctorId,
      metadata: { count: schedules.length },
    });
    return tx.doctorSchedule.findMany({
      where: { doctorId },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  });

  return result;
}

/**
 * Computes available appointment slots for a doctor on a given YYYY-MM-DD date (Asia/Kolkata +05:30).
 */
export async function getDoctorAvailability(doctorId, dateStr) {
  const doctor = await prisma.doctor.findUnique({
    where: { id: doctorId },
    include: { schedules: { where: { isActive: true } } },
  });
  if (!doctor) throw ApiError.notFound('Doctor not found', 'DOCTOR_NOT_FOUND');

  const dayAnchor = new Date(`${dateStr}T00:00:00+05:30`);
  if (Number.isNaN(dayAnchor.getTime())) {
    throw ApiError.badRequest('Invalid date', 'VALIDATION_ERROR');
  }

  // Get day of week in Asia/Kolkata (+05:30)
  const istDate = new Date(dayAnchor.getTime() + 5.5 * 60 * 60 * 1000);
  const dayEnum = JS_DAY_TO_ENUM[istDate.getUTCDay()];
  const blocks = doctor.schedules.filter((s) => s.dayOfWeek === dayEnum);

  if (blocks.length === 0) {
    return { date: dateStr, dayOfWeek: dayEnum, slotMinutes: doctor.slotMinutes, slots: [] };
  }

  const dayStart = new Date(`${dateStr}T00:00:00+05:30`);
  const dayEnd = new Date(`${dateStr}T23:59:59+05:30`);

  const existingAppointments = await prisma.appointment.findMany({
    where: {
      doctorId,
      status: { notIn: ['CANCELLED', 'NO_SHOW'] },
      startsAt: { gte: dayStart, lte: dayEnd },
    },
    select: { startsAt: true, endsAt: true },
  });

  const now = new Date();
  const slots = [];
  const step = doctor.slotMinutes;

  for (const block of blocks) {
    const startMin = toMinutes(block.startTime);
    const endMin = toMinutes(block.endTime);

    for (let m = startMin; m + step <= endMin; m += step) {
      const hh = pad2(Math.floor(m / 60));
      const mm = pad2(m % 60);
      const slotStart = new Date(`${dateStr}T${hh}:${mm}:00+05:30`);
      const slotEnd = new Date(slotStart.getTime() + step * 60 * 1000);

      const isBooked = existingAppointments.some(
        (apt) => apt.startsAt < slotEnd && apt.endsAt > slotStart
      );
      const isPast = slotStart <= now;

      slots.push({
        startsAt: slotStart.toISOString(),
        endsAt: slotEnd.toISOString(),
        label: `${hh}:${mm}`,
        available: !isBooked && !isPast,
        booked: isBooked,
        past: isPast,
      });
    }
  }

  return { date: dateStr, dayOfWeek: dayEnum, slotMinutes: doctor.slotMinutes, slots };
}
