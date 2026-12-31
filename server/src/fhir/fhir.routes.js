import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logAudit } from '../services/audit.service.js';
import {
  buildCapabilityStatement,
  mapAppointmentToFhir,
  mapDoctorToFhirPractitioner,
  mapLabOrderToFhirServiceRequest,
  mapLabResultToFhirDiagnosticReport,
  mapPatientToFhir,
  mapVitalToFhirObservation,
  toFhirBundle,
  toOperationOutcome,
} from './mappers/fhir.mappers.js';

const router = Router();
router.use(authenticate);

function sendFhir(res, payload, status = 200) {
  res.setHeader('Content-Type', 'application/fhir+json');
  return res.status(status).json(payload);
}

router.get('/metadata', (_req, res) => {
  return sendFhir(res, buildCapabilityStatement());
});

router.get(
  '/Patient',
  authorize('ADMIN', 'RECEPTIONIST', 'DOCTOR'),
  asyncHandler(async (req, res) => {
    const count = Math.min(50, Number(req.query._count) || 20);
    const where = { isArchived: false };
    if (req.query.name) where.fullName = { contains: String(req.query.name), mode: 'insensitive' };
    if (req.query.identifier) where.patientCode = String(req.query.identifier);

    const patients = await prisma.patient.findMany({ where, take: count, orderBy: { id: 'asc' } });
    await logAudit({ req, action: 'READ', entity: 'FhirPatient', metadata: { count: patients.length } });
    return sendFhir(res, toFhirBundle(patients.map(mapPatientToFhir)));
  })
);

router.get(
  '/Patient/:id',
  authorize('ADMIN', 'RECEPTIONIST', 'DOCTOR'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const patient = await prisma.patient.findUnique({ where: { id } });
    if (!patient) {
      return sendFhir(res, toOperationOutcome('error', 'not-found', 'Patient not found'), 404);
    }
    await logAudit({ req, action: 'READ', entity: 'FhirPatient', entityId: id });
    return sendFhir(res, mapPatientToFhir(patient));
  })
);

router.get(
  '/Practitioner',
  authorize('ADMIN', 'RECEPTIONIST', 'DOCTOR'),
  asyncHandler(async (req, res) => {
    const doctors = await prisma.doctor.findMany({
      include: { user: { select: { fullName: true, isActive: true } } },
      take: 50,
    });
    return sendFhir(res, toFhirBundle(doctors.map(mapDoctorToFhirPractitioner)));
  })
);

router.get(
  '/Appointment',
  authorize('ADMIN', 'RECEPTIONIST', 'DOCTOR'),
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'DOCTOR' ? { doctorId: req.user.doctorId } : {};
    const appointments = await prisma.appointment.findMany({ where, take: 50, orderBy: { startsAt: 'desc' } });
    return sendFhir(res, toFhirBundle(appointments.map(mapAppointmentToFhir)));
  })
);

router.get(
  '/Observation',
  authorize('DOCTOR'),
  asyncHandler(async (req, res) => {
    const vitals = await prisma.vitalSign.findMany({
      where: { record: { doctorId: req.user.doctorId } },
      include: { record: { select: { patientId: true } } },
      take: 50,
      orderBy: { recordedAt: 'desc' },
    });
    return sendFhir(
      res,
      toFhirBundle(vitals.map((v) => mapVitalToFhirObservation(v, v.record.patientId)))
    );
  })
);

router.get(
  '/ServiceRequest',
  authorize('DOCTOR', 'LAB_TECH'),
  asyncHandler(async (req, res) => {
    const where = req.user.role === 'DOCTOR' ? { doctorId: req.user.doctorId } : {};
    const orders = await prisma.labOrder.findMany({
      where,
      include: { labTest: true },
      take: 50,
      orderBy: { createdAt: 'desc' },
    });
    return sendFhir(res, toFhirBundle(orders.map(mapLabOrderToFhirServiceRequest)));
  })
);

router.get(
  '/DiagnosticReport',
  authorize('DOCTOR', 'LAB_TECH'),
  asyncHandler(async (req, res) => {
    const where = {
      status: { in: ['COMPLETED', 'VERIFIED'] },
      ...(req.user.role === 'DOCTOR' ? { doctorId: req.user.doctorId } : {}),
    };
    const orders = await prisma.labOrder.findMany({
      where,
      include: { labTest: true, results: { orderBy: { revision: 'desc' }, take: 1 } },
      take: 50,
      orderBy: { createdAt: 'desc' },
    });
    return sendFhir(
      res,
      toFhirBundle(orders.map((o) => mapLabResultToFhirDiagnosticReport(o, o.results[0])))
    );
  })
);

export default router;
