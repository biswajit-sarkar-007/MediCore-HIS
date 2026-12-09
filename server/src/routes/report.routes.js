import { Router } from 'express';
import * as reportController from '../controllers/report.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';

const router = Router();
router.use(authenticate, authorize('ADMIN'));

router.get('/dashboard', reportController.getDashboard);
router.get('/:type', reportController.getReport);

export default router;
