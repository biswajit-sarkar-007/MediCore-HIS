import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export function errorHandler(err, req, res, _next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: {
        code: err.code,
        details: err.details || [],
      },
    });
  }

  if (err instanceof ZodError) {
    const details = err.errors.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      error: {
        code: 'VALIDATION_ERROR',
        details,
      },
    });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      success: false,
      message: `File exceeds maximum size of ${env.MAX_UPLOAD_MB}MB`,
      error: { code: 'FILE_TOO_LARGE', details: [] },
    });
  }

  if (err?.code === 'P2002') {
    return res.status(409).json({
      success: false,
      message: 'Resource already exists',
      error: { code: 'UNIQUE_CONSTRAINT', details: [] },
    });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({
      success: false,
      message: 'Record not found',
      error: { code: 'NOT_FOUND', details: [] },
    });
  }

  logger.error({ err: { message: err.message, name: err.name }, requestId: req.id }, 'Unhandled server error');

  return res.status(500).json({
    success: false,
    message: env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error',
    error: {
      code: 'INTERNAL_ERROR',
      details: [],
    },
  });
}
