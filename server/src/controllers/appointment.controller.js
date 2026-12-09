import * as appointmentService from '../services/appointment.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

export const listAppointments = asyncHandler(async (req, res) => {
  const { data, meta } = await appointmentService.listAppointments(req.query, req.user);
  return sendPaginated(res, data, meta);
});

export const getAppointment = asyncHandler(async (req, res) => {
  const appointment = await appointmentService.getAppointmentById(req.params.id, req.user);
  return sendSuccess(res, appointment);
});

export const createAppointment = asyncHandler(async (req, res) => {
  const appointment = await appointmentService.createAppointment(req.body, req);
  return sendSuccess(res, appointment, 'Appointment booked successfully', 201);
});

export const updateAppointment = asyncHandler(async (req, res) => {
  const appointment = await appointmentService.updateAppointment(req.params.id, req.body, req);
  return sendSuccess(res, appointment, 'Appointment updated successfully');
});
