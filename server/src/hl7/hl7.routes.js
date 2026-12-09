import express, { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateNextCode } from '../utils/codeGenerator.js';
import { logAudit } from '../services/audit.service.js';
import { buildHl7Ack, parseHl7Message } from './hl7.parser.js';

const router = Router();

function authenticateHl7(req, res, next) {
  const apiKey = req.headers['x-api-key'];
  if (apiKey && apiKey === env.HL7_API_KEY) {
    req.user = { id: null, role: 'SYSTEM_HL7' };
    return next();
  }
  return res.status(401).type('text/plain').send(buildHl7Ack('0', 'AE', 'Unauthorized HL7 client'));
}

router.post(
  '/lab',
  express.text({ type: ['text/plain', 'application/hl7-v2'] }),
  authenticateHl7,
  asyncHandler(async (req, res) => {
    let parsed;
    try {
      parsed = parseHl7Message(req.body);
    } catch (err) {
      return res.status(400).type('text/plain').send(buildHl7Ack('0', 'AE', err.message));
    }

    const { messageType, messageControlId, patientCode, orderCode, testCode, observations } = parsed;

    if (!['ORM^O01', 'ORU^R01'].includes(messageType)) {
      return res
        .status(422)
        .type('text/plain')
        .send(buildHl7Ack(messageControlId, 'AR', `Unsupported message type ${messageType}`));
    }

    const patient = await prisma.patient.findUnique({ where: { patientCode } });
    if (!patient) {
      return res
        .status(404)
        .type('text/plain')
        .send(buildHl7Ack(messageControlId, 'AE', `Unknown patient ${patientCode}`));
    }

    if (messageType === 'ORM^O01') {
      const labTest = await prisma.labTest.findUnique({ where: { code: testCode } });
      const doctor = await prisma.doctor.findFirst();
      if (!labTest || !doctor) {
        return res
          .status(422)
          .type('text/plain')
          .send(buildHl7Ack(messageControlId, 'AE', `Unknown test code ${testCode}`));
      }

      const order = await prisma.$transaction(async (tx) => {
        const newCode = orderCode || (await generateNextCode(tx, 'lab_order', 'LAB', 4, 0));
        const created = await tx.labOrder.create({
          data: {
            orderCode: newCode,
            patientId: patient.id,
            doctorId: doctor.id,
            labTestId: labTest.id,
            priority: 'ROUTINE',
            status: 'REQUESTED',
            clinicalInfo: 'Imported via HL7 ORM^O01',
          },
        });
        await logAudit({
          tx,
          req,
          action: 'CREATE',
          entity: 'LabOrder',
          entityId: created.id,
          metadata: { source: 'HL7_ORM_O01', orderCode: newCode },
        });
        return created;
      });

      return res
        .status(200)
        .type('text/plain')
        .send(buildHl7Ack(messageControlId, 'AA', `Order ${order.orderCode} accepted`));
    }

    // ORU^R01
    const order = await prisma.labOrder.findUnique({
      where: { orderCode },
      include: { results: { orderBy: { revision: 'desc' }, take: 1 } },
    });
    if (!order || order.patientId !== patient.id) {
      return res
        .status(404)
        .type('text/plain')
        .send(buildHl7Ack(messageControlId, 'AE', `Lab order ${orderCode} not found for patient`));
    }
    if (observations.length === 0) {
      return res
        .status(422)
        .type('text/plain')
        .send(buildHl7Ack(messageControlId, 'AE', 'No OBX observations in ORU^R01'));
    }

    const firstObs = observations[0];
    const nextRev = (order.results[0]?.revision ?? 0) + 1;
    await prisma.$transaction(async (tx) => {
      await tx.labResult.create({
        data: {
          labOrderId: order.id,
          revision: nextRev,
          value: firstObs.value,
          unit: firstObs.unit || null,
          referenceRange: firstObs.referenceRange || null,
          flag: ['NORMAL', 'HIGH', 'LOW', 'CRITICAL'].includes(firstObs.flag)
            ? firstObs.flag
            : 'NORMAL',
          remarks: 'Imported via HL7 ORU^R01',
          enteredById: 1,
        },
      });
      await tx.labOrder.update({
        where: { id: order.id },
        data: { status: 'COMPLETED' },
      });
      await logAudit({
        tx,
        req,
        action: 'CREATE',
        entity: 'LabResult',
        entityId: order.id,
        metadata: { source: 'HL7_ORU_R01', revision: nextRev },
      });
    });

    return res
      .status(200)
      .type('text/plain')
      .send(buildHl7Ack(messageControlId, 'AA', `Result for ${order.orderCode} recorded`));
  })
);

export default router;
