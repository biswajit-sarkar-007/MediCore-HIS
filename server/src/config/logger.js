import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.NODE_ENV === 'test' ? 'silent' : env.LOG_LEVEL,
  redact: {
    paths: [
      'req.headers.cookie',
      'req.headers.authorization',
      'req.body.password',
      'req.body.passwordHash',
      'req.body.token',
      'req.body.clinicalNotes',
      'req.body.symptoms',
      'req.body.treatmentPlan',
      'req.body.amendment',
      'password',
      'passwordHash',
      'token',
    ],
    censor: '[REDACTED]',
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});
