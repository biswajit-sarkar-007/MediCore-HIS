import { Router } from 'express';
import * as mrController from '../controllers/medicalRecord.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  addDiagnosisSchema,
  addPrescriptionSchema,
  addVitalsSchema,
  amendMedicalRecordSchema,
  createMedicalRecordSchema,
  recordIdParamSchema,
  updateMedicalRecordSchema,
} from '../validators/medicalRecord.validator.js';

const router = Router();
router.use(authenticate, authorize('DOCTOR'));

router.post('/', validate(createMedicalRecordSchema), mrController.createMedicalRecord);
router.get('/:id', validate(recordIdParamSchema), mrController.getMedicalRecord);
router.patch('/:id', validate(updateMedicalRecordSchema), mrController.updateMedicalRecord);
router.post('/:id/diagnoses', validate(addDiagnosisSchema), mrController.addDiagnosis);
router.post('/:id/prescriptions', validate(addPrescriptionSchema), mrController.addPrescription);
router.post('/:id/vitals', validate(addVitalsSchema), mrController.addVitals);
router.post('/:id/sign', validate(recordIdParamSchema), mrController.signMedicalRecord);
router.post('/:id/amendments', validate(amendMedicalRecordSchema), mrController.amendMedicalRecord);

export default router;
