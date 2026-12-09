import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import { PrismaClient } from '@prisma/client';

dotenv.config();

const prisma = new PrismaClient();
const DEFAULT_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || 'Medicore@2026!';
const BCRYPT_COST = Math.min(12, Number(process.env.BCRYPT_COST) || 12);

const ICD10_SAMPLE = [
  { code: 'A09', description: 'Infectious gastroenteritis and colitis, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'E11.9', description: 'Type 2 diabetes mellitus without complications', version: 'ICD-10 WHO 2019' },
  { code: 'E78.5', description: 'Hyperlipidemia, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'E03.9', description: 'Hypothyroidism, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'I10', description: 'Essential (primary) hypertension', version: 'ICD-10 WHO 2019' },
  { code: 'I20.9', description: 'Angina pectoris, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'I25.1', description: 'Atherosclerotic heart disease of native coronary artery', version: 'ICD-10 WHO 2019' },
  { code: 'J00', description: 'Acute nasopharyngitis [common cold]', version: 'ICD-10 WHO 2019' },
  { code: 'J02.9', description: 'Acute pharyngitis, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'J06.9', description: 'Acute upper respiratory infection, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'J18.9', description: 'Pneumonia, unspecified organism', version: 'ICD-10 WHO 2019' },
  { code: 'J45.9', description: 'Asthma, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'K21.9', description: 'Gastro-esophageal reflux disease without esophagitis', version: 'ICD-10 WHO 2019' },
  { code: 'K29.7', description: 'Gastritis, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'M17.9', description: 'Osteoarthritis of knee, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'M54.5', description: 'Low back pain', version: 'ICD-10 WHO 2019' },
  { code: 'N39.0', description: 'Urinary tract infection, site not specified', version: 'ICD-10 WHO 2019' },
  { code: 'R05', description: 'Cough', version: 'ICD-10 WHO 2019' },
  { code: 'R50.9', description: 'Fever, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'R51', description: 'Headache', version: 'ICD-10 WHO 2019' },
  { code: 'D50.9', description: 'Iron deficiency anemia, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'G43.9', description: 'Migraine, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'H66.9', description: 'Otitis media, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'L20.9', description: 'Atopic dermatitis, unspecified', version: 'ICD-10 WHO 2019' },
  { code: 'S93.4', description: 'Sprain of ankle', version: 'ICD-10 WHO 2019' },
];

const LAB_TESTS = [
  { code: 'CBC', name: 'Complete Blood Count (CBC)', unit: 'g/dL', referenceRange: '12.0-16.0' },
  { code: 'FBS', name: 'Blood Glucose Fasting', unit: 'mg/dL', referenceRange: '70-99' },
  { code: 'LIPID', name: 'Lipid Profile', unit: 'mg/dL', referenceRange: '<200' },
  { code: 'LFT', name: 'Liver Function Test (LFT)', unit: 'U/L', referenceRange: '7-56' },
  { code: 'KFT', name: 'Kidney Function Test (KFT)', unit: 'mg/dL', referenceRange: '0.6-1.2' },
  { code: 'URINE', name: 'Urine Routine Examination', unit: 'pH', referenceRange: '4.5-8.0' },
  { code: 'TSH', name: 'Thyroid Stimulating Hormone (TSH)', unit: 'mIU/L', referenceRange: '0.4-4.0' },
];

const FICTIONAL_NAMES = [
  'Aarav Sharma', 'Ananya Das', 'Rohan Verma', 'Priya Nair', 'Kabir Sen',
  'Meera Iyer', 'Vikram Roy', 'Sneha Patel', 'Arjun Mehta', 'Divya Kulkarni',
  'Siddharth Joshi', 'Kavita Rao', 'Nikhil Gupta', 'Pooja Chatterjee', 'Aditya Menon',
  'Ritu Banerjee', 'Karan Malhotra', 'Neha Kapoor', 'Vivek Tiwari', 'Swati Deshmukh',
  'Manish Sinha', 'Shreya Bose', 'Rahul Choudhary', 'Anjali Pillai', 'Deepak Mishra',
  'Tanvi Agarwal', 'Suresh Reddy', 'Nandini Krishnan', 'Gaurav Saxena', 'Ishita Dutta',
];

async function main() {
  console.log('Seeding MediCore HIS database...');

  // 1. Roles
  const roleNames = ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'LAB_TECH'];
  const roles = {};
  for (const name of roleNames) {
    roles[name] = await prisma.role.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 2. Departments
  const deptNames = ['General Medicine', 'Pediatrics', 'Orthopedics', 'Cardiology', 'Pathology/Lab'];
  const depts = {};
  for (const name of deptNames) {
    depts[name] = await prisma.department.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  // 3. Users
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, BCRYPT_COST);

  const staffUsers = [
    { email: 'admin@medicore.test', fullName: 'Demo Hospital Admin', role: 'ADMIN' },
    {
      email: 'doctor1@medicore.test',
      fullName: 'Dr. Demo General',
      role: 'DOCTOR',
      dept: 'General Medicine',
      specialization: 'General Physician',
      licenseNumber: 'MCI-DEMO-1001',
      phone: '9876500101',
    },
    {
      email: 'doctor2@medicore.test',
      fullName: 'Dr. Demo Cardio',
      role: 'DOCTOR',
      dept: 'Cardiology',
      specialization: 'Cardiologist',
      licenseNumber: 'MCI-DEMO-1002',
      phone: '9876500102',
    },
    {
      email: 'doctor3@medicore.test',
      fullName: 'Dr. Demo Ortho',
      role: 'DOCTOR',
      dept: 'Orthopedics',
      specialization: 'Orthopedic Surgeon',
      licenseNumber: 'MCI-DEMO-1003',
      phone: '9876500103',
    },
    { email: 'reception1@medicore.test', fullName: 'Demo Receptionist One', role: 'RECEPTIONIST' },
    { email: 'reception2@medicore.test', fullName: 'Demo Receptionist Two', role: 'RECEPTIONIST' },
    { email: 'lab1@medicore.test', fullName: 'Demo Lab Tech One', role: 'LAB_TECH' },
    { email: 'lab2@medicore.test', fullName: 'Demo Lab Tech Two', role: 'LAB_TECH' },
  ];

  const doctors = [];
  for (const s of staffUsers) {
    const user = await prisma.user.upsert({
      where: { email: s.email },
      update: { fullName: s.fullName, isActive: true },
      create: {
        email: s.email,
        passwordHash,
        fullName: s.fullName,
        roleId: roles[s.role].id,
      },
    });

    if (s.role === 'DOCTOR') {
      const doctor = await prisma.doctor.upsert({
        where: { userId: user.id },
        update: {},
        create: {
          userId: user.id,
          departmentId: depts[s.dept].id,
          specialization: s.specialization,
          licenseNumber: s.licenseNumber,
          phone: s.phone,
          slotMinutes: 15,
        },
      });
      doctors.push(doctor);

      // Mon-Sat schedule blocks: 09:00-13:00 and 15:00-18:00
      for (const day of ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']) {
        await prisma.doctorSchedule.upsert({
          where: {
            doctorId_dayOfWeek_startTime: { doctorId: doctor.id, dayOfWeek: day, startTime: '09:00' },
          },
          update: { endTime: '13:00', isActive: true },
          create: { doctorId: doctor.id, dayOfWeek: day, startTime: '09:00', endTime: '13:00', isActive: true },
        });
        await prisma.doctorSchedule.upsert({
          where: {
            doctorId_dayOfWeek_startTime: { doctorId: doctor.id, dayOfWeek: day, startTime: '15:00' },
          },
          update: { endTime: '18:00', isActive: true },
          create: { doctorId: doctor.id, dayOfWeek: day, startTime: '15:00', endTime: '18:00', isActive: true },
        });
      }
    }
  }

  // 4. ICD-10 codes
  for (const code of ICD10_SAMPLE) {
    await prisma.icd10Code.upsert({
      where: { code: code.code },
      update: { description: code.description },
      create: code,
    });
  }

  // 5. Lab tests catalog
  const labTests = [];
  for (const t of LAB_TESTS) {
    const test = await prisma.labTest.upsert({
      where: { code: t.code },
      update: { name: t.name, unit: t.unit, referenceRange: t.referenceRange },
      create: t,
    });
    labTests.push(test);
  }

  // 6. Seed 30 fictional patients (if not already seeded)
  const existingPatientsCount = await prisma.patient.count();
  const patients = [];
  if (existingPatientsCount === 0) {
    const genders = ['MALE', 'FEMALE'];
    const bloodGroups = ['O_POS', 'A_POS', 'B_POS', 'AB_POS', 'O_NEG', 'A_NEG'];

    for (let i = 0; i < 30; i++) {
      const code = `PAT-${1001 + i}`;
      const p = await prisma.patient.create({
        data: {
          patientCode: code,
          fullName: FICTIONAL_NAMES[i],
          dateOfBirth: new Date(1975 + (i % 30), i % 12, (i % 27) + 1),
          gender: genders[i % 2],
          phone: `987654${String(1000 + i).padStart(4, '0')}`,
          email: `patient${i + 1}@example.test`,
          address: `${10 + i} Demo Avenue, Guwahati`,
          bloodGroup: bloodGroups[i % bloodGroups.length],
          emergencyContact: `Contact ${i + 1} (987650${String(1000 + i)})`,
        },
      });
      patients.push(p);

      if (i % 5 === 0) {
        await prisma.allergy.create({
          data: {
            patientId: p.id,
            substance: i % 2 === 0 ? 'Penicillin' : 'Sulfa drugs',
            reaction: 'Skin rash',
            severity: 'MODERATE',
          },
        });
      }
    }

    // 7. Seed ~45 appointments across past 10 days and next 5 days
    const statusesPast = ['COMPLETED', 'COMPLETED', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
    const now = new Date();
    const adminUser = await prisma.user.findUnique({ where: { email: 'admin@medicore.test' } });

    const createdAppointments = [];
    for (let i = 0; i < 45; i++) {
      const dayOffset = (i % 15) - 10; // -10 to +4
      const targetDate = new Date(now);
      targetDate.setDate(now.getDate() + dayOffset);
      if (targetDate.getDay() === 0) targetDate.setDate(targetDate.getDate() + 1); // skip Sunday

      const slotHour = 9 + (i % 4);
      const slotMin = (Math.floor(i / 4) % 4) * 15;
      const dateStr = targetDate.toISOString().slice(0, 10);
      const startsAt = new Date(
        `${dateStr}T${String(slotHour).padStart(2, '0')}:${String(slotMin).padStart(2, '0')}:00+05:30`
      );
      const endsAt = new Date(startsAt.getTime() + 15 * 60 * 1000);
      const doctor = doctors[i % doctors.length];
      const patient = patients[i % patients.length];
      const status =
        dayOffset < 0
          ? statusesPast[i % statusesPast.length]
          : dayOffset === 0
            ? 'CHECKED_IN'
            : 'SCHEDULED';

      try {
        const apt = await prisma.appointment.create({
          data: {
            patientId: patient.id,
            doctorId: doctor.id,
            startsAt,
            endsAt,
            status,
            reason: i % 2 === 0 ? 'Routine follow-up consultation' : 'Fever and cough',
            cancelReason: status === 'CANCELLED' ? 'Patient rescheduled' : null,
            createdById: adminUser.id,
          },
        });
        createdAppointments.push(apt);
      } catch {
        // Ignore rare collision
      }
    }

    // 8. Seed sample Medical Records & Lab Orders
    for (let i = 0; i < 5; i++) {
      const apt = createdAppointments[i];
      if (!apt) continue;
      const record = await prisma.medicalRecord.create({
        data: {
          recordCode: `REC-${String(i + 1).padStart(4, '0')}`,
          patientId: apt.patientId,
          doctorId: apt.doctorId,
          appointmentId: apt.id,
          symptoms: 'Mild fever, sore throat for 2 days',
          clinicalNotes: 'Patient alert and oriented. Pharynx mildly erythematous.',
          treatmentPlan: 'Rest, hydration, and symptomatic relief.',
          status: i < 3 ? 'SIGNED' : 'DRAFT',
          signedAt: i < 3 ? new Date() : null,
          diagnoses: {
            create: {
              description: 'Acute upper respiratory infection, unspecified',
              icd10Code: 'J06.9',
              isPrimary: true,
            },
          },
          prescriptions: {
            create: {
              medication: 'Paracetamol 500mg',
              dosage: '1 tablet',
              frequency: 'TID after meals',
              durationDays: 5,
              instructions: 'Take only if fever > 100F',
            },
          },
          vitals: {
            create: {
              temperatureC: 37.8,
              pulseBpm: 84,
              systolicBp: 120,
              diastolicBp: 78,
              spo2Percent: 98,
              weightKg: 68.5,
              heightCm: 170.0,
            },
          },
        },
      });

      // Lab orders at different statuses
      const labStatuses = ['REQUESTED', 'SAMPLE_COLLECTED', 'PROCESSING', 'COMPLETED', 'VERIFIED'];
      const orderStatus = labStatuses[i % labStatuses.length];
      const labOrder = await prisma.labOrder.create({
        data: {
          orderCode: `LAB-${String(i + 1).padStart(4, '0')}`,
          patientId: apt.patientId,
          doctorId: apt.doctorId,
          labTestId: labTests[i % labTests.length].id,
          appointmentId: apt.id,
          priority: i === 0 ? 'URGENT' : 'ROUTINE',
          status: orderStatus,
          clinicalInfo: 'Baseline panel for consultation',
          sampleCollectedAt: orderStatus !== 'REQUESTED' ? new Date() : null,
          verifiedById: orderStatus === 'VERIFIED' ? adminUser.id : null,
          verifiedAt: orderStatus === 'VERIFIED' ? new Date() : null,
        },
      });

      if (['COMPLETED', 'VERIFIED'].includes(orderStatus)) {
        const labTech = await prisma.user.findUnique({ where: { email: 'lab1@medicore.test' } });
        await prisma.labResult.create({
          data: {
            labOrderId: labOrder.id,
            revision: 1,
            value: '13.8',
            unit: labTests[i % labTests.length].unit,
            referenceRange: labTests[i % labTests.length].referenceRange,
            flag: 'NORMAL',
            remarks: 'Within normal reference limits',
            enteredById: labTech.id,
          },
        });
      }

      if (i < 2 && record) {
        await prisma.radiologyStudy.create({
          data: {
            patientId: apt.patientId,
            studyUid: `1.2.840.10008.5.1.4.1.1.${100 + i}`,
            modality: i === 0 ? 'XR' : 'US',
            description: i === 0 ? 'Chest X-Ray PA View' : 'Abdominal Ultrasound',
            studyDate: new Date(),
            pacsReference: `PACS-DEMO-${1000 + i}`,
          },
        });
      }
    }

    // 9. Initialize counters
    await prisma.counter.upsert({ where: { name: 'patient' }, update: { value: 1030 }, create: { name: 'patient', value: 1030 } });
    await prisma.counter.upsert({ where: { name: 'medical_record' }, update: { value: 5 }, create: { name: 'medical_record', value: 5 } });
    await prisma.counter.upsert({ where: { name: 'lab_order' }, update: { value: 5 }, create: { name: 'lab_order', value: 5 } });
  }

  console.log('MediCore HIS seed completed.');
}

main()
  .catch((e) => {
    console.error('Seed error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
