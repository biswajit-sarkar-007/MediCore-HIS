import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import {
  createUserSchema,
  listUsersSchema,
  updateUserSchema,
} from '../validators/user.validator.js';

const router = Router();

router.use(authenticate);

router.get('/me', userController.getMe);
router.get('/', authorize('ADMIN'), validate(listUsersSchema), userController.listUsers);
router.post('/', authorize('ADMIN'), validate(createUserSchema), userController.createUser);
router.patch('/:id', authorize('ADMIN'), validate(updateUserSchema), userController.updateUser);

export default router;
