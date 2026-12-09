import { Router } from 'express';
import * as appointmentController from '../controllers/appointment.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  appointmentIdParamSchema,
  createAppointmentSchema,
  listAppointmentsSchema,
  updateAppointmentSchema,
} from '../validators/appointment.validator.js';

const router = Router();
router.use(authenticate);

router.get(
  '/',
  authorize('ADMIN', 'RECEPTIONIST', 'DOCTOR'),
  validate(listAppointmentsSchema),
  appointmentController.listAppointments
);

router.post(
  '/',
  authorize('ADMIN', 'RECEPTIONIST'),
  validate(createAppointmentSchema),
  appointmentController.createAppointment
);

router.get(
  '/:id',
  authorize('ADMIN', 'RECEPTIONIST', 'DOCTOR'),
  validate(appointmentIdParamSchema),
  appointmentController.getAppointment
);

router.patch(
  '/:id',
  authorize('ADMIN', 'RECEPTIONIST', 'DOCTOR'),
  validate(updateAppointmentSchema),
  appointmentController.updateAppointment
);

export default router;
