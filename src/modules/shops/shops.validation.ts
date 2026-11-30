import { body, param, query } from 'express-validator';

export const createShopValidation = [
  body('name').trim().notEmpty().withMessage('Shop name is required').isLength({ max: 120 }),
  body('description').optional().trim().isString(),
  body('phone').trim().notEmpty().withMessage('Phone is required'),
  body('whatsapp').optional().trim().isString(),
  body('email').optional().trim().isEmail().normalizeEmail(),
  body('address').trim().notEmpty().withMessage('Address is required'),
  body('city').trim().notEmpty().withMessage('City is required'),
  body('area').optional().trim().isString(),
  body('postalCode').optional().trim().isString(),
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Valid latitude required'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Valid longitude required'),
  body('openingTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('Use HH:MM'),
  body('closingTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/).withMessage('Use HH:MM'),
  body('supportsCars').optional().isBoolean(),
  body('supportsBikes').optional().isBoolean(),
  body('isOpen').optional().isBoolean(),
];

export const updateShopValidation = [
  param('id').isInt({ min: 1 }).toInt(),
  body('name').optional().trim().isLength({ min: 1, max: 120 }),
  body('description').optional().trim().isString(),
  body('phone').optional().trim().notEmpty(),
  body('whatsapp').optional().trim().isString(),
  body('email').optional({ nullable: true }).trim().isEmail().normalizeEmail(),
  body('address').optional().trim().notEmpty(),
  body('city').optional().trim().notEmpty(),
  body('area').optional().trim().isString(),
  body('postalCode').optional().trim().isString(),
  body('latitude').optional().isFloat({ min: -90, max: 90 }),
  body('longitude').optional().isFloat({ min: -180, max: 180 }),
  body('openingTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
  body('closingTime').optional().matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
  body('supportsCars').optional().isBoolean(),
  body('supportsBikes').optional().isBoolean(),
  body('isActive').optional().isBoolean(),
  body('isOpen').optional().isBoolean(),
];

export const shopIdParam = [param('id').isInt({ min: 1 }).toInt().withMessage('Invalid shop id')];

export const toggleOpenValidation = [
  param('id').isInt({ min: 1 }).toInt(),
  body('isOpen').isBoolean().withMessage('isOpen must be boolean'),
];

export const hoursValidation = [
  param('id').isInt({ min: 1 }).toInt(),
  body('hours').isArray({ min: 1 }).withMessage('hours array required'),
  body('hours.*.dayOfWeek').isInt({ min: 0, max: 6 }),
  body('hours.*.openTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
  body('hours.*.closeTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
  body('hours.*.isClosed').optional().isBoolean(),
];

export const holidayValidation = [
  param('id').isInt({ min: 1 }).toInt(),
  body('date').isISO8601().withMessage('Valid date required'),
  body('reason').optional().trim().isString(),
];

export const removeHolidayValidation = [
  param('id').isInt({ min: 1 }).toInt(),
  param('holidayId').isInt({ min: 1 }).toInt(),
];

export const listShopsValidation = [
  query('city').optional().trim().isString(),
  query('search').optional().trim().isString(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 }),
];
