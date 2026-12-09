import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';

const FORBIDDEN_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'clinicalNotes',
  'symptoms',
  'treatmentPlan',
  'amendment',
]);

function sanitizeMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object') return undefined;
  const clean = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (!FORBIDDEN_KEYS.has(key)) {
      clean[key] = value;
    }
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
}

/**
 * Append-only audit log writer. Never stores secrets or clinical text.
 */
export async function logAudit({
  tx = prisma,
  req = null,
  userId = null,
  action,
  entity,
  entityId = null,
  metadata = null,
}) {
  try {
    const resolvedUserId = userId ?? req?.user?.id ?? null;
    const ipAddress =
      req?.ip ||
      req?.headers?.['x-forwarded-for']?.toString().split(',')[0]?.trim() ||
      null;

    await tx.auditLog.create({
      data: {
        userId: resolvedUserId,
        action,
        entity,
        entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
        metadata: sanitizeMetadata(metadata),
        ipAddress,
      },
    });
  } catch (err) {
    logger.error({ err: err.message, action, entity }, 'Failed to write audit log');
  }
}
