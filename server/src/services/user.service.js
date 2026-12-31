import bcrypt from 'bcrypt';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { logAudit } from './audit.service.js';

export async function listUsers(query) {
  const { page, limit, skip, orderBy } = parsePagination(
    query,
    ['id', 'fullName', 'email', 'createdAt'],
    'createdAt:desc'
  );

  const where = {};
  if (query.q) {
    where.OR = [
      { fullName: { contains: query.q, mode: 'insensitive' } },
      { email: { contains: query.q, mode: 'insensitive' } },
    ];
  }
  if (query.role) {
    where.role = { name: query.role };
  }
  if (query.isActive !== undefined) {
    where.isActive = query.isActive === 'true';
  }

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        role: { select: { name: true } },
        doctor: {
          select: {
            id: true,
            specialization: true,
            licenseNumber: true,
            department: { select: { id: true, name: true } },
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  const data = users.map((u) => ({
    ...u,
    role: u.role.name,
  }));

  return { data, meta: buildMeta(page, limit, total) };
}

export async function createUser(payload, req) {
  const normalizedEmail = payload.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw ApiError.conflict('Email is already registered', 'EMAIL_TAKEN');
  }

  const role = await prisma.role.findUnique({ where: { name: payload.role } });
  if (!role) {
    throw ApiError.badRequest('Invalid role', 'INVALID_ROLE');
  }

  const passwordHash = await bcrypt.hash(payload.password, env.BCRYPT_COST);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        fullName: payload.fullName,
        roleId: role.id,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        createdAt: true,
        role: { select: { name: true } },
      },
    });

    let doctor = null;
    if (payload.role === 'DOCTOR' && payload.doctorProfile) {
      const dept = await tx.department.findUnique({
        where: { id: payload.doctorProfile.departmentId },
      });
      if (!dept) {
        throw ApiError.notFound('Department not found', 'DEPARTMENT_NOT_FOUND');
      }
      doctor = await tx.doctor.create({
        data: {
          userId: user.id,
          departmentId: payload.doctorProfile.departmentId,
          specialization: payload.doctorProfile.specialization,
          licenseNumber: payload.doctorProfile.licenseNumber,
          phone: payload.doctorProfile.phone ?? null,
          slotMinutes: payload.doctorProfile.slotMinutes ?? 15,
        },
      });
    }

    await logAudit({
      tx,
      req,
      action: 'CREATE',
      entity: 'User',
      entityId: user.id,
      metadata: { role: payload.role, hasDoctorProfile: Boolean(doctor) },
    });

    return {
      ...user,
      role: user.role.name,
      doctor,
    };
  });

  return created;
}

export async function updateUser(id, payload, req) {
  const existing = await prisma.user.findUnique({
    where: { id },
    include: { role: true },
  });
  if (!existing) {
    throw ApiError.notFound('User not found', 'USER_NOT_FOUND');
  }

  const data = {};
  const changedFields = [];

  if (payload.fullName !== undefined && payload.fullName !== existing.fullName) {
    data.fullName = payload.fullName;
    changedFields.push('fullName');
  }
  if (payload.isActive !== undefined && payload.isActive !== existing.isActive) {
    data.isActive = payload.isActive;
    changedFields.push('isActive');
  }
  if (payload.role !== undefined && payload.role !== existing.role.name) {
    const role = await prisma.role.findUnique({ where: { name: payload.role } });
    if (!role) {
      throw ApiError.badRequest('Invalid role', 'INVALID_ROLE');
    }
    data.roleId = role.id;
    changedFields.push('role');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        updatedAt: true,
        role: { select: { name: true } },
      },
    });

    await logAudit({
      tx,
      req,
      action: 'UPDATE',
      entity: 'User',
      entityId: id,
      metadata: { changedFields },
    });

    return { ...user, role: user.role.name };
  });

  return updated;
}
