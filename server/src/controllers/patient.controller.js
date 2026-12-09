import * as patientService from '../services/patient.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPaginated, sendSuccess } from '../utils/response.js';

export const listPatients = asyncHandler(async (req, res) => {
  const { data, meta } = await patientService.listPatients(req.query, req.user);
  return sendPaginated(res, data, meta);
});

export const registerPatient = asyncHandler(async (req, res) => {
  const patient = await patientService.registerPatient(req.body, req);
  return sendSuccess(res, patient, 'Patient registered successfully', 201);
});

export const getPatient = asyncHandler(async (req, res) => {
  const patient = await patientService.getPatientById(req.params.id, req);
  return sendSuccess(res, patient);
});

export const updatePatient = asyncHandler(async (req, res) => {
  const patient = await patientService.updatePatient(req.params.id, req.body, req);
  return sendSuccess(res, patient, 'Patient updated successfully');
});

export const archivePatient = asyncHandler(async (req, res) => {
  const patient = await patientService.archivePatient(req.params.id, req);
  return sendSuccess(
    res,
    patient,
    patient.isArchived ? 'Patient archived' : 'Patient unarchived'
  );
});

export const listAllergies = asyncHandler(async (req, res) => {
  const allergies = await patientService.listAllergies(req.params.id, req);
  return sendSuccess(res, allergies);
});

export const addAllergy = asyncHandler(async (req, res) => {
  const allergy = await patientService.addAllergy(req.params.id, req.body, req);
  return sendSuccess(res, allergy, 'Allergy added', 201);
});

export const deleteAllergy = asyncHandler(async (req, res) => {
  await patientService.deleteAllergy(req.params.id, req.params.allergyId, req);
  return sendSuccess(res, null, 'Allergy removed');
});
