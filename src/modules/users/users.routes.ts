import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as controller from './users.controller';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { upload } from '../../middleware/upload';
import {
  updateProfileValidation,
  updateStatusValidation,
  userIdParam,
} from './users.validation';

const router = Router();

router.use(authenticate);

router.patch('/me', validate(updateProfileValidation), controller.updateMe);
router.delete('/me', controller.deleteMe);
router.post('/me/avatar', upload.single('image'), controller.uploadAvatar);

router.get('/', authorize(UserRole.ADMIN), controller.list);
router.get('/:id', validate(userIdParam), controller.getById);
router.patch(
  '/:id/status',
  authorize(UserRole.ADMIN),
  validate(updateStatusValidation),
  controller.updateStatus,
);
router.delete('/:id', authorize(UserRole.ADMIN), validate(userIdParam), controller.deleteById);

export default router;
