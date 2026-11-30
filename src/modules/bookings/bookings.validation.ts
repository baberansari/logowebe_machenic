import { body, param, query } from 'express-validator';

export const createBookingValidation = [
  body('shopId').isUUID().withMessage('shopId is required'),
  body('bookingType').isIn(['ROADSIDE', 'SHOP']).withMessage('bookingType must be ROADSIDE or SHOP'),
  body('vehicleType').isIn(['CAR', 'BIKE']).withMessage('vehicleType must be CAR or BIKE'),
  body('vehicleId').optional().isUUID(),
  body('issueDescription').optional().trim().isString(),
  body('issueImages').optional().isArray(),
  body('customerLat').optional().isFloat({ min: -90, max: 90 }),
  body('customerLng').optional().isFloat({ min: -180, max: 180 }),
  body('customerAddress').optional().trim().isString(),
  body('serviceIds').optional().isArray(),
  body('packageId').optional().isUUID(),
  body('scheduledAt').optional().isISO8601(),
];

export const bookingIdParam = [param('id').isUUID().withMessage('Invalid booking id')];

export const rejectValidation = [
  param('id').isUUID(),
  body('reason').optional().trim().isString(),
];

export const assignValidation = [
  param('id').isUUID(),
  body('staffId').isUUID().withMessage('staffId is required'),
];

export const cancelValidation = [
  param('id').isUUID(),
  body('reason').optional().trim().isString(),
];

export const statusValidation = [
  param('id').isUUID(),
  body('status')
    .isIn(['ON_THE_WAY', 'ARRIVED', 'IN_PROGRESS', 'CANCELLED'])
    .withMessage('Invalid status'),
  body('note').optional().trim().isString(),
];

export const submitPaymentValidation = [
  param('id').isUUID(),
  body('amount').isFloat({ gt: 0 }).withMessage('Amount is required'),
  body('notes').optional().trim().isString(),
];

export const confirmPaymentValidation = [
  param('id').isUUID(),
  body('received').isBoolean().withMessage('received must be true or false'),
  body('note').optional().trim().isString(),
];

export const customerSubmitPaymentValidation = [
  param('id').isUUID(),
  body('method').isIn(['CASH', 'ONLINE', 'EASYPAISA']).withMessage('Payment method is required'),
  body('transactionId').optional().trim().isString(),
  body('rating').optional().isInt({ min: 1, max: 5 }),
  body('comment').optional().trim().isString().isLength({ max: 1000 }),
];

export const listValidation = [
  query('status').optional().isString(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
];
