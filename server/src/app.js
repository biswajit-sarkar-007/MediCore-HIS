import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import yaml from 'js-yaml';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { corsOptions } from './config/cors.js';
import { logger } from './config/logger.js';
import { prisma } from './config/prisma.js';
import { requestId } from './middleware/requestId.js';
import { globalRateLimiter } from './middleware/rateLimiters.js';
import { requireCustomHeader } from './middleware/authorize.js';
import { errorHandler } from './middleware/errorHandler.js';
import { ApiError } from './utils/ApiError.js';

import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
import patientRoutes from './routes/patient.routes.js';
import doctorRoutes from './routes/doctor.routes.js';
import departmentRoutes from './routes/department.routes.js';
import appointmentRoutes from './routes/appointment.routes.js';
import medicalRecordRoutes from './routes/medicalRecord.routes.js';
import icd10Routes from './routes/icd10.routes.js';
import labRoutes from './routes/lab.routes.js';
import reportRoutes from './routes/report.routes.js';
import auditLogRoutes from './routes/auditLog.routes.js';
import radiologyRoutes from './routes/radiology.routes.js';
import fhirRoutes from './fhir/fhir.routes.js';
import hl7Routes from './hl7/hl7.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const openapiPath = path.resolve(__dirname, '../openapi.yaml');
const openapiDoc = yaml.load(fs.readFileSync(openapiPath, 'utf8'));

export const app = express();

app.use(requestId);
app.use(
  pinoHttp({
    logger,
    genReqId: (req) => req.id,
    autoLogging: process.env.NODE_ENV !== 'test',
  })
);
app.use(helmet());
app.use(cors(corsOptions));
app.use(globalRateLimiter);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(requireCustomHeader);

app.get('/api/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return res.status(200).json({
      success: true,
      message: 'OK',
      data: {
        status: 'ok',
        db: 'up',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
      },
    });
  } catch {
    return res.status(503).json({
      success: false,
      message: 'Database unavailable',
      data: { status: 'degraded', db: 'down' },
    });
  }
});

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapiDoc));

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/departments', departmentRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/medical-records', medicalRecordRoutes);
app.use('/api/icd10', icd10Routes);
app.use('/api/lab', labRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/radiology', radiologyRoutes);
app.use('/api/fhir', fhirRoutes);
app.use('/api/integrations/hl7', hl7Routes);

app.use((_req, _res, next) => {
  next(ApiError.notFound('Endpoint not found', 'ROUTE_NOT_FOUND'));
});

app.use(errorHandler);
