import { format as formatCsv } from 'fast-csv';
import PDFDocument from 'pdfkit';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { logAudit } from './audit.service.js';

export async function getDashboardMetrics() {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const fourteenDaysAgo = new Date(now);
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);
  fourteenDaysAgo.setHours(0, 0, 0, 0);

  const [
    totalPatients,
    newPatientsThisMonth,
    totalDoctors,
    todayAppointments,
    completedToday,
    cancelledToday,
    completedMonth,
    cancelledMonth,
    pendingLabTests,
    completedLabReports,
    appointmentsByStatusRaw,
    labOrdersByStatusRaw,
    appointmentsLast14DaysRaw,
    recentAppointments,
    recentPatients,
  ] = await Promise.all([
    prisma.patient.count({ where: { isArchived: false } }),
    prisma.patient.count({ where: { isArchived: false, registeredAt: { gte: startOfMonth } } }),
    prisma.doctor.count({ where: { user: { isActive: true } } }),
    prisma.appointment.count({ where: { startsAt: { gte: startOfToday, lte: endOfToday } } }),
    prisma.appointment.count({
      where: { status: 'COMPLETED', startsAt: { gte: startOfToday, lte: endOfToday } },
    }),
    prisma.appointment.count({
      where: { status: 'CANCELLED', startsAt: { gte: startOfToday, lte: endOfToday } },
    }),
    prisma.appointment.count({
      where: { status: 'COMPLETED', startsAt: { gte: startOfMonth } },
    }),
    prisma.appointment.count({
      where: { status: 'CANCELLED', startsAt: { gte: startOfMonth } },
    }),
    prisma.labOrder.count({
      where: { status: { in: ['REQUESTED', 'SAMPLE_COLLECTED', 'PROCESSING'] } },
    }),
    prisma.labOrder.count({
      where: { status: { in: ['COMPLETED', 'VERIFIED'] } },
    }),
    prisma.appointment.groupBy({ by: ['status'], _count: { id: true } }),
    prisma.labOrder.groupBy({ by: ['status'], _count: { id: true } }),
    prisma.$queryRaw`
      SELECT DATE("startsAt") as day, COUNT(*) as count
      FROM appointments
      WHERE "startsAt" >= ${fourteenDaysAgo}
      GROUP BY DATE("startsAt")
      ORDER BY day ASC
    `,
    prisma.appointment.findMany({
      take: 8,
      orderBy: { startsAt: 'desc' },
      include: {
        patient: { select: { patientCode: true, fullName: true } },
        doctor: { select: { user: { select: { fullName: true } }, department: { select: { name: true } } } },
      },
    }),
    prisma.patient.findMany({
      where: { isArchived: false },
      take: 8,
      orderBy: { registeredAt: 'desc' },
      select: { id: true, patientCode: true, fullName: true, gender: true, phone: true, registeredAt: true },
    }),
  ]);

  return {
    summary: {
      totalPatients,
      newPatientsThisMonth,
      totalDoctors,
      todayAppointments,
      completedToday,
      cancelledToday,
      completedMonth,
      cancelledMonth,
      pendingLabTests,
      completedLabReports,
    },
    appointmentsByStatus: appointmentsByStatusRaw.map((r) => ({
      status: r.status,
      count: Number(r._count.id),
    })),
    labOrdersByStatus: labOrdersByStatusRaw.map((r) => ({
      status: r.status,
      count: Number(r._count.id),
    })),
    appointmentsPerDay: appointmentsLast14DaysRaw.map((r) => ({
      day: r.day instanceof Date ? r.day.toISOString().slice(0, 10) : String(r.day),
      count: Number(r.count),
    })),
    recentAppointments,
    recentPatients,
  };
}

function buildDateRange(from, to) {
  if (!from && !to) return undefined;
  const range = {};
  if (from) range.gte = new Date(from);
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    range.lte = end;
  }
  return range;
}

export async function generateReport(type, query, req) {
  const { page, limit, skip } = parsePagination(query, ['id'], 'id:desc');
  const exportMode = query.format === 'csv' || query.format === 'pdf';
  const dateRange = buildDateRange(query.from, query.to);

  let rows = [];
  let total = 0;
  let title = '';

  if (type === 'patients') {
    title = 'Patient Registration Report';
    const where = { isArchived: false };
    if (dateRange) where.registeredAt = dateRange;

    const [items, count] = await Promise.all([
      prisma.patient.findMany({
        where,
        ...(exportMode ? {} : { skip, take: limit }),
        orderBy: { registeredAt: 'desc' },
        select: {
          patientCode: true,
          fullName: true,
          gender: true,
          bloodGroup: true,
          phone: true,
          registeredAt: true,
        },
      }),
      prisma.patient.count({ where }),
    ]);
    total = count;
    rows = items.map((p) => ({
      patientCode: p.patientCode,
      fullName: p.fullName,
      gender: p.gender,
      bloodGroup: p.bloodGroup,
      phone: p.phone,
      registeredAt: p.registeredAt.toISOString(),
    }));
  } else if (type === 'appointments') {
    title = 'Appointment Summary Report';
    const where = {};
    if (dateRange) where.startsAt = dateRange;
    if (query.doctorId) where.doctorId = Number(query.doctorId);
    if (query.status) where.status = query.status;

    const [items, count] = await Promise.all([
      prisma.appointment.findMany({
        where,
        ...(exportMode ? {} : { skip, take: limit }),
        orderBy: { startsAt: 'desc' },
        include: {
          patient: { select: { patientCode: true, fullName: true } },
          doctor: { select: { user: { select: { fullName: true } }, department: { select: { name: true } } } },
        },
      }),
      prisma.appointment.count({ where }),
    ]);
    total = count;
    rows = items.map((a) => ({
      appointmentId: a.id,
      patientCode: a.patient.patientCode,
      patientName: a.patient.fullName,
      doctorName: a.doctor.user.fullName,
      department: a.doctor.department.name,
      startsAt: a.startsAt.toISOString(),
      status: a.status,
    }));
  } else if (type === 'doctor-activity') {
    title = 'Doctor Activity Report';
    const whereDoc = {};
    if (query.doctorId) whereDoc.id = Number(query.doctorId);

    const doctors = await prisma.doctor.findMany({
      where: whereDoc,
      include: {
        user: { select: { fullName: true } },
        department: { select: { name: true } },
        appointments: {
          where: dateRange ? { startsAt: dateRange } : undefined,
          select: { status: true },
        },
        labOrders: {
          where: dateRange ? { createdAt: dateRange } : undefined,
          select: { id: true },
        },
      },
    });
    total = doctors.length;
    const sliced = exportMode ? doctors : doctors.slice(skip, skip + limit);
    rows = sliced.map((d) => ({
      doctorId: d.id,
      doctorName: d.user.fullName,
      department: d.department.name,
      specialization: d.specialization,
      totalAppointments: d.appointments.length,
      completedAppointments: d.appointments.filter((a) => a.status === 'COMPLETED').length,
      cancelledAppointments: d.appointments.filter((a) => a.status === 'CANCELLED').length,
      labOrdersCreated: d.labOrders.length,
    }));
  } else if (type === 'laboratory') {
    title = 'Laboratory Summary Report';
    const where = {};
    if (dateRange) where.createdAt = dateRange;
    if (query.status) where.status = query.status;
    if (query.labTestId) where.labTestId = Number(query.labTestId);

    const [items, count] = await Promise.all([
      prisma.labOrder.findMany({
        where,
        ...(exportMode ? {} : { skip, take: limit }),
        orderBy: { createdAt: 'desc' },
        include: {
          patient: { select: { patientCode: true, fullName: true } },
          labTest: { select: { code: true, name: true } },
          results: { orderBy: { revision: 'desc' }, take: 1 },
        },
      }),
      prisma.labOrder.count({ where }),
    ]);
    total = count;
    rows = items.map((o) => ({
      orderCode: o.orderCode,
      patientCode: o.patient.patientCode,
      patientName: o.patient.fullName,
      testCode: o.labTest.code,
      testName: o.labTest.name,
      priority: o.priority,
      status: o.status,
      latestFlag: o.results[0]?.flag ?? 'PENDING',
      createdAt: o.createdAt.toISOString(),
    }));
  } else if (type === 'patient-visits') {
    title = 'Patient Visit History Report';
    const where = {};
    if (dateRange) where.startsAt = dateRange;
    if (query.patientCode) {
      where.patient = { patientCode: query.patientCode };
    }

    const [items, count] = await Promise.all([
      prisma.appointment.findMany({
        where,
        ...(exportMode ? {} : { skip, take: limit }),
        orderBy: { startsAt: 'desc' },
        include: {
          patient: { select: { patientCode: true, fullName: true } },
          doctor: { select: { user: { select: { fullName: true } }, department: { select: { name: true } } } },
        },
      }),
      prisma.appointment.count({ where }),
    ]);
    total = count;
    // Never include clinical note text in Patient Visit History export
    rows = items.map((a) => ({
      patientCode: a.patient.patientCode,
      patientName: a.patient.fullName,
      doctorName: a.doctor.user.fullName,
      department: a.doctor.department.name,
      visitDate: a.startsAt.toISOString(),
      status: a.status,
    }));
  } else {
    throw ApiError.badRequest('Unsupported report type', 'INVALID_REPORT_TYPE');
  }

  if (exportMode) {
    await logAudit({
      req,
      action: 'EXPORT',
      entity: 'Report',
      entityId: type,
      metadata: { format: query.format, rowCount: rows.length },
    });
  }

  return { title, rows, meta: buildMeta(page, limit, total) };
}

export async function streamCsv(res, filename, rows) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const csvStream = formatCsv({ headers: true });
  csvStream.pipe(res);
  for (const row of rows) {
    csvStream.write(row);
  }
  csvStream.end();
}

export async function streamPdf(res, filename, title, rows) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  doc.pipe(res);

  doc.fontSize(16).fillColor('#0B2545').text('MediCore HIS — ' + title);
  doc.fontSize(9).fillColor('#555555').text(`Generated at: ${new Date().toISOString()}`);
  doc.moveDown();

  if (rows.length === 0) {
    doc.fontSize(11).fillColor('#333333').text('No records match the selected filters.');
  } else {
    const keys = Object.keys(rows[0]);
    doc.fontSize(8).fillColor('#0B2545').text(keys.join(' | '));
    doc.moveTo(40, doc.y + 2).lineTo(555, doc.y + 2).stroke('#CCCCCC');
    doc.moveDown(0.5);

    for (const row of rows.slice(0, 200)) {
      const line = keys.map((k) => String(row[k] ?? '')).join(' | ');
      doc.fontSize(8).fillColor('#222222').text(line);
    }
  }

  doc.end();
}
