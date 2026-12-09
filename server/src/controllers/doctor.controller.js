import * as doctorService from '../services/doctor.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

export const listDepartments = asyncHandler(async (_req, res) => {
  const departments = await doctorService.listDepartments();
  return sendSuccess(res, departments);
});

export const createDepartment = asyncHandler(async (req, res) => {
  const dept = await doctorService.createDepartment(req.body.name, req);
  return sendSuccess(res, dept, 'Department created', 201);
});

export const listDoctors = asyncHandler(async (req, res) => {
  const { data, meta } = await doctorService.listDoctors(req.query);
  return sendPaginated(res, data, meta);
});

export const createDoctor = asyncHandler(async (req, res) => {
  const doctor = await doctorService.createDoctor(req.body, req);
  return sendSuccess(res, doctor, 'Doctor created', 201);
});

export const updateDoctor = asyncHandler(async (req, res) => {
  const doctor = await doctorService.updateDoctor(req.params.id, req.body, req);
  return sendSuccess(res, doctor, 'Doctor updated');
});

export const getSchedule = asyncHandler(async (req, res) => {
  const schedules = await doctorService.getDoctorSchedule(req.params.id);
  return sendSuccess(res, schedules);
});

export const updateSchedule = asyncHandler(async (req, res) => {
  const schedules = await doctorService.replaceDoctorSchedule(
    req.params.id,
    req.body.schedules,
    req
  );
  return sendSuccess(res, schedules, 'Schedule updated');
});

export const getAvailability = asyncHandler(async (req, res) => {
  const availability = await doctorService.getDoctorAvailability(req.params.id, req.query.date);
  return sendSuccess(res, availability);
});
