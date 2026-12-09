import { Router } from 'express';
import * as labController from '../controllers/lab.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { uploadLabAttachment } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  createLabOrderSchema,
  labIdParamSchema,
  listLabOrdersSchema,
  submitLabResultSchema,
  updateLabOrderSchema,
} from '../validators/lab.validator.js';

const router = Router();
router.use(authenticate);

router.get('/tests', authorize('DOCTOR', 'LAB_TECH'), labController.listLabTests);

router.post('/orders', authorize('DOCTOR'), validate(createLabOrderSchema), labController.createLabOrder);

router.get(
  '/orders',
  authorize('DOCTOR', 'LAB_TECH'),
  validate(listLabOrdersSchema),
  labController.listLabOrders
);

router.get(
  '/orders/:id',
  authorize('DOCTOR', 'LAB_TECH'),
  validate(labIdParamSchema),
  labController.getLabOrder
);

router.patch(
  '/orders/:id',
  authorize('DOCTOR', 'LAB_TECH'),
  validate(updateLabOrderSchema),
  labController.updateLabOrder
);

router.post(
  '/results',
  authorize('LAB_TECH'),
  validate(submitLabResultSchema),
  labController.submitLabResult
);

router.post(
  '/results/:id/attachment',
  authorize('LAB_TECH'),
  validate(labIdParamSchema),
  uploadLabAttachment.single('file'),
  labController.attachResultFile
);

export default router;
