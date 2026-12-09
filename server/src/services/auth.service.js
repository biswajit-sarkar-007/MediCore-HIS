import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { logAudit } from './audit.service.js';
import { logger } from '../config/logger.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export async function login({ email, password, req }) {
  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    include: {
      role: true,
      doctor: { select: { id: true, departmentId: true, specialization: true } },
    },
  });

  if (!user) {
    await logAudit({
      req,
      action: 'LOGIN_FAILED',
      entity: 'User',
      metadata: { reason: 'unknown_email' },
    });
    throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    await logAudit({
      req,
      userId: user.id,
      action: 'LOGIN_FAILED',
      entity: 'User',
      entityId: user.id,
      metadata: { reason: 'account_deactivated' },
    });
    throw ApiError.forbidden('Account is deactivated', 'ACCOUNT_DEACTIVATED');
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await logAudit({
      req,
      userId: user.id,
      action: 'LOGIN_FAILED',
      entity: 'User',
      entityId: user.id,
      metadata: { reason: 'account_locked' },
    });
    throw ApiError.locked(
      `Account is temporarily locked. Try again after ${user.lockedUntil.toISOString()}`,
      'ACCOUNT_LOCKED'
    );
  }

  const passwordValid = await bcrypt.compare(password, user.passwordHash);
  if (!passwordValid) {
    const attempts = user.failedLoginAttempts + 1;
    const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: attempts,
        lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null,
      },
    });
    await logAudit({
      req,
      userId: user.id,
      action: 'LOGIN_FAILED',
      entity: 'User',
      entityId: user.id,
      metadata: { attempts, locked: shouldLock },
    });
    if (shouldLock) {
      throw ApiError.locked(
        `Account locked for ${LOCKOUT_MINUTES} minutes due to repeated failed login attempts`,
        'ACCOUNT_LOCKED'
      );
    }
    throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
    },
  });

  const token = jwt.sign(
    { sub: user.id, role: user.role.name },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN }
  );

  await logAudit({
    req,
    userId: user.id,
    action: 'LOGIN_SUCCESS',
    entity: 'User',
    entityId: user.id,
  });

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role.name,
      doctorId: user.doctor?.id ?? null,
    },
  };
}

export async function logout({ req }) {
  await logAudit({
    req,
    userId: req.user?.id ?? null,
    action: 'LOGOUT',
    entity: 'User',
    entityId: req.user?.id ?? null,
  });
}

export async function requestPasswordReset({ email, req }) {
  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user || !user.isActive) {
    return { message: 'If an active account exists for this email, a reset link has been generated.' };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });

  await logAudit({
    req,
    userId: user.id,
    action: 'PASSWORD_RESET_REQUESTED',
    entity: 'User',
    entityId: user.id,
  });

  if (env.NODE_ENV === 'development') {
    logger.info({ userId: user.id }, 'Password reset token generated (dev mode)');
  }

  return {
    message: 'If an active account exists for this email, a reset link has been generated.',
    ...(env.NODE_ENV !== 'production' ? { devResetToken: rawToken } : {}),
  };
}

export async function resetPassword({ token, newPassword, req }) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const resetRow = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!resetRow || resetRow.usedAt || resetRow.expiresAt < new Date()) {
    throw ApiError.badRequest('Invalid or expired password reset token', 'INVALID_RESET_TOKEN');
  }

  const passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_COST);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: resetRow.userId },
      data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
    });
    await tx.passwordResetToken.update({
      where: { id: resetRow.id },
      data: { usedAt: new Date() },
    });
    await logAudit({
      tx,
      req,
      userId: resetRow.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      entity: 'User',
      entityId: resetRow.userId,
    });
  });
}
