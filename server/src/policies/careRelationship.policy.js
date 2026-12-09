import { prisma } from '../config/prisma.js';

/**
 * A doctor has a care relationship with a patient if:
 * (a) an appointment (status != CANCELLED) exists between them, OR
 * (b) the doctor authored a medical record for the patient, OR
 * (c) the doctor ordered a lab test for the patient.
 */
export async function hasCareRelationship(doctorId, patientId, tx = prisma) {
  if (!doctorId || !patientId) return false;

  const [appointment, record, labOrder] = await Promise.all([
    tx.appointment.findFirst({
      where: {
        doctorId,
        patientId,
        status: { not: 'CANCELLED' },
      },
      select: { id: true },
    }),
    tx.medicalRecord.findFirst({
      where: { doctorId, patientId },
      select: { id: true },
    }),
    tx.labOrder.findFirst({
      where: { doctorId, patientId },
      select: { id: true },
    }),
  ]);

  return Boolean(appointment || record || labOrder);
}
