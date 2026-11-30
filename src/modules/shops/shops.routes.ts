import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as controller from './shops.controller';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { upload } from '../../middleware/upload';
import {
  createShopValidation,
  updateShopValidation,
  shopIdParam,
  toggleOpenValidation,
  hoursValidation,
  holidayValidation,
  removeHolidayValidation,
  listShopsValidation,
} from './shops.validation';

const router = Router();

router.get('/public', validate(listShopsValidation), controller.listPublic);
router.get('/public/:id', validate(shopIdParam), controller.getById);

router.use(authenticate);

router.get('/mine', authorize(UserRole.SHOP_OWNER, UserRole.ADMIN), controller.listMine);
router.post(
  '/',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(createShopValidation),
  controller.create,
);
router.get('/:id', validate(shopIdParam), controller.getById);
router.patch(
  '/:id',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(updateShopValidation),
  controller.update,
);
router.patch(
  '/:id/open',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(toggleOpenValidation),
  controller.toggleOpen,
);
router.delete(
  '/:id',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(shopIdParam),
  controller.remove,
);
router.post(
  '/:id/images',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(shopIdParam),
  upload.single('image'),
  controller.uploadImage,
);
router.put(
  '/:id/hours',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(hoursValidation),
  controller.setHours,
);
router.post(
  '/:id/holidays',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(holidayValidation),
  controller.addHoliday,
);
router.delete(
  '/:id/holidays/:holidayId',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(removeHolidayValidation),
  controller.removeHoliday,
);

export default router;
