import { body, param } from 'express-validator';

export const updateProfileValidation = [
  body('fullName').optional().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional().trim().isLength({ min: 10, max: 20 }),
  body('address').optional().trim().isString(),
  body('city').optional().trim().isString(),
  body('area').optional().trim().isString(),
  body('postalCode').optional().trim().isString(),
  body('latitude').optional().isFloat({ min: -90, max: 90 }),
  body('longitude').optional().isFloat({ min: -180, max: 180 }),
];

export const updateStatusValidation = [
  param('id').isInt({ min: 1 }).toInt().withMessage('Invalid user id'),
  body('accountStatus')
    .isIn(['ACTIVE', 'INACTIVE', 'SUSPENDED'])
    .withMessage('Invalid account status'),
];

export const userIdParam = [param('id').isInt({ min: 1 }).toInt().withMessage('Invalid user id')];
