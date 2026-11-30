import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as controller from './bookings.controller';
import { authenticate, authorize } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import {
  createBookingValidation,
  bookingIdParam,
  rejectValidation,
  assignValidation,
  cancelValidation,
  statusValidation,
  listValidation,
  submitPaymentValidation,
  confirmPaymentValidation,
  customerSubmitPaymentValidation,
} from './bookings.validation';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  authorize(UserRole.CUSTOMER),
  validate(createBookingValidation),
  controller.create,
);
router.get(
  '/mine',
  authorize(UserRole.CUSTOMER),
  validate(listValidation),
  controller.listMine,
);
router.get(
  '/owner',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(listValidation),
  controller.listOwner,
);

router.get('/:id', validate(bookingIdParam), controller.getById);

router.post(
  '/:id/accept',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(bookingIdParam),
  controller.accept,
);
router.post(
  '/:id/reject',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(rejectValidation),
  controller.reject,
);
router.post(
  '/:id/assign',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(assignValidation),
  controller.assign,
);
router.post(
  '/:id/cancel',
  authorize(UserRole.CUSTOMER, UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(cancelValidation),
  controller.cancel,
);
router.patch(
  '/:id/status',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN, UserRole.STAFF),
  validate(statusValidation),
  controller.updateStatus,
);
router.post(
  '/:id/payment',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN, UserRole.STAFF),
  validate(submitPaymentValidation),
  controller.submitPayment,
);
router.post(
  '/:id/payment/submit',
  authorize(UserRole.CUSTOMER),
  validate(customerSubmitPaymentValidation),
  controller.customerSubmitPayment,
);
router.post(
  '/:id/payment/confirm',
  authorize(UserRole.SHOP_OWNER, UserRole.ADMIN),
  validate(confirmPaymentValidation),
  controller.confirmPayment,
);

export default router;
