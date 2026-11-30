import { body, param } from 'express-validator';

export const createVehicleValidation = [
  body('type').isIn(['CAR', 'BIKE']).withMessage('type must be CAR or BIKE'),
  body('brand').trim().notEmpty().withMessage('Brand is required').isLength({ max: 80 }),
  body('model').trim().notEmpty().withMessage('Model is required').isLength({ max: 80 }),
  body('year').optional().isInt({ min: 1970, max: 2100 }),
  body('registration').optional().trim().isLength({ max: 40 }),
  body('engineDetails').optional().trim().isString(),
  body('images').optional().isArray(),
];

export const updateVehicleValidation = [
  param('id').isInt({ min: 1 }).toInt(),
  body('type').optional().isIn(['CAR', 'BIKE']),
  body('brand').optional().trim().notEmpty().isLength({ max: 80 }),
  body('model').optional().trim().notEmpty().isLength({ max: 80 }),
  body('year').optional({ nullable: true }).isInt({ min: 1970, max: 2100 }),
  body('registration').optional({ nullable: true }).trim().isLength({ max: 40 }),
  body('engineDetails').optional({ nullable: true }).trim().isString(),
  body('images').optional().isArray(),
];

export const vehicleIdParam = [param('id').isInt({ min: 1 }).toInt().withMessage('Invalid vehicle id')];
