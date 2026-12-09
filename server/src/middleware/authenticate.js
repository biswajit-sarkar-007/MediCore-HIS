import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  const token =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  if (!token) {
    throw ApiError.unauthorized('Authentication required', 'UNAUTHENTICATED');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw ApiError.unauthorized('Session expired or invalid', 'SESSION_EXPIRED');
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    include: {
      role: true,
      doctor: { select: { id: true, departmentId: true, specialization: true, slotMinutes: true } },
    },
  });

  if (!user) {
    throw ApiError.unauthorized('Authentication required', 'UNAUTHENTICATED');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Account is deactivated', 'ACCOUNT_DEACTIVATED');
  }

  req.user = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role.name,
    doctorId: user.doctor?.id ?? null,
    doctor: user.doctor ?? null,
  };

  next();
});
