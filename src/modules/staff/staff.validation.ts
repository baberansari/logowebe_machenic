import { body, param } from 'express-validator';

export const createStaffValidation = [
  body('shopId').isUUID().withMessage('Valid shop id required'),
  body('fullName').trim().notEmpty().isLength({ min: 2, max: 100 }),
  body('email').trim().isEmail().normalizeEmail(),
  body('phone').trim().notEmpty().isLength({ min: 10, max: 20 }),
  body('password').optional().isLength({ min: 6 }),
  body('specialization').optional().trim().isString(),
  body('experienceYears').optional().isInt({ min: 0, max: 60 }),
  body('supportedVehicles').optional().isIn(['CAR', 'BIKE', 'BOTH']),
  body('skills').optional().trim().isString(),
  body('availability').optional().isIn([
    'AVAILABLE',
    'BUSY',
    'OFFLINE',
    'ON_THE_WAY',
    'WORKING',
    'ON_LEAVE',
  ]),
];

export const updateStaffValidation = [
  param('id').isUUID(),
  body('fullName').optional().trim().isLength({ min: 2, max: 100 }),
  body('phone').optional().trim().isLength({ min: 10, max: 20 }),
  body('specialization').optional().trim().isString(),
  body('experienceYears').optional().isInt({ min: 0, max: 60 }),
  body('supportedVehicles').optional().isIn(['CAR', 'BIKE', 'BOTH']),
  body('skills').optional().trim().isString(),
  body('isActive').optional().isBoolean(),
  body('shopId').optional().isUUID(),
];

export const availabilityValidation = [
  param('id').isUUID(),
  body('availability')
    .isIn(['AVAILABLE', 'BUSY', 'OFFLINE', 'ON_THE_WAY', 'WORKING', 'ON_LEAVE'])
    .withMessage('Invalid availability status'),
];

export const staffIdParam = [param('id').isUUID().withMessage('Invalid staff id')];
