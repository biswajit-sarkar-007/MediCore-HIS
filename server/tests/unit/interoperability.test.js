import {
  mapAppointmentToFhir,
  mapPatientToFhir,
  toFhirBundle,
} from '../../src/fhir/mappers/fhir.mappers.js';
import { buildHl7Ack, parseHl7Message } from '../../src/hl7/hl7.parser.js';

describe('FHIR R4-style mappers & HL7 v2 parser', () => {
  it('maps Patient to FHIR Patient resource and wraps in Bundle', () => {
    const fhirPatient = mapPatientToFhir({
      id: 1,
      patientCode: 'PAT-1001',
      fullName: 'Demo Patient',
      gender: 'MALE',
      phone: '9876543210',
      email: 'demo@example.test',
      dateOfBirth: new Date('1995-05-15'),
      isArchived: false,
    });
    expect(fhirPatient.resourceType).toBe('Patient');
    expect(fhirPatient.identifier[0].value).toBe('PAT-1001');
    expect(fhirPatient.gender).toBe('male');

    const bundle = toFhirBundle([fhirPatient]);
    expect(bundle.resourceType).toBe('Bundle');
    expect(bundle.type).toBe('searchset');
    expect(bundle.total).toBe(1);
  });

  it('maps Appointment to FHIR Appointment resource', () => {
    const fhirApt = mapAppointmentToFhir({
      id: 10,
      patientId: 1,
      doctorId: 2,
      status: 'COMPLETED',
      startsAt: new Date('2026-12-15T10:00:00Z'),
      endsAt: new Date('2026-12-15T10:15:00Z'),
    });
    expect(fhirApt.status).toBe('fulfilled');
    expect(fhirApt.participant).toHaveLength(2);
  });

  it('parses valid HL7 ORM^O01 message and builds ACK', () => {
    const raw = [
      'MSH|^~\\&|HIS|FAC|LIS|LAB|202612151000||ORM^O01|MSG001|P|2.5',
      'PID|1||PAT-1001||Sharma^Aarav',
      'ORC|NW|LAB-9001',
      'OBR|1|LAB-9001||CBC^Complete Blood Count',
    ].join('\n');

    const parsed = parseHl7Message(raw);
    expect(parsed.messageType).toBe('ORM^O01');
    expect(parsed.patientCode).toBe('PAT-1001');
    expect(parsed.testCode).toBe('CBC');

    const ack = buildHl7Ack(parsed.messageControlId, 'AA', 'Accepted');
    expect(ack).toContain('MSA|AA|MSG001|Accepted');
  });

  it('throws on malformed HL7 message without MSH', () => {
    expect(() => parseHl7Message('PID|1||PAT-1001')).toThrow('Missing MSH segment');
  });
});
