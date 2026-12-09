import { Router } from 'express';
import * as patientController from '../controllers/patient.controller.js';
import * as mrController from '../controllers/medicalRecord.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  createAllergySchema,
  createPatientSchema,
  deleteAllergySchema,
  listPatientsSchema,
  patientIdParamSchema,
  updatePatientSchema,
} from '../validators/patient.validator.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize('ADMIN', 'RECEPTIONIST', 'DOCTOR', 'LAB_TECH'),
  validate(listPatientsSchema),
  patientController.listPatients
);

router.post(
  '/',
  authorize('ADMIN', 'RECEPTIONIST'),
  validate(createPatientSchema),
  patientController.registerPatient
);

router.get(
  '/:id',
  authorize('ADMIN', 'RECEPTIONIST', 'DOCTOR', 'LAB_TECH'),
  validate(patientIdParamSchema),
  patientController.getPatient
);

router.put(
  '/:id',
  authorize('ADMIN', 'RECEPTIONIST'),
  validate(updatePatientSchema),
  patientController.updatePatient
);

router.patch(
  '/:id/archive',
  authorize('ADMIN'),
  validate(patientIdParamSchema),
  patientController.archivePatient
);

router.get(
  '/:id/allergies',
  authorize('DOCTOR', 'ADMIN'),
  validate(patientIdParamSchema),
  patientController.listAllergies
);

router.post(
  '/:id/allergies',
  authorize('DOCTOR', 'ADMIN'),
  validate(createAllergySchema),
  patientController.addAllergy
);

router.delete(
  '/:id/allergies/:allergyId',
  authorize('DOCTOR', 'ADMIN'),
  validate(deleteAllergySchema),
  patientController.deleteAllergy
);

router.get(
  '/:id/medical-records',
  authorize('DOCTOR'),
  validate(patientIdParamSchema),
  mrController.listPatientRecords
);

export default router;
