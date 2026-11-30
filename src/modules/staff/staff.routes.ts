import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as controller from './staff.controller';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { upload } from '../../middleware/upload';
import {
  createStaffValidation,
  updateStaffValidation,
  availabilityValidation,
  staffIdParam,
} from './staff.validation';
import { param } from 'express-validator';

const router = Router();

router.use(authenticate);

router.get('/mine', authorize(UserRole.SHOP_OWNER, UserRole.ADMIN), controller.listMine);
router.post(
  '/',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(createStaffValidation),
  controller.create,
);

router.get(
  '/shop/:shopId',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate([param('shopId').isInt({ min: 1 }).toInt()]),
  controller.listByShop,
);
router.get(
  '/shop/:shopId/available',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate([param('shopId').isInt({ min: 1 }).toInt()]),
  controller.listAvailable,
);

router.get('/:id', validate(staffIdParam), controller.getById);
router.patch(
  '/:id',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN, UserRole.STAFF),
  validate(updateStaffValidation),
  controller.update,
);
router.patch(
  '/:id/availability',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN, UserRole.STAFF),
  validate(availabilityValidation),
  controller.setAvailability,
);
router.delete(
  '/:id',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(staffIdParam),
  controller.remove,
);
router.post(
  '/:id/avatar',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN, UserRole.STAFF),
  validate(staffIdParam),
  upload.single('image'),
  controller.uploadAvatar,
);

export default router;
