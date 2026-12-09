import { Router } from 'express';
import * as doctorController from '../controllers/doctor.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  availabilitySchema,
  createDoctorSchema,
  doctorIdParamSchema,
  listDoctorsSchema,
  updateDoctorSchema,
  updateScheduleSchema,
} from '../validators/doctor.validator.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  authorize('ADMIN', 'DOCTOR', 'RECEPTIONIST'),
  validate(listDoctorsSchema),
  doctorController.listDoctors
);

router.post('/', authorize('ADMIN'), validate(createDoctorSchema), doctorController.createDoctor);

router.patch('/:id', authorize('ADMIN'), validate(updateDoctorSchema), doctorController.updateDoctor);

router.get(
  '/:id/schedule',
  authorize('ADMIN', 'DOCTOR', 'RECEPTIONIST'),
  validate(doctorIdParamSchema),
  doctorController.getSchedule
);

router.put(
  '/:id/schedule',
  authorize('ADMIN', 'DOCTOR'),
  validate(updateScheduleSchema),
  doctorController.updateSchedule
);

router.get(
  '/:id/availability',
  authorize('ADMIN', 'DOCTOR', 'RECEPTIONIST'),
  validate(availabilitySchema),
  doctorController.getAvailability
);

export default router;
