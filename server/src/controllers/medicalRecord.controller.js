import * as mrService from '../services/medicalRecord.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const createMedicalRecord = asyncHandler(async (req, res) => {
  const record = await mrService.createMedicalRecord(req.body, req);
  return sendSuccess(res, record, 'Medical record created', 201);
});

export const getMedicalRecord = asyncHandler(async (req, res) => {
  const record = await mrService.getMedicalRecordById(req.params.id, req);
  return sendSuccess(res, record);
});

export const listPatientRecords = asyncHandler(async (req, res) => {
  const records = await mrService.listPatientMedicalRecords(req.params.id, req);
  return sendSuccess(res, records);
});

export const updateMedicalRecord = asyncHandler(async (req, res) => {
  const record = await mrService.updateMedicalRecord(req.params.id, req.body, req);
  return sendSuccess(res, record, 'Medical record updated');
});

export const addDiagnosis = asyncHandler(async (req, res) => {
  const diagnosis = await mrService.addDiagnosis(req.params.id, req.body, req);
  return sendSuccess(res, diagnosis, 'Diagnosis added', 201);
});

export const addPrescription = asyncHandler(async (req, res) => {
  const prescription = await mrService.addPrescription(req.params.id, req.body, req);
  return sendSuccess(res, prescription, 'Prescription added', 201);
});

export const addVitals = asyncHandler(async (req, res) => {
  const vitals = await mrService.addVitals(req.params.id, req.body, req);
  return sendSuccess(res, vitals, 'Vitals recorded', 201);
});

export const signMedicalRecord = asyncHandler(async (req, res) => {
  const record = await mrService.signMedicalRecord(req.params.id, req);
  return sendSuccess(res, record, 'Medical record signed');
});

export const amendMedicalRecord = asyncHandler(async (req, res) => {
  const amendment = await mrService.amendMedicalRecord(req.params.id, req.body, req);
  return sendSuccess(res, amendment, 'Amendment added', 201);
});
