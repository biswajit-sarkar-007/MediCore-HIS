import { Router } from 'express';
import { z } from 'zod';
import * as doctorController from '../controllers/doctor.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', doctorController.listDepartments);
router.post(
  '/',
  authorize('ADMIN'),
  validate({ body: z.object({ name: z.string().trim().min(2).max(100) }).strict() }),
  doctorController.createDepartment
);

export default router;
