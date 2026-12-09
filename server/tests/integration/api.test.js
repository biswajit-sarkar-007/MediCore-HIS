import bcrypt from 'bcrypt';
import request from 'supertest';
import { app } from '../../src/app.js';
import { prisma } from '../../src/config/prisma.js';

const PASSWORD = 'TestPassword@123';

async function resetTestDb() {
  await prisma.auditLog.deleteMany();
  await prisma.labResult.deleteMany();
  await prisma.labOrder.deleteMany();
  await prisma.labTest.deleteMany();
  await prisma.radiologyStudy.deleteMany();
  await prisma.medicalRecordAmendment.deleteMany();
  await prisma.vitalSign.deleteMany();
  await prisma.prescription.deleteMany();
  await prisma.diagnosis.deleteMany();
  await prisma.icd10Code.deleteMany();
  await prisma.medicalRecord.deleteMany();
  await prisma.appointment.deleteMany();
  await prisma.allergy.deleteMany();
  await prisma.patient.deleteMany();
  await prisma.doctorSchedule.deleteMany();
  await prisma.doctor.deleteMany();
  await prisma.department.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.role.deleteMany();
  await prisma.counter.deleteMany();
}

function getNextMondayDateStr() {
  const d = new Date();
  const diff = ((1 + 7 - d.getDay()) % 7) || 7;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}

describe('MediCore HIS Integration & Authorization Suite', () => {
  let adminAgent;
  let doctor1Agent;
  let doctor2Agent;
  let receptionAgent;
  let labTechAgent;

  let doctor1Id;
  let doctor2Id;
  let cbcTestId;
  let patientId;
  let appointmentId;
  let recordId;
  let labOrderId;

  beforeAll(async () => {
    await resetTestDb();

    const [rAdmin, rDoc, rRec, rLab] = await Promise.all([
      prisma.role.create({ data: { name: 'ADMIN' } }),
      prisma.role.create({ data: { name: 'DOCTOR' } }),
      prisma.role.create({ data: { name: 'RECEPTIONIST' } }),
      prisma.role.create({ data: { name: 'LAB_TECH' } }),
    ]);

    const dept = await prisma.department.create({ data: { name: 'General Medicine' } });
    const hash = await bcrypt.hash(PASSWORD, 4);

    await prisma.user.create({
      data: { email: 'admin@test.local', passwordHash: hash, fullName: 'Admin', roleId: rAdmin.id },
    });
    const doc1User = await prisma.user.create({
      data: { email: 'doc1@test.local', passwordHash: hash, fullName: 'Doc One', roleId: rDoc.id },
    });
    const doc2User = await prisma.user.create({
      data: { email: 'doc2@test.local', passwordHash: hash, fullName: 'Doc Two', roleId: rDoc.id },
    });
    await prisma.user.create({
      data: { email: 'rec@test.local', passwordHash: hash, fullName: 'Reception', roleId: rRec.id },
    });
    await prisma.user.create({
      data: { email: 'lab@test.local', passwordHash: hash, fullName: 'Lab Tech', roleId: rLab.id },
    });

    const doc1 = await prisma.doctor.create({
      data: {
        userId: doc1User.id,
        departmentId: dept.id,
        specialization: 'General',
        licenseNumber: 'LIC-001',
        slotMinutes: 15,
      },
    });
    doctor1Id = doc1.id;

    const doc2 = await prisma.doctor.create({
      data: {
        userId: doc2User.id,
        departmentId: dept.id,
        specialization: 'Cardio',
        licenseNumber: 'LIC-002',
        slotMinutes: 15,
      },
    });
    doctor2Id = doc2.id;

    await prisma.doctorSchedule.create({
      data: { doctorId: doctor1Id, dayOfWeek: 'MON', startTime: '09:00', endTime: '12:00', isActive: true },
    });

    const cbc = await prisma.labTest.create({
      data: { code: 'CBC', name: 'Complete Blood Count', unit: 'g/dL', referenceRange: '12-16' },
    });
    cbcTestId = cbc.id;

    await prisma.icd10Code.create({
      data: { code: 'J06.9', description: 'Acute URI', version: 'ICD-10 WHO 2019' },
    });

    const loginAs = async (email) => {
      const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
      const token = res.body.data.token;
      return {
        get: (url) => request(app).get(url).set('Authorization', `Bearer ${token}`),
        post: (url) => request(app).post(url).set('Authorization', `Bearer ${token}`),
        put: (url) => request(app).put(url).set('Authorization', `Bearer ${token}`),
        patch: (url) => request(app).patch(url).set('Authorization', `Bearer ${token}`),
        delete: (url) => request(app).delete(url).set('Authorization', `Bearer ${token}`),
      };
    };

    adminAgent = await loginAs('admin@test.local');
    doctor1Agent = await loginAs('doc1@test.local');
    doctor2Agent = await loginAs('doc2@test.local');
    receptionAgent = await loginAs('rec@test.local');
    labTechAgent = await loginAs('lab@test.local');
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('returns healthy status from /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.db).toBe('up');
  });

  it('rejects unauthenticated access with 401 and wrong role with 403', async () => {
    const unauth = await request(app).get('/api/patients');
    expect(unauth.status).toBe(401);

    const forbidden = await receptionAgent.get('/api/users');
    expect(forbidden.status).toBe(403);
  });

  it('locks account after 5 failed login attempts', async () => {
    const hash = await bcrypt.hash(PASSWORD, 4);
    const role = await prisma.role.findUnique({ where: { name: 'RECEPTIONIST' } });
    await prisma.user.create({
      data: { email: 'lockme@test.local', passwordHash: hash, fullName: 'Lock Test', roleId: role.id },
    });

    for (let i = 0; i < 4; i++) {
      const r = await request(app).post('/api/auth/login').send({ email: 'lockme@test.local', password: 'wrong' });
      expect(r.status).toBe(401);
    }
    const fifth = await request(app).post('/api/auth/login').send({ email: 'lockme@test.local', password: 'wrong' });
    expect(fifth.status).toBe(423);
  });

  it('registers patient with valid data, rejects invalid with 400, and detects duplicate', async () => {
    const invalid = await receptionAgent.post('/api/patients').send({ fullName: 'A' });
    expect(invalid.status).toBe(400);

    const valid = await receptionAgent.post('/api/patients').send({
      fullName: 'Fictional Patient One',
      dateOfBirth: '1994-03-10',
      gender: 'FEMALE',
      phone: '9876543210',
      bloodGroup: 'O_POS',
    });
    expect(valid.status).toBe(201);
    expect(valid.body.data.patientCode).toMatch(/^PAT-\d{4}$/);
    patientId = valid.body.data.id;

    const dup = await receptionAgent.post('/api/patients').send({
      fullName: 'Fictional Patient One',
      dateOfBirth: '1994-03-10',
      gender: 'FEMALE',
      phone: '9876543210',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('POSSIBLE_DUPLICATE');
  });

  it('books appointment, prevents outside schedule (422), and prevents concurrent double booking (409)', async () => {
    const monday = getNextMondayDateStr();
    const outsideSchedule = await receptionAgent.post('/api/appointments').send({
      patientId,
      doctorId: doctor1Id,
      startsAt: `${monday}T20:00:00+05:30`,
    });
    expect(outsideSchedule.status).toBe(422);

    const slotTime = `${monday}T09:30:00+05:30`;
    const [r1, r2] = await Promise.all([
      receptionAgent.post('/api/appointments').send({ patientId, doctorId: doctor1Id, startsAt: slotTime }),
      receptionAgent.post('/api/appointments').send({ patientId, doctorId: doctor1Id, startsAt: slotTime }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([201, 409]);
    appointmentId = r1.status === 201 ? r1.body.data.id : r2.body.data.id;
  });

  it('enforces appointment state machine transitions', async () => {
    const forbidden = await receptionAgent.patch(`/api/appointments/${appointmentId}`).send({ status: 'COMPLETED' });
    expect(forbidden.status).toBe(403);

    const invalid = await receptionAgent.patch(`/api/appointments/${appointmentId}`).send({ status: 'CHECKED_IN' });
    expect(invalid.status).toBe(422);

    const confirmed = await receptionAgent.patch(`/api/appointments/${appointmentId}`).send({ status: 'CONFIRMED' });
    expect(confirmed.status).toBe(200);
    const checkedIn = await receptionAgent.patch(`/api/appointments/${appointmentId}`).send({ status: 'CHECKED_IN' });
    expect(checkedIn.status).toBe(200);
  });

  it('enforces EMR care relationship, immutability on SIGN, and amendments', async () => {
    const recRes = await doctor1Agent.post('/api/medical-records').send({
      patientId,
      appointmentId,
      symptoms: 'Fever',
      clinicalNotes: 'Mild pharyngitis',
    });
    expect(recRes.status).toBe(201);
    recordId = recRes.body.data.id;

    // Receptionist and lab tech forbidden from clinical notes
    const recReadByReception = await receptionAgent.get(`/api/medical-records/${recordId}`);
    expect(recReadByReception.status).toBe(403);
    const recReadByLab = await labTechAgent.get(`/api/medical-records/${recordId}`);
    expect(recReadByLab.status).toBe(403);

    // Doctor 2 has no care relationship -> 403
    const recReadByDoc2 = await doctor2Agent.get(`/api/medical-records/${recordId}`);
    expect(recReadByDoc2.status).toBe(403);

    // Sign record
    const signRes = await doctor1Agent.post(`/api/medical-records/${recordId}/sign`);
    expect(signRes.status).toBe(200);
    expect(signRes.body.data.status).toBe('SIGNED');

    // Edit signed record -> 409
    const editSigned = await doctor1Agent.patch(`/api/medical-records/${recordId}`).send({ symptoms: 'Updated' });
    expect(editSigned.status).toBe(409);

    // Amend signed record -> 201
    const amendRes = await doctor1Agent.post(`/api/medical-records/${recordId}/amendments`).send({
      reason: 'Add follow-up note',
      amendment: 'Advised warm saline gargles.',
    });
    expect(amendRes.status).toBe(201);
  });

  it('enforces LIS workflow: order -> collect -> process -> result -> verify, and blocks invalid uploads', async () => {
    const badOrder = await doctor1Agent.post('/api/lab/orders').send({
      patientId: 999999,
      labTestId: cbcTestId,
    });
    expect(badOrder.status).toBe(404);

    const orderRes = await doctor1Agent.post('/api/lab/orders').send({
      patientId,
      labTestId: cbcTestId,
      priority: 'URGENT',
    });
    expect(orderRes.status).toBe(201);
    labOrderId = orderRes.body.data.id;

    await labTechAgent.patch(`/api/lab/orders/${labOrderId}`).send({ status: 'SAMPLE_COLLECTED' });
    await labTechAgent.patch(`/api/lab/orders/${labOrderId}`).send({ status: 'PROCESSING' });

    // Reject .exe upload
    const badUpload = await labTechAgent
      .post(`/api/lab/results/1/attachment`)
      .attach('file', Buffer.from('MZfakeexe'), { filename: 'bad.exe', contentType: 'application/x-msdownload' });
    expect(badUpload.status).toBe(415);

    const resultRes = await labTechAgent.post('/api/lab/results').send({
      labOrderId,
      value: '13.5',
      flag: 'NORMAL',
    });
    expect(resultRes.status).toBe(201);

    const verifyRes = await doctor1Agent.patch(`/api/lab/orders/${labOrderId}`).send({ status: 'VERIFIED' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.status).toBe('VERIFIED');
  });

  it('blocks deactivated user from using existing cookie and generates admin reports + audit logs', async () => {
    const dash = await adminAgent.get('/api/reports/dashboard');
    expect(dash.status).toBe(200);
    expect(dash.body.data.summary.totalPatients).toBeGreaterThanOrEqual(1);

    const csv = await adminAgent.get('/api/reports/appointments?format=csv');
    expect(csv.status).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');

    const logs = await adminAgent.get('/api/audit-logs');
    expect(logs.status).toBe(200);
    expect(logs.body.data.length).toBeGreaterThan(0);

    // Deactivate doctor2 and verify existing session is rejected
    await adminAgent.patch(`/api/users/${(await prisma.doctor.findUnique({ where: { id: doctor2Id } })).userId}`).send({
      isActive: false,
    });
    const doc2After = await doctor2Agent.get('/api/users/me');
    expect(doc2After.status).toBe(403);
  });
});
